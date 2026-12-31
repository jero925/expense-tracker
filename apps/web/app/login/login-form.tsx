"use client";

import { useActionState } from "react";
import { signIn } from "../auth/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, { email: "" });
  const emailError = state.fields?.email?.[0];
  const passphraseError = state.fields?.passphrase?.[0];

  return (
    <form action={action} className="login-form" noValidate>
      <div className="form-field">
        <label htmlFor="login-email">Correo electrónico</label>
        <input id="login-email" className="form-field__input" type="email" name="email"
          autoComplete="username" autoCapitalize="none" spellCheck={false} required
          defaultValue={state.email} aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? "login-email-error" : undefined} />
        {emailError && <p id="login-email-error" className="form-error" role="alert">{emailError}</p>}
      </div>
      <div className="form-field">
        <label htmlFor="login-passphrase">Contraseña</label>
        <input id="login-passphrase" className="form-field__input" type="password"
          name="passphrase" autoComplete="current-password" required
          aria-invalid={passphraseError ? true : undefined}
          aria-describedby={passphraseError ? "login-passphrase-error" : undefined} />
        {passphraseError && <p id="login-passphrase-error" className="form-error" role="alert">{passphraseError}</p>}
      </div>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      <button className="button button--primary" type="submit" disabled={pending}>
        {pending ? "Ingresando…" : "Ingresar"}
      </button>
    </form>
  );
}
