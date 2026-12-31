"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { financeRequest } from "./api";
import {
  accountInput, accountResponse, categoryFields, categoryInput, categoryResponse,
  currencies, recordId, transactionInput, transactionResponse,
} from "./contract";

export type FinanceFormState = { error?: string; success?: string; fields?: Record<string, string | undefined> };

function fields(error: z.ZodError, messages: Record<string, string>): FinanceFormState {
  return {
    fields: Object.fromEntries(error.issues.map(({ path, message }) => {
      const name = String(path[0] ?? "form");
      return [name, messages[name] ?? message];
    })),
    error: "Revisá los campos marcados.",
  };
}

async function write<T>(path: string, schema: z.ZodType<T>, body: unknown, method = "POST", key?: string) {
  const response = await financeRequest(path, schema, {
    method, body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", ...(key && { "Idempotency-Key": key }) },
  });
  if (response.status === 401) redirect("/login");
  return response;
}

function mutationError(status: number, message: string): FinanceFormState {
  if (status === 400) return { error: message };
  if (status === 404) return { error: "No encontramos el elemento seleccionado. Volvé a cargar la página." };
  if (status === 409) return { error: "El servidor detectó un conflicto. Revisá los datos antes de reintentar." };
  return { error: "No pudimos confirmar el guardado. Revisá si quedó registrado antes de reintentar." };
}

export async function createAccount(_: FinanceFormState, form: FormData): Promise<FinanceFormState> {
  const input = accountInput.safeParse({
    name: form.get("name"), kind: form.get("kind"), openingDate: form.get("openingDate") || undefined,
    openingBalances: currencies.flatMap(currency => {
      const amount = form.get(currency);
      return typeof amount === "string" && amount.trim() === "" ? [] : [{ currency, amount }];
    }),
  });
  if (!input.success) return fields(input.error, {
    name: "Ingresá un nombre de hasta 120 caracteres.", kind: "Elegí un tipo de cuenta.",
    openingDate: "Ingresá una fecha válida.", openingBalances: "Revisá los saldos y los decimales de cada moneda.",
  });

  const { openingBalances, ...account } = input.data;
  const result = await write("/accounts", accountResponse, {
    ...account, ...(openingBalances.length > 0 && { openingBalances }),
  });
  if (!result.data) return mutationError(result.status, "Revisá el tipo de cuenta y los saldos iniciales.");
  revalidatePath("/");
  redirect(`/finanzas/cuentas/${result.data.id}`);
}

export async function saveCategory(id: string | null, _: FinanceFormState, form: FormData): Promise<FinanceFormState> {
  const values = { name: form.get("name"), icon: form.get("icon"), parentId: form.get("parentId") || null };
  const input = id ? categoryFields.safeParse(values) : categoryInput.safeParse({ ...values, kind: form.get("kind") });
  if (!input.success) return fields(input.error, {
    name: "Ingresá un nombre de hasta 120 caracteres.", icon: "Ingresá un icono de hasta 64 caracteres.",
    parentId: "Elegí una categoría superior válida.", kind: "Elegí si es un ingreso o un gasto.",
  });
  if (id && !recordId.safeParse(id).success) return { error: "La categoría no es válida." };

  const result = await write(id ? `/categories/${id}` : "/categories", categoryResponse, input.data, id ? "PATCH" : "POST");
  if (!result.data) return mutationError(result.status, "Revisá la categoría superior. Tiene que ser del mismo tipo y no puede formar un ciclo.");
  revalidatePath("/finanzas/categorias");
  return { success: id ? "Categoría actualizada." : "Categoría creada." };
}

export async function archiveCategory(id: string): Promise<FinanceFormState> {
  if (!recordId.safeParse(id).success) return { error: "La categoría no es válida." };
  const result = await financeRequest(`/categories/${id}`, z.undefined(), { method: "DELETE" });
  if (result.status === 401) redirect("/login");
  if (result.status === 409) return { error: "Archivá o mové primero las subcategorías activas y volvé a intentar." };
  if (result.status !== undefined) return mutationError(result.status, "No pudimos archivar la categoría.");
  revalidatePath("/finanzas/categorias");
  return { success: "Categoría archivada." };
}

export async function createTransaction(_: FinanceFormState, form: FormData): Promise<FinanceFormState> {
  const key = z.uuidv4().safeParse(form.get("requestKey"));
  if (!key.success) return { error: "Volvé a cargar la página y reintentá el movimiento." };

  const categoryIds = form.getAll("categoryId");
  const amounts = form.getAll("allocationAmount");
  const amount = form.get("amount");
  const input = transactionInput.safeParse({
    kind: form.get("kind"), accountId: form.get("accountId"), currency: form.get("currency"),
    businessDate: form.get("businessDate"), amount, memo: form.get("memo") || undefined,
    paymentMethod: form.get("paymentMethod") || undefined,
    allocations: categoryIds.map((categoryId, index) => ({ categoryId, amount: categoryIds.length === 1 ? amount : amounts[index] })),
  });
  if (!input.success) {
    const state = fields(input.error, {
      kind: "Elegí si es un ingreso o un gasto.", accountId: "Elegí una cuenta.", currency: "Elegí una moneda.",
      businessDate: "Ingresá una fecha válida.", memo: "Usá hasta 500 caracteres.",
      paymentMethod: "Usá hasta 64 caracteres.",
      amount: "Ingresá un importe positivo con los decimales de la moneda.",
      allocations: "Elegí categorías distintas y verificá que sus importes sumen el total.",
    });
    return state;
  }
  const { allocations, ...entry } = input.data;
  const body = {
    ...entry,
    ...(allocations.length === 1 ? { categoryId: allocations[0].categoryId } : { allocations }),
  };
  const result = await write("/transactions", transactionResponse, body, "POST", key.data);
  if (!result.data) {
    if (result.status === 409) return { error: "Ya se usó este intento con otros datos. Revisá el movimiento antes de empezar uno nuevo." };
    if (result.status >= 500) return { error: "No pudimos confirmar el guardado. Reintentá con los mismos datos para evitar duplicados." };
    return mutationError(result.status, "Revisá la cuenta, la moneda y que las categorías coincidan con el tipo de movimiento.");
  }
  revalidatePath("/");
  redirect(`/finanzas/movimientos/${result.data.id}`);
}
