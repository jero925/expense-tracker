# Household Expense Tracker

An installable web app (PWA) that starts as a personal expense tracker. The first goal is to log expenses quickly on a phone and see where the money went. Credit cards and upcoming bills come next, followed by shared household expenses that keep personal transactions private.

**Status:** The personal tracker is in development. Follow the [development guide](docs/development.md) to run the web app and API together.

## Roadmap

| Release | Scope |
| --- | --- |
| 1. Personal expense tracker | One user, accounts and balances by currency, quick entry, categories, transfers, and a monthly overview. |
| 2. Credit cards and recurring bills | Installments, statements, subscriptions, taxes, utilities, and a payment calendar with reminders. |
| 3. Shared household expenses | A second user, a shared space, expense splitting, and reimbursements. |
| 4. Reports and planning | Batch entry, reconciliation, CSV, budgets, goals, and receipts. |
| 5. Credit card statement PDFs | Statement imports with a preview and review of ambiguous matches. |

The planned architecture is a TypeScript monorepo with pnpm and Turborepo: Next.js for the web app, NestJS for the API, and a CLI that uses the same API. The NestJS backend uses Prisma ORM to access PostgreSQL. The app is intended for a homelab deployment accessed over LAN or Tailscale.

## Documentation and tracking

- [Project plan](docs/plan.md): product rules, architecture, and acceptance criteria for each release.
- [GitHub Issues](https://github.com/jero925/expense-tracker/issues): work tracking.

## Contributing

Write documentation and code in English, including identifiers, comments, and tests. Keep user-facing app and mockup copy in Rioplatense Spanish.
