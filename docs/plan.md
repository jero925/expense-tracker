# Gestor de gastos familiar

Documento de diseño y decisiones del proyecto. Describe qué debe resolver la aplicación, cómo se espera que funcione y cómo se verificará cada entrega. Las secciones de criterios propuestos dejan visibles los detalles que todavía pueden cambiar durante la implementación.

## 1. Objetivo

Dos personas pueden registrar sus finanzas personales y gestionar juntas los gastos de la casa. Cargar un movimiento desde el celular debe ser rápido. El dashboard debe mostrar saldos, próximos pagos y cuánto le corresponde pagar a cada uno.

El producto es de uso interno y se alojará en el homelab. La primera entrega útil abarca carga rápida, cuentas, saldos y reparto de gastos. Las demás funciones se incorporan en las entregas de este documento.

## 2. Decisiones del producto

| Tema | Decisión |
| --- | --- |
| Usuarios | Dos usuarios con login propio, espacios personales privados y un espacio compartido para el hogar. |
| Cuentas | Bancarias, efectivo y billeteras virtuales, entre otras. El espacio compartido registra gastos y deudas entre personas. Cada cuenta con saldo pertenece a una persona. |
| Monedas | ARS, USD y BTC. Una cuenta puede tener varios saldos por moneda. ARS es la predeterminada y se muestra con `$`, USD con `US$` y BTC con su código. Los totales se presentan por moneda. |
| Acceso | Aplicación web instalable como PWA, con prioridad móvil, conectada por LAN o Tailscale. |
| Registro inicial | Carga manual individual o por lote. Los PDF de tarjeta se incorporan después. CSV sigue previsto como una función de intercambio y conciliación. |
| Tecnología | Monorepo TypeScript con pnpm y Turborepo, Next.js, NestJS, CLI, REST/OpenAPI, PostgreSQL, Docker Compose y Dev Containers. |
| Sistema de diseño | Base visual y componentes compartidos desde la primera entrega. Las clases CSS propias siguen BEM y se priorizan los bloques genéricos y reutilizables. |
| Calidad | Principios SOLID, patrones de diseño aplicados donde resuelvan un problema y pruebas unitarias y de integración durante el desarrollo, con una verificación integral al final. |

Las cuentas con saldo en el espacio compartido, la conversión general del patrimonio, la sincronización de movimientos sin conexión y la integración con Home Assistant quedan fuera del alcance acordado. La conversión efectiva de moneda sigue disponible al mover dinero entre cuentas.

## 3. Privacidad y permisos

- Cada usuario ve sus cuentas, saldos, tarjetas, ingresos, gastos y comprobantes personales. El otro usuario solo puede ver la información que pertenece al espacio compartido.
- Ambos pueden ver y editar gastos comunes. El historial registra autor, fecha y cambios. Los gastos comunes muestran concepto, importe, moneda, quién pagó y qué parte corresponde a cada persona. El nombre, saldo y movimientos de la cuenta privada y el resto del resumen de tarjeta permanecen en el espacio de su titular.
- El administrador crea y gestiona usuarios. Ese rol no concede acceso a las finanzas privadas de la otra persona desde la aplicación. Los permisos se aplican en el backend y abarcan la web, la CLI, el dashboard, la búsqueda, los comprobantes y las exportaciones.
- El ingreso de referencia se ingresa de forma individual. Si una persona conoce su ingreso y el reparto exacto, puede deducir el ingreso de referencia de la otra. Quienes administren el servidor o tengan acceso directo a PostgreSQL o a sus copias tienen acceso técnico a esos datos.

## 4. Registro y saldos

| Concepto | Comportamiento acordado |
| --- | --- |
| Ingreso o egreso | Registra importe, moneda, fecha, categoría y cuenta o tarjeta según corresponda. El formulario rápido prioriza los campos necesarios y permite agregar detalles. |
| Cuenta y método de pago | La cuenta identifica el origen o destino del dinero. El método indica cómo se pagó, por ejemplo transferencia, débito, crédito, QR o efectivo. |
| Transferencia | Mueve saldo entre cuentas o entre monedas de una misma cuenta. Se registran las dos puntas, la moneda y el importe de cada lado. La comisión, si existe, queda identificada. El monto transferido se excluye de los ingresos y egresos. |
| Saldo inicial y ajuste | Permiten empezar con el saldo real y corregir diferencias. Conservan su motivo y su historial. La conciliación compara el saldo registrado con un saldo de referencia. |
| Categorías | Catálogo compartido y editable de ingresos y egresos, con iconos y subcategorías. Un gasto puede dividirse en varias categorías. La suma de sus partes coincide con el importe del gasto. |
| Alta rápida | Formulario individual, favoritos y carga múltiple con validación visible por fila. Por defecto se usa ARS. La persona puede corregir los datos antes de confirmar. |

**Criterios técnicos propuestos.** Usar aritmética exacta en TypeScript y PostgreSQL. Serializar importes como cadenas decimales en los contratos y definir precisión por moneda. Guardar las dos puntas de una transferencia dentro de la misma transacción. Distinguir una operación financiera de una corrección y conservar el registro original en su historial. En una conversión, guardar los importes reales de ambos lados y conservar la comisión en su propia moneda.

## 5. Gastos compartidos y reembolsos

1. Cada persona carga manualmente su ingreso neto mensual de referencia. La participación de cada una es su ingreso dividido por la suma de ambos ingresos.
2. La regla tiene vigencia. Cada gasto guarda el reparto aplicado según la fecha del gasto. Un cambio posterior en ingresos no recalcula gastos anteriores.
3. Para un gasto puntual se puede modificar el porcentaje de cada persona, usar 50/50 o indicar importes fijos. La suma de las participaciones debe coincidir con el total en su moneda.
4. La persona que paga registra el gasto común y su cuenta personal refleja el pago. En el espacio del hogar se calcula el saldo entre ambos, separado por moneda.
5. Un reembolso total o parcial reduce ese saldo y queda en el historial. El gasto común se registra una sola vez. Un reembolso puede reflejarse en las cuentas personales correspondientes sin incrementar el consumo de la pareja.

**Ejemplo.** Con ingresos de $3.000.000 y $1.000.000, el reparto es 75 % y 25 %. Si la primera persona paga una compra de $100.000, la segunda le debe $25.000. Después de un reembolso de $10.000, le debe $15.000.

**Criterios propuestos.** Si falta un ingreso de referencia o la suma es cero, solicitar un reparto explícito para ese gasto. Redondear a la unidad mínima de la moneda con un criterio determinista y preservar la suma exacta. La liquidación se hace en la moneda de la deuda. Ante un pago en otra moneda, registrar de forma explícita los importes y la equivalencia acordada. Cada titular puede asociar a su cuenta privada la parte del reembolso que le corresponda. Si un gasto se corrige después de un reembolso, ajustar el saldo resultante y conservar ambas operaciones.

## 6. Tarjetas de crédito

- Cada tarjeta pertenece a un usuario. Una compra registra el importe original y un plan de 1, 2, 3, 4, 5, 6, 9, 12, 18 o 24 cuotas.
- Cada ciclo tiene cierre y vencimiento. Las fechas sugeridas son editables por período y se puede corregir la primera cuota. Un resumen puede contener componentes en ARS y USD, cargos adicionales y devoluciones.
- Los pagos completos o parciales se registran con fecha, cuenta, importe y moneda. Reducen la deuda del resumen y el saldo de la cuenta que pagó. El gasto se puede consultar por fecha de compra o por mes de cuota. Ambas vistas usan el mismo origen y no se suman entre sí.
- Una compra común con tarjeta aparece en el espacio compartido desde que se registra. El titular paga la tarjeta y la otra persona le devuelve su parte de cada cuota mes a mes. Solo se exponen los ítems compartidos, su parte y su estado.
- **Criterio propuesto para el ciclo.** Mostrar la parte de las cuotas futuras como prevista. Incorporar la parte del mes al saldo a liquidar cuando se cierre el resumen correspondiente. Guardar el reparto de la compra para sus cuotas. Corregir diferencias con ajustes que dejan trazabilidad.

| Compra común de $120.000 en tres cuotas | Importe por mes |
| --- | ---: |
| Cuota que abona el titular, con participación del 75 % | $40.000 |
| Parte del titular | $30.000 |
| Parte a reembolsar por la otra persona | $10.000 |

## 7. Suscripciones, impuestos, servicios y avisos

- Cada regla define concepto, calendario, moneda y, cuando corresponda, categoría, ámbito personal o común y cuenta o tarjeta prevista. Se contemplan suscripciones, impuestos, servicios y compromisos como un seguro.
- Por defecto se genera un vencimiento pendiente. Para un pago manual se precarga el último importe efectivamente pagado, que queda editable, junto con la fecha y los demás datos de confirmación.
- Una regla se puede configurar para registrar el pago automáticamente si tiene fecha, importe y cuenta o tarjeta definidos. La automatización registra el movimiento en la aplicación. La cuenta bancaria o tarjeta se paga por los canales habituales.
- Los vencimientos se ven en el dashboard, con avisos en el celular y por Telegram. Se propone usar notificaciones de la PWA para el celular y una conexión de Telegram por persona. La anticipación inicial sugerida es siete días y el día del vencimiento. Cada aviso debe respetar la privacidad del ámbito correspondiente.
- **Criterios propuestos para automatización.** Crear como máximo una ocurrencia por regla y período. Las repeticiones o reinicios no deben duplicar pagos ni avisos. Permitir pausar una regla o saltar una ocurrencia. Enviar avisos genéricos fuera de la app por defecto, sin importes ni datos privados del movimiento.

## 8. Dashboard, consultas y planificación financiera

- **Dashboard personal.** Saldos por moneda y cuenta, ingresos y egresos del mes, próximos vencimientos, tarjetas y accesos rápidos a ingreso, gasto, transferencia y carga múltiple.
- **Dashboard compartido.** Gastos de la casa, cuánto pagó y cuánto le corresponde a cada persona, cuotas y próximos vencimientos comunes, y saldo a liquidar por moneda.
- **Consultas.** Búsqueda y filtros por período, ámbito, moneda, categoría y otros campos que el usuario pueda ver. Historial y conciliación de saldos.
- **Planificación.** Presupuestos por categoría y metas de ahorro, en espacios personales y compartidos. Metas con aportes registrados, proyección de gastos y evolución del patrimonio por moneda.
- **Archivos y reglas.** Adjuntar comprobantes con la misma visibilidad del movimiento. Importar y exportar CSV. Las reglas editables de comercio o descripción sugieren una categoría y permiten corregirla manualmente.
- **CLI.** Operaciones financieras y administración. Usa los mismos casos de uso y permisos que la web. Las operaciones por lote deben indicar qué se procesó y qué requiere corrección.

## 9. Diseño técnico

```mermaid
flowchart LR
    Web[Next.js y PWA] -->|REST y OpenAPI| API[NestJS]
    CLI[CLI TypeScript] -->|REST y OpenAPI| API
    API --> DB[(PostgreSQL)]
    API --> Files[Comprobantes]
    API --> Alerts[Notificaciones PWA y Telegram]
```

- **Monorepo.** Next.js, NestJS y CLI como aplicaciones del mismo workspace. Compartir contratos y configuración cuando tengan consumidores claros. Los clientes no acceden directamente a PostgreSQL.
- **Módulos propuestos.** Identidad y permisos, cuentas y movimientos, gastos compartidos y liquidaciones, tarjetas y resúmenes, recurrencias y avisos, categorías y reglas, consultas y planificación financiera, archivos e importaciones.
- **Responsabilidades.** NestJS aplica las reglas monetarias y de acceso y coordina las operaciones. Next.js presenta y valida la entrada para mejorar la experiencia. La CLI consume los mismos contratos y conserva las mismas garantías.
- **Patrones propuestos.** Casos de uso para acciones como transferir, registrar una compra y liquidar un reembolso. Repositorios y transacciones donde las operaciones necesitan consistencia. Adaptadores para canales de notificación y formatos de PDF. Inyectar dependencias como el reloj para verificar cierres y vencimientos sin depender de la fecha real. Añadir abstracciones según el problema que resuelvan.
- **Persistencia y tiempo.** Definir migraciones reproducibles, restricciones de consistencia y claves que eviten duplicados cuando una operación se reintenta. Mantener fechas de presupuesto, cierre y vencimiento como fechas de negocio. Usar la zona horaria del hogar para calendarios y UTC para instantes de auditoría. Se propone iniciar con la zona de Buenos Aires.

### Sistema de diseño del frontend

- Centralizar color, tipografía, espaciado, radios, sombras y estados de interacción en tokens compartidos. Empezar con los componentes que necesitan el dashboard y la carga rápida, como botones, campos, tarjetas, selectores, tablas y avisos. Documentar sus variantes y estados conforme se incorporen.
- Usar BEM para las clases CSS propias: `.bloque`, `.bloque__elemento` y `.bloque--modificador`. Usar nombres en minúsculas y separar palabras con guiones. Un modificador acompaña a la clase base, por ejemplo `button button--primary`.
- Dar a los bloques nombres que describan su función de interfaz y permitan reusarlos en distintas pantallas. Por ejemplo, `.card__title` sirve tanto para una cuenta como para un resumen, `.form-field__label` para formularios distintos y `.badge--overdue` para distintos vencimientos.
- Componer pantallas con los bloques compartidos. Cuando una sección necesite una estructura propia, puede tener un bloque específico como `.transaction-form` y reutilizar dentro los campos y botones del sistema de diseño.
- Verificar que los componentes funcionen en el celular y con teclado, preserven el foco visible y comuniquen el estado de error con un mensaje además del color.

### Desarrollo y despliegue

- Dev Containers y Docker Compose para que el monorepo y PostgreSQL arranquen con un entorno reproducible. Documentar comandos para levantar el proyecto, migrar la base y ejecutar pruebas.
- En el mini PC, usar Proxmox y desplegar los contenedores con Portainer. Nginx atiende la web y la API. LAN y Tailscale limitan el acceso. Configurar HTTPS para el uso móvil y las notificaciones de la PWA. Las credenciales y secretos quedan en la configuración del entorno.
- Hay un solo mini PC y todavía no hay NAS ni Proxmox Backup Server. Como arranque, programar copias de PostgreSQL y comprobantes en un destino local separado de los volúmenes de la aplicación y verificar una restauración. Una copia local no cubre la pérdida del equipo. Queda pendiente elegir un medio externo o remoto y definir retención y objetivos de recuperación.

## 10. Orden de entrega y criterios de aceptación

| Entrega | Qué queda disponible | Cómo se verifica |
| --- | --- | --- |
| 1. Registro y reparto | Entorno de desarrollo, dos usuarios, acceso privado, PWA, base del sistema de diseño, cuentas y saldos por moneda, categorías, alta rápida, movimientos múltiples, transferencias, gastos compartidos y reembolsos. Dashboard básico y operaciones clave de la CLI. | Desde el celular se carga y encuentra un gasto. El dashboard y la carga rápida usan tokens y bloques compartidos con clases BEM. Con ingresos de $3.000.000 y $1.000.000, un gasto común de $100.000 se reparte en $75.000 y $25.000. Un reembolso parcial reduce la deuda. Un usuario no puede recuperar una cuenta privada ajena por su identificador. |
| 2. Compromisos y pagos | Tarjetas, cuotas, resúmenes, pagos, suscripciones, impuestos, servicios y avisos por dashboard, celular y Telegram. | Una compra compartida en tres cuotas genera una parte a reembolsar por mes. Un resumen en ARS y USD admite un pago parcial. Una recurrencia manual precarga el último importe, y reintentar una regla automática conserva un solo movimiento. |
| 3. Informes y planificación | Dashboard ampliado, buscador, filtros, conciliación, CSV, presupuestos, metas, proyecciones, patrimonio histórico, comprobantes y reglas de categorización. Completar las operaciones y la administración por CLI. | Los totales mantienen su moneda, los informes distinguen compra de cuota, una exportación respeta el ámbito visible y el usuario puede corregir la categoría sugerida. |
| 4. PDF de tarjeta | Importar un resumen real del banco, extraer los ítems y, al confirmar la importación, vincular automáticamente las coincidencias claras y crear las operaciones nuevas identificadas. | La vista previa distingue coincidencias, altas y casos ambiguos. Los casos ambiguos requieren revisión. Reimportar el mismo resumen no duplica movimientos. El PDF y los datos extraídos mantienen la visibilidad del titular. |

### Pruebas

- **Unitarias.** Precisión monetaria, reparto proporcional y por excepción, evolución histórica de ingresos, calendario y redondeo de cuotas, deuda, vencimientos y recurrencias.
- **Integración con PostgreSQL.** Transferencias atómicas, reglas que se reintentan, acceso con ambos perfiles, deduplicación, correcciones, pagos parciales, devoluciones y reembolsos. Probar que los permisos se cumplan también al consultar un identificador ajeno, buscar o exportar.
- **Validación final.** Recorrido de los dos usuarios con web móvil y CLI en el homelab. Probar una transferencia entre monedas, compra común en cuotas, pago parcial, reembolso, avisos, conciliación y restauración. Los casos del importador PDF se validan en su entrega con un ejemplo del banco y datos anonimizados cuando corresponda.

## 11. Detalles por cerrar durante las entregas

- Definir esquema, ORM o acceso SQL, migraciones, convenciones de errores, CI y librerías de interfaz. Son decisiones de implementación. No cambian las reglas del producto acordadas.
- Precisar redondeos, fecha de exigibilidad de la parte compartida de la cuota y tratamiento de cambios en resúmenes ya liquidados junto con sus pruebas.
- Confirmar anticipación de notificaciones y comprobar el soporte de notificaciones en los celulares que se usarán.
- Elegir retención y destino externo de copias cuando haya uno disponible.
- Antes de la entrega PDF, obtener un resumen voluntariamente aportado y confirmar los formatos del banco, la calidad de extracción y los casos que requieren revisión.
