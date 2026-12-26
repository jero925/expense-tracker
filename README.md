# Gestor de gastos familiar

Aplicación web instalable (PWA) para que dos personas registren sus finanzas personales y repartan los gastos del hogar. La prioridad es cargar un gasto rápido desde el celular y saber cuánto le corresponde pagar a cada persona, sin compartir los saldos ni los movimientos privados.

**Estado:** el proyecto está en etapa de planificación. Todavía no hay una aplicación que se pueda ejecutar.

## Hoja de ruta

| Entrega | Alcance |
| --- | --- |
| 1. Registro y reparto | Cuentas y saldos por moneda, carga rápida de movimientos, transferencias, gastos compartidos y reembolsos. |
| 2. Compromisos y pagos | Tarjetas, cuotas, resúmenes, pagos parciales, vencimientos y avisos. |
| 3. Informes y planificación | Búsqueda, conciliación, CSV, presupuestos, metas y comprobantes. |
| 4. PDF de tarjeta | Importación de resúmenes con vista previa y revisión de coincidencias ambiguas. |

La arquitectura prevista es un monorepo TypeScript con pnpm y Turborepo: Next.js para la web, NestJS para la API, una CLI que consume la misma API y PostgreSQL para los datos. El despliegue está pensado para un homelab, con acceso por LAN o Tailscale.

## Documentación y seguimiento

- [Plan del proyecto](docs/plan.md): reglas del producto, arquitectura y criterios de aceptación por entrega.
- [GitHub Issues](https://github.com/jero925/expense-tracker/issues): seguimiento del trabajo.
