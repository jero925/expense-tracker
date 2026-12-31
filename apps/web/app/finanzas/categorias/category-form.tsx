"use client";

import { useState } from "react";
import { archiveCategory, saveCategory } from "../actions";
import { movementKinds, type Category } from "../contract";
import { Field, FinanceForm } from "../form";

export function CategoryForm({ categories, category }: { categories: Category[]; category?: Category }) {
  const [kind, setKind] = useState<Category["kind"]>(category?.kind ?? "expense");
  const parents = categories.filter(item => item.kind === kind && item.id !== category?.id);
  return (
    <FinanceForm action={saveCategory.bind(null, category?.id ?? null)} submit={category ? "Guardar cambios" : "Crear categoría"}>
      {({ fields }) => (
        <>
          {!category && (
            <Field label="Tipo de categoría" error={fields?.kind}>
              <select className="form-field__input" name="kind" value={kind}
                onChange={event => setKind(event.target.value === "income" ? "income" : "expense")}>
                {Object.entries(movementKinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </Field>
          )}
          <Field label="Nombre" error={fields?.name}>
            <input className="form-field__input" name="name" defaultValue={category?.name} required maxLength={120} />
          </Field>
          <Field label="Categoría superior" error={fields?.parentId}>
            <select key={kind} className="form-field__input" name="parentId" defaultValue={category?.parentId ?? ""}>
              <option value="">Ninguna</option>
              {parents.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </Field>
          <Field label="Icono" error={fields?.icon}>
            <input className="form-field__input" name="icon" defaultValue={category?.icon ?? "tag"} required maxLength={64} />
          </Field>
        </>
      )}
    </FinanceForm>
  );
}

export function ArchiveCategory({ id }: { id: string }) {
  return (
    <details className="finance-details">
      <summary>Archivar categoría</summary>
      <FinanceForm action={archiveCategory.bind(null, id)} submit="Confirmar archivo">
        {() => <p>La categoría dejará de estar disponible para movimientos nuevos.</p>}
      </FinanceForm>
    </details>
  );
}
