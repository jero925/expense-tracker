import "server-only";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { requestApi } from "../api-request";
import { readSessionToken } from "../auth/session";

export async function financeRequest<T>(path: string, schema: z.ZodType<T>, options?: RequestInit) {
  const token = await readSessionToken();
  if (!token) return { status: 401 } as const;

  try {
    const headers = new Headers(options?.headers);
    headers.set("Authorization", `Bearer ${token}`);
    const response = await requestApi(path, { ...options, headers });
    if (!response.ok) return { status: response.status } as const;
    const result = schema.safeParse(response.status === 204 ? undefined : await response.json());
    if (result.success) return { data: result.data } as const;
  } catch {
    // Network and malformed responses share the same user-facing failure.
  }
  return { status: 503 } as const;
}

export async function readFinance<T>(path: string, schema: z.ZodType<T>) {
  const result = await financeRequest(path, schema);
  if (result.status === 401) redirect("/login");
  return result;
}
