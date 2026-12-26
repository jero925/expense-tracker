# Household Expense Tracker

An installable web app (PWA) for two people to track their personal finances and split household expenses. The priority is to log an expense quickly on a phone and see what each person owes without revealing private balances or transactions.

**Status:** The project is in the planning stage. There is no runnable application yet.

## Roadmap

| Release | Scope |
| --- | --- |
| 1. Track and split expenses | Accounts and balances by currency, quick transaction entry, transfers, shared expenses, and reimbursements. |
| 2. Bills and payments | Credit cards, installments, statements, partial payments, due dates, and reminders. |
| 3. Reports and planning | Search, reconciliation, CSV, budgets, goals, and receipts. |
| 4. Credit card statement PDFs | Statement imports with a preview and review of ambiguous matches. |

The planned architecture is a TypeScript monorepo with pnpm and Turborepo: Next.js for the web app, NestJS for the API, a CLI that uses the same API, and PostgreSQL for persistence. The app is intended for a homelab deployment accessed over LAN or Tailscale.

## Documentation and tracking

- [Project plan](docs/plan.md): product rules, architecture, and acceptance criteria for each release.
- [GitHub Issues](https://github.com/jero925/expense-tracker/issues): work tracking.

## Contributing

Write documentation and code in English, including identifiers, comments, and tests. Keep user-facing app and mockup copy in Rioplatense Spanish.
