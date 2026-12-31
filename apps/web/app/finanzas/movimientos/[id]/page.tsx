import Link from "next/link";
import { notFound } from "next/navigation";
import { readFinance } from "../../api";
import { accountResponse, categoryResponse, formatBalance, minorUnits, movementKinds, recordId, transactionResponse } from "../../contract";

export default async function TransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const id = recordId.safeParse((await params).id);
  if (!id.success) notFound();
  const result = await readFinance(`/transactions/${id.data}`, transactionResponse);
  if (result.status === 404) notFound();
  if (!result.data) return <p role="alert">No pudimos consultar el movimiento. Recargá la página para reintentar.</p>;

  const entry = result.data;
  const [account, ...categories] = await Promise.all([
    readFinance(`/accounts/${entry.accountId}`, accountResponse),
    ...entry.allocations.map(({ categoryId }) => readFinance(`/categories/${categoryId}`, categoryResponse)),
  ]);
  const names = new Map(categories.flatMap(({ data }) => data ? [[data.id, data.name]] : []));
  const amount = formatBalance(minorUnits(entry.amount, entry.currency), entry.currency);
  return (
    <section className="card finance-panel">
      <h1>Detalle del movimiento</h1>
      <dl className="finance-totals">
        <div><dt>Tipo</dt><dd>{entry.kind === "opening_balance" ? "Saldo inicial" : movementKinds[entry.kind]}</dd></div>
        <div><dt>Importe</dt><dd className="amount">{amount}</dd></div>
        <div><dt>Fecha</dt><dd><time dateTime={entry.businessDate}>{entry.businessDate.split("-").reverse().join("/")}</time></dd></div>
        <div><dt>Cuenta</dt><dd><Link href={`/finanzas/cuentas/${entry.accountId}`}>{account.data?.name ?? `Cuenta ${entry.accountId}`}</Link></dd></div>
        {entry.memo && <div><dt>Nota</dt><dd>{entry.memo}</dd></div>}
        {entry.paymentMethod && <div><dt>Medio de pago</dt><dd>{entry.paymentMethod}</dd></div>}
      </dl>
      {entry.allocations.length > 0 && (
        <>
          <h2>Categorías</h2>
          <ul className="finance-list">
            {entry.allocations.map(({ categoryId, amount }) => (
              <li key={categoryId}>
                <span>{names.get(categoryId) ?? `Categoría ${categoryId}`}</span>
                <span>{formatBalance(minorUnits(amount, entry.currency), entry.currency)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <Link className="button button--primary" href="/finanzas/movimientos/nuevo">Cargar otro movimiento</Link>
    </section>
  );
}
