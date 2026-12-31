"use client";

import { createAccount } from "../actions";
import { accountKinds, currencies } from "../contract";
import { Field, FinanceForm } from "../form";

export function AccountForm() {
  return (
    <FinanceForm action={createAccount} submit="Crear cuenta">
      {({ fields }) => (
        <>
          <Field label="Nombre" error={fields?.name}>
            <input className="form-field__input" name="name" required maxLength={120} />
          </Field>
          <Field label="Tipo de cuenta" error={fields?.kind}>
            <select className="form-field__input" name="kind" defaultValue="other">
              {Object.entries(accountKinds).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
            </select>
          </Field>
          <fieldset className="finance-fields">
            <legend>Saldos iniciales</legend>
            <div className="finance-fields__grid">
              {currencies.map(currency => (
                <Field key={currency} label={currency}>
                  <input className="form-field__input" name={currency} inputMode="decimal" placeholder="0" />
                </Field>
              ))}
            </div>
            {fields?.openingBalances && <p className="form-error" role="alert">{fields.openingBalances}</p>}
          </fieldset>
          <Field label="Fecha de apertura (opcional)" error={fields?.openingDate}>
            <input className="form-field__input" name="openingDate" type="date" />
          </Field>
        </>
      )}
    </FinanceForm>
  );
}
