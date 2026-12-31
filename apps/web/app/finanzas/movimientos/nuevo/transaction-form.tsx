"use client";

import { useRef, useState } from "react";
import { createTransaction } from "../../actions";
import { currencies, movementKinds, type Account, type Category } from "../../contract";
import { Field, FinanceForm } from "../../form";

export function TransactionForm({ accounts, categories, date, requestKey }: {
  accounts: Account[];
  categories: Category[];
  date: string;
  requestKey: string;
}) {
  const [kind, setKind] = useState<Category["kind"]>("expense");
  const [rows, setRows] = useState([0]);
  const [submissionKey] = useState(requestKey);
  const nextRow = useRef(1);
  const eligible = categories.filter(category => category.kind === kind);

  return (
    <FinanceForm action={createTransaction} submit="Guardar movimiento">
      {({ fields }) => (
        <>
          <input type="hidden" name="requestKey" value={submissionKey} />
          <Field label="Tipo de movimiento" error={fields?.kind}>
            <select className="form-field__input" name="kind" value={kind} onChange={event => {
              setKind(event.target.value === "income" ? "income" : "expense");
              setRows([nextRow.current++]);
            }}>
              {Object.entries(movementKinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
          <Field label="Cuenta" error={fields?.accountId}>
            <select className="form-field__input" name="accountId" required>
              {accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}
            </select>
          </Field>
          <div className="finance-fields__grid">
            <Field label="Moneda" error={fields?.currency}>
              <select className="form-field__input" name="currency">
                {currencies.map(currency => <option key={currency} value={currency}>{currency}</option>)}
              </select>
            </Field>
            <Field label="Importe total" error={fields?.amount}>
              <input className="form-field__input" name="amount" inputMode="decimal" required />
            </Field>
            <Field label="Fecha" error={fields?.businessDate}>
              <input className="form-field__input" name="businessDate" type="date" defaultValue={date} required />
            </Field>
          </div>
          <fieldset className="finance-fields">
            <legend>Categorías</legend>
            {eligible.length === 0 && <p>Creá una categoría de {kind === "income" ? "ingreso" : "gasto"} para registrar el movimiento.</p>}
            {rows.map((row, index) => (
              <div key={row} className="finance-allocation">
                <Field label={rows.length === 1 ? "Categoría" : `Categoría ${index + 1}`}>
                  <select className="form-field__input" name="categoryId" required defaultValue="">
                    <option value="" disabled>Elegí una categoría</option>
                    {eligible.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
                  </select>
                </Field>
                {rows.length > 1 && (
                  <>
                    <Field label={`Importe de categoría ${index + 1}`}>
                      <input className="form-field__input" name="allocationAmount" inputMode="decimal" required />
                    </Field>
                    <button className="button" type="button" aria-label={`Quitar categoría ${index + 1}`}
                      onClick={() => setRows(rows.filter(id => id !== row))}>Quitar</button>
                  </>
                )}
              </div>
            ))}
            {kind === "expense" && rows.length < Math.min(eligible.length, 100) && (
              <button className="button" type="button" onClick={() => {
                const id = nextRow.current++;
                setRows([...rows, id]);
              }}>Agregar categoría</button>
            )}
            {fields?.allocations && <p className="form-error" role="alert">{fields.allocations}</p>}
          </fieldset>
          <Field label="Nota (opcional)" error={fields?.memo}>
            <input className="form-field__input" name="memo" maxLength={500} />
          </Field>
          <Field label="Medio de pago (opcional)" error={fields?.paymentMethod}>
            <input className="form-field__input" name="paymentMethod" maxLength={64} />
          </Field>
        </>
      )}
    </FinanceForm>
  );
}
