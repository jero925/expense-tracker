import { notFound } from "next/navigation";
import { readFinance } from "../../api";
import { accountKinds, accountResponse, formatBalance, minorUnits, recordId } from "../../contract";

export default async function AccountPage({ params }: { params: Promise<{ id: string }> }) {
  const id = recordId.safeParse((await params).id);
  if (!id.success) notFound();
  const result = await readFinance(`/accounts/${id.data}`, accountResponse);
  if (result.status === 404) notFound();
  if (!result.data) return <p role="alert">No pudimos consultar la cuenta. Recargá la página para reintentar.</p>;

  const { name, kind, balances } = result.data;
  return (
    <section className="card finance-panel">
      <h1>{name}</h1>
      <p>{kind === null ? "Sin tipo" : accountKinds[kind]}</p>
      <h2>Saldos</h2>
      <dl className="finance-totals">
        {balances.map(({ currency, amount }) => (
          <div key={currency}>
            <dt>{currency}</dt>
            <dd className="amount">{formatBalance(minorUnits(amount, currency), currency)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
