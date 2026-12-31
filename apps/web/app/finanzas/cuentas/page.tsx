import Link from "next/link";
import { readFinance } from "../api";
import { accountKinds, accountsResponse, formatBalance, minorUnits } from "../contract";
import { AccountForm } from "./account-form";

export default async function AccountsPage() {
  const result = await readFinance("/accounts", accountsResponse);

  return (
    <>
      <h1>Cuentas</h1>
      <section className="card finance-panel" aria-labelledby="accounts-title">
        <h2 id="accounts-title">Tus cuentas</h2>
        {!result.data && <p role="alert">No pudimos consultar tus cuentas. Recargá la página para reintentar.</p>}
        {result.data?.length === 0 && <p>Todavía no tenés cuentas.</p>}
        {result.data && result.data.length > 0 && (
          <ul className="finance-list">
            {result.data.map(account => (
              <li key={account.id}>
                <Link href={`/finanzas/cuentas/${account.id}`}>{account.name}</Link>
                <span>{account.kind === null ? "Sin tipo" : accountKinds[account.kind]}</span>
                <span>{account.balances.map(({ currency, amount }) =>
                  formatBalance(minorUnits(amount, currency), currency)).join(" · ")}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {result.data && (
        <section className="card finance-panel" aria-labelledby="new-account-title">
          <h2 id="new-account-title">Nueva cuenta</h2>
          <AccountForm />
        </section>
      )}
    </>
  );
}
