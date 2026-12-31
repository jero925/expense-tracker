import { randomUUID } from "node:crypto";
import Link from "next/link";
import { readFinance } from "../../api";
import { accountsResponse, categoriesResponse } from "../../contract";
import { TransactionForm } from "./transaction-form";

export default async function NewTransactionPage() {
  const [accounts, categories] = await Promise.all([
    readFinance("/accounts", accountsResponse), readFinance("/categories", categoriesResponse),
  ]);

  return (
    <section className="card finance-panel">
      <h1>Cargar movimiento</h1>
      {(!accounts.data || !categories.data) && <p role="alert">No pudimos cargar las cuentas o categorías. Recargá para reintentar.</p>}
      {accounts.data?.length === 0 && <p>Para empezar, <Link href="/finanzas/cuentas">creá una cuenta</Link>.</p>}
      {categories.data?.length === 0 && <p>Para clasificar el movimiento, <Link href="/finanzas/categorias">creá una categoría</Link>.</p>}
      {!!accounts.data?.length && !!categories.data?.length && (
        <TransactionForm accounts={accounts.data} categories={categories.data} requestKey={randomUUID()}
          date={new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date())} />
      )}
    </section>
  );
}
