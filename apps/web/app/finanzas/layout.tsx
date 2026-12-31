import Link from "next/link";
import type { ReactNode } from "react";

export default function FinanceLayout({ children }: { children: ReactNode }) {
  return (
    <main className="finance-page">
      <nav className="finance-nav" aria-label="Gestión personal">
        <Link className="button" href="/">Resumen</Link>
        <Link className="button" href="/finanzas/cuentas">Cuentas</Link>
        <Link className="button" href="/finanzas/categorias">Categorías</Link>
        <Link className="button" href="/finanzas/movimientos/nuevo">Cargar movimiento</Link>
      </nav>
      {children}
    </main>
  );
}
