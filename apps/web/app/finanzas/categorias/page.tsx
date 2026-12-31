import { readFinance } from "../api";
import { categoriesResponse, movementKinds } from "../contract";
import { ArchiveCategory, CategoryForm } from "./category-form";

export default async function CategoriesPage() {
  const { data } = await readFinance("/categories", categoriesResponse);
  if (!data) return <p role="alert">No pudimos consultar las categorías. Recargá la página para reintentar.</p>;
  const names = new Map(data.map(category => [category.id, category.name]));

  return (
    <>
      <h1>Categorías</h1>
      {data.length === 0 && <p>Todavía no hay categorías.</p>}
      {data.length > 0 && (
        <section className="card finance-panel" aria-label="Categorías guardadas">
          {data.map(category => (
            <details key={category.id} className="finance-details">
              <summary>
                <strong>{category.name}</strong> · {movementKinds[category.kind]}
                {category.parentId && names.has(category.parentId) && ` · ${names.get(category.parentId)}`}
              </summary>
              <CategoryForm categories={data} category={category} />
              <ArchiveCategory id={category.id} />
            </details>
          ))}
        </section>
      )}
      <section className="card finance-panel" aria-labelledby="new-category-title">
        <h2 id="new-category-title">Nueva categoría</h2>
        <CategoryForm categories={data} />
      </section>
    </>
  );
}
