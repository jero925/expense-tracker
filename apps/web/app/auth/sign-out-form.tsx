"use client";

import { useActionState } from "react";
import { signOut } from "./actions";

export function SignOutForm() {
  const [error, action, pending] = useActionState(signOut, null);

  return (
    <form action={action} className="sign-out">
      <button className="button" type="submit" disabled={pending}>
        {pending ? "Cerrando sesión…" : "Cerrar sesión"}
      </button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}
