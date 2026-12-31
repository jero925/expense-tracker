"use client";

import { cloneElement, startTransition, useActionState, useId, type ReactElement, type ReactNode } from "react";
import type { FinanceFormState } from "./actions";

type Action = (state: FinanceFormState, form: FormData) => Promise<FinanceFormState>;

export function FinanceForm({ action, submit, children }: {
  action: Action;
  submit: string;
  children: (state: FinanceFormState) => ReactNode;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  return (
    <form className="finance-form" action={dispatch} onSubmit={event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      startTransition(() => dispatch(data));
    }}>
      {children(state)}
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {state.success && <p role="status">{state.success}</p>}
      <button className="button button--primary" type="submit" disabled={pending}>{pending ? "Guardando…" : submit}</button>
    </form>
  );
}

export function Field({ label, error, children }: {
  label: string;
  error?: string;
  children: ReactElement<{ id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string }>;
}) {
  const id = useId();
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, { id, "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${id}-error` : undefined })}
      {error && <p id={`${id}-error`} className="form-error" role="alert">{error}</p>}
    </div>
  );
}
