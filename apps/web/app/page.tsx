
import { ArrowDownLeft } from "reicon-react/icons/ArrowDownLeft";
import { ArrowUpRight } from "reicon-react/icons/ArrowUpRight";
import { Calendar } from "reicon-react/icons/Calendar";
import { ChartPie } from "reicon-react/icons/ChartPie";
import { List } from "reicon-react/icons/List";
import { Wallet } from "reicon-react/icons/Wallet";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "./auth/session";
import { SignOutForm } from "./auth/sign-out-form";
import { demo, formatAmount } from "./demo-data";
import { readFinance } from "./finanzas/api";
import { accountsResponse, formatBalance, minorUnits, type Currency } from "./finanzas/contract";
import { ThemePicker } from "./theme-picker";

const expenses = demo.categories.reduce((total, category) => total + category.amount, 0);

export default async function Dashboard() {
  const session = await getSession();
  if (session.status === "signed-out") redirect("/login");
  if (session.status === "unavailable") {
    return (
      <main className="auth-page">
        <section className="card auth-page__panel" aria-labelledby="session-title">
          <h1 id="session-title">No pudimos verificar tu sesión</h1>
          <p>Volvé a intentar cuando el servicio esté disponible.</p>
          <a className="button button--primary" href="/">Reintentar</a>
        </section>
      </main>
    );
  }

  const accounts = await readFinance("/accounts", accountsResponse);
  const totals = new Map<Currency, bigint>();
  for (const account of accounts.data ?? []) {
    for (const { currency, amount } of account.balances) {
      totals.set(currency, (totals.get(currency) ?? BigInt(0)) + minorUnits(amount, currency));
    }
  }

  return (
    <div className="dashboard">
      <aside className="sidebar">
        <a className="brand" href="#resumen">
          <span className="brand__icon"><Wallet aria-hidden="true" /></span>
          <span>Gestor de gastos</span>
        </a>
        <nav className="navigation" aria-label="Panel personal">
          <a className="navigation__link" href="#resumen">
            <Wallet aria-hidden="true" /> Resumen
          </a>
          <a className="navigation__link" href="#categorias">
            <ChartPie aria-hidden="true" /> Categorías
          </a>
          <a className="navigation__link" href="#movimientos">
            <List aria-hidden="true" /> Movimientos
          </a>
        </nav>
      </aside>

      <main id="resumen" className="dashboard__main">
        <header className="dashboard__header">
          <div>
            <h1>Resumen personal</h1>
            <time className="period" dateTime={demo.period.date}>
              <Calendar aria-hidden="true" /> {demo.period.label}
            </time>
          </div>
          <div className="dashboard__settings">
            <ThemePicker />
            <SignOutForm />
          </div>
        </header>

        <nav className="finance-nav" aria-label="Gestión personal">
          <Link className="button button--primary" href="/finanzas/movimientos/nuevo">Cargar movimiento</Link>
          <Link className="button" href="/finanzas/cuentas">Cuentas</Link>
          <Link className="button" href="/finanzas/categorias">Administrar categorías</Link>
        </nav>

        <div className="dashboard__grid">
          <section className="card card--featured" aria-labelledby="balance-title">
            <h2 id="balance-title">Saldos disponibles</h2>
            {!accounts.data && <p role="alert">No pudimos cargar los saldos. Recargá para reintentar.</p>}
            {accounts.data?.length === 0 && <p>Todavía no tenés cuentas.</p>}
            <dl className="balance-list">
              {[...totals].map(([currency, amount]) => (
                <div className="balance-list__item" key={currency}>
                  <dt>{currency}</dt>
                  <dd>{formatBalance(amount, currency)}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="card" aria-labelledby="monthly-title">
            <h2 id="monthly-title">Este mes <span className="card__unit">ARS</span> <span className="badge">Ejemplo</span></h2>
            <dl className="metrics">
              <div className="metrics__item">
                <dt><ArrowDownLeft aria-hidden="true" /> Ingresos</dt>
                <dd className="amount amount--income">{formatAmount(demo.income, "ARS", true)}</dd>
              </div>
              <div className="metrics__item">
                <dt><ArrowUpRight aria-hidden="true" /> Gastos</dt>
                <dd className="amount amount--expense">{formatAmount(-expenses, "ARS")}</dd>
              </div>
              <div className="metrics__item">
                <dt>Resultado del mes</dt>
                <dd className="amount">{formatAmount(demo.income - expenses, "ARS", true)}</dd>
              </div>
            </dl>
          </section>

          <section id="categorias" className="card" aria-labelledby="categories-title">
            <h2 id="categories-title">Gastos por categoría <span className="card__unit">ARS</span> <span className="badge">Ejemplo</span></h2>
            <ol className="category-list">
              {demo.categories.map(({ name, amount }) => (
                <li className="category-list__item" key={name}>
                  <span>{name}</span>
                  <span className="amount">{formatAmount(amount, "ARS")}</span>
                  <span className="category-list__track" aria-hidden="true">
                    <span className="category-list__bar" style={{ width: `${amount / expenses * 100}%` }} />
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section id="movimientos" className="card" aria-labelledby="movements-title">
            <h2 id="movements-title">Movimientos recientes <span className="card__unit">ARS</span> <span className="badge">Ejemplo</span></h2>
            <ul className="movement-list">
              {demo.movements.map(({ name, detail, date, label, amount }) => (
                <li className="movement-list__item" key={date}>
                  <span className="movement-list__icon" aria-hidden="true">
                    {amount > 0 ? <ArrowDownLeft /> : <ArrowUpRight />}
                  </span>
                  <span className="movement-list__entry">
                    <strong>{name}</strong>
                    <span className="movement-list__detail">{detail}</span>
                  </span>
                  <span className="movement-list__value">
                    <span className={`amount amount--${amount > 0 ? "income" : "expense"}`}>
                      {formatAmount(amount, "ARS", true)}
                    </span>
                    <time className="movement-list__detail" dateTime={date}>{label}</time>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}
