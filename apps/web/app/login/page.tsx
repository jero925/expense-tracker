import type { Metadata } from "next";
import { Wallet } from "reicon-react/icons/Wallet";
import { ThemePicker } from "../theme-picker";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Iniciar sesión · Gestor de gastos",
  description: "Acceso al panel personal de gastos.",
};

export default function LoginPage() {
  return (
    <main className="auth-page">
      <section className="card auth-page__panel" aria-labelledby="login-title">
        <header className="auth-page__header">
          <div className="auth-brand">
            <span className="auth-brand__icon"><Wallet aria-hidden="true" /></span>
            <span>Gestor de gastos</span>
          </div>
          <ThemePicker />
        </header>
        <h1 id="login-title">Iniciá sesión</h1>
        <LoginForm />
      </section>
    </main>
  );
}
