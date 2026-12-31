# Household Expense Tracker

This document records the project's design and decisions. It describes what the application must do, how it should work, and how each release will be verified. Proposed criteria highlight details that may still change during implementation.

## 1. Goal

The app starts as a personal expense tracker. Logging a transaction on a phone should be quick, and the first dashboard should answer how much money is available and what it was spent on this month. Credit cards, recurring bills, and upcoming payments come next. A later release lets two people manage household expenses together without exposing private finances.

The app is for private use and will run in a homelab. The personal tracker must be useful without a second user or any household setup.

## 2. Product decisions

| Topic | Decision |
| --- | --- |
| Users | Start with one user and a private personal space. Add a second user with a separate login and a shared household space in release 3. |
| Accounts | Bank accounts, cash, and digital wallets, among others. The shared space tracks expenses and debts between the two people. Every balance-holding account belongs to one person. |
| Currencies | ARS, USD, and BTC. An account can have balances in multiple currencies. ARS is the default and displays as `$`, USD as `US$`, and BTC by its code. Totals are shown per currency. |
| Access | An installable, mobile-first web app (PWA) accessible over LAN or Tailscale. |
| Initial entry | Start with manual entry, one transaction at a time. Batch entry and CSV for data exchange and reconciliation come later, followed by credit card statement PDFs. |
| Technology | TypeScript monorepo with pnpm and Turborepo, Next.js, NestJS, a CLI, REST/OpenAPI, Prisma ORM with PostgreSQL, Docker Compose, and Dev Containers. |
| Design system | Ship a shared visual foundation and components in the first release. Use BEM for custom CSS classes and favor generic, reusable blocks. |
| Quality | Follow SOLID principles, apply design patterns when they solve a problem, and run unit and integration tests during development, followed by end-to-end validation. |

Balance-holding accounts in the shared space, converting the entire net worth to a single currency, offline transaction sync, and Home Assistant integration are out of scope. Users can still exchange currencies when transferring money between accounts.

## 3. Privacy and permissions

- Each user can see their own accounts, balances, cards, income, expenses, and receipts. The other user can see only information that belongs to the shared space.
- Both users can view and edit shared expenses. The audit history records who changed what and when. Shared expenses show the description, amount, currency, who paid, and each person's share. The name, balance, and transactions of the private account, and the rest of the card statement, remain visible only to the account or card owner.
- The administrator creates and manages users. This role does not grant access to the other person's private finances through the app. The backend enforces permissions for the web app, CLI, dashboard, search, receipts, and exports.
- Each user enters their own reference income. A person who knows their own income and the exact split can infer the other person's reference income. Anyone who administers the server or has direct access to PostgreSQL or its backups can access this data.

## 4. Transactions and balances

| Concept | Agreed behavior |
| --- | --- |
| Income or expense | Records the amount, currency, date, category, and relevant account or card. Quick entry prioritizes required fields and lets users add details. |
| Account and payment method | The account identifies where money comes from or where it goes. The method describes how the payment was made: for example, bank transfer, debit card, credit card, QR code, or cash. |
| Transfer | Moves money between accounts or between currencies within the same account. Records both sides, including their currencies and amounts. Any fee is identified separately. The transferred amount is excluded from income and expense totals. |
| Opening balance and adjustment | Let users start with their actual balance and correct discrepancies. Keep the reason and history. Reconciliation compares the recorded balance with a reference balance. |
| Categories | A shared, editable catalog of income and expense categories with icons and subcategories. Income and expenses can span several categories. The parts must add up to the transaction total. |
| Quick entry | A single-transaction form, favorites, and batch entry with visible per-row validation. ARS is the default. Users can correct entries before confirming. |

**Proposed technical criteria.** Use exact arithmetic in TypeScript and PostgreSQL. Serialize amounts as decimal strings in contracts and define precision per currency. Save both sides of a transfer in the same database transaction. Distinguish financial transactions from corrections and preserve the original record in the audit history. For currency exchanges, store the actual amounts on both sides and record any fee in its own currency.

## 5. Shared expenses and reimbursements

1. Each person manually enters their net monthly reference income. Each person's share is their income divided by the sum of both incomes.
2. The split rule has an effective date. Each expense stores the split that applied on its date. Later income changes do not recalculate earlier expenses.
3. For an individual expense, users can override each person's percentage, split it 50/50, or enter fixed amounts. The shares must add up to the total in the expense currency.
4. The person who pays records the shared expense, and their personal account reflects the payment. The household space calculates the balance between the two people separately for each currency.
5. A full or partial reimbursement reduces that balance and stays in the audit history. The shared expense is recorded only once. Reimbursements can appear in the relevant personal accounts without increasing household spending.

**Example.** With incomes of $3,000,000 and $1,000,000, the split is 75% and 25%. If the first person pays $100,000 for a purchase, the second owes them $25,000. After a $10,000 reimbursement, the remaining balance is $15,000.

**Proposed criteria.** If either reference income is missing or their sum is zero, ask for an explicit split for that expense. Round to the currency's smallest unit using a deterministic rule and preserve the exact total. Settle in the currency of the debt. If a payment is made in another currency, explicitly record the amounts and the agreed equivalence. Each person can link their side of a reimbursement to their own private account. If a shared expense is corrected after a reimbursement, adjust the resulting balance and retain both transactions.

## 6. Credit cards

- Each card belongs to one user. A purchase records the original amount and an installment plan of 1, 2, 3, 4, 5, 6, 9, 12, 18, or 24 installments.
- Each billing cycle has a closing date and a due date. Users can edit the suggested dates for each period and correct the first installment. A statement can contain ARS and USD amounts, additional charges, and refunds.
- Full and partial payments record the date, account, amount, and currency. They reduce both the outstanding statement balance and the balance of the account used to pay. A card charge is an expense; paying the statement does not count it as a second expense. Users can view expenses by purchase date or installment month. Both views use the same underlying records and are not added together.
- A shared card purchase is visible in the household space as soon as it is recorded. The cardholder pays the card, and the other person reimburses their share of each installment month by month. Only shared items, the other person's share, and the item status are exposed.
- **Proposed billing cycle behavior.** Show each person's share of future installments as expected. Add the current month's share to the balance due for settlement when the corresponding statement closes. Keep the purchase split for its installments. Correct discrepancies with auditable adjustments.

| Shared purchase of $120,000 in three installments | Monthly amount |
| --- | ---: |
| Installment paid by the cardholder, whose share is 75% | $40,000 |
| Cardholder's share | $30,000 |
| Amount the other person reimburses | $10,000 |

## 7. Subscriptions, taxes, utilities, and reminders

- Each rule defines a description, schedule, currency, and, when applicable, a category, personal or shared scope, and a planned account or card. Examples include subscriptions, taxes, utilities, and commitments such as insurance.
- By default, a rule generates a pending bill. For a manual payment, confirmation pre-fills the last amount actually paid. The amount remains editable, along with the date and other confirmation details.
- A rule can record a payment automatically if its date, amount, and account or card are defined. Automation records the transaction in the app; the actual bank or card payment still goes through the usual channels.
- A payment calendar on the dashboard shows upcoming, overdue, and paid bills alongside credit card due dates. Alerts also go to phones and Telegram. The proposal is to use PWA notifications on phones and one Telegram connection per user. The initial suggestion is to notify users seven days before the due date and again on the due date. Each notification must respect the privacy of its scope.
- **Proposed automation criteria.** Create at most one occurrence per rule and period. Retries and restarts must not duplicate payments or notifications. Let users pause or end a rule or skip an occurrence without removing payment history. Make notifications outside the app generic by default, with no amounts or other private transaction details.

## 8. Dashboards, reporting, and financial planning

- **Personal dashboard.** Balances by currency and account, monthly income and expenses, upcoming bills, credit cards, and shortcuts for income, expenses, transfers, and batch entry.
- **Shared dashboard.** Household expenses, how much each person paid and owes, shared installments and upcoming bills, and the balance to settle by currency.
- **Reporting.** Search and filter by period, scope, currency, category, and any other fields the user can access. View transaction history and reconcile balances.
- **Planning.** Category budgets and savings goals in personal and shared spaces. Goals with tracked contributions, expense forecasts, and net worth trends by currency.
- **Files and rules.** Attach receipts with the same visibility as the parent transaction. Import and export CSV. Editable merchant or description rules suggest a category that users can override.
- **CLI.** Financial and administrative operations use the same use cases and permissions as the web app. Batch operations report what was processed and what needs correction.

## 9. Technical design

```mermaid
flowchart LR
    Web[Next.js and PWA] -->|REST and OpenAPI| API[NestJS]
    CLI[TypeScript CLI] -->|REST and OpenAPI| API
    API -->|Prisma ORM| DB[(PostgreSQL)]
    API --> Files[Receipts]
    API --> Alerts[PWA and Telegram notifications]
```

- **Monorepo.** Next.js, NestJS, and the CLI are applications in the same workspace. Share contracts and configuration when there are clear consumers. Only the NestJS backend accesses PostgreSQL, through Prisma ORM.
- **Proposed modules.** Identity and permissions; accounts and transactions; shared expenses and settlement; credit cards and statements; recurring bills and reminders; categories and rules; reporting and financial planning; files and imports.
- **Responsibilities.** NestJS enforces financial and access rules and coordinates operations. Next.js presents the interface and validates input to improve the experience. The CLI uses the same contracts and preserves the same guarantees.
- **Web validation.** Use Zod to validate form submissions and API response bodies before the web app uses them. Show actionable field errors in Rioplatense Spanish. Server-side validation remains authoritative for financial and access rules.
- **Proposed patterns.** Use cases for actions such as making a transfer, recording a purchase, and settling a reimbursement. Repositories and database transactions where operations need consistency. Adapters for notification channels and PDF formats. Inject dependencies such as a clock to verify statement closings and due dates without relying on the current date. Add abstractions when they solve a concrete problem.
- **Persistence and time.** Define reproducible migrations, consistency constraints, and keys to prevent duplicates when operations are retried. Store budget, closing, and due dates as business dates. Use the household timezone for schedules and UTC for audit timestamps. Buenos Aires is the proposed initial timezone.
- **Deletion.** Use soft delete for all application records. Retain existing references and historical data, and exclude archived records from active views and selection.

### Repository language

- Use English for repository documentation, code, identifiers (including variables, functions, types, and CSS classes), developer comments, tests, and commit messages.
- Keep user-facing app and mockup copy in Rioplatense Spanish. Do not translate localized strings just to make source code English.

### Frontend design system

- Centralize color, typography, spacing, corner radii, shadows, and interaction states in shared tokens. Start with components used by the dashboard and quick entry: buttons, fields, cards, selectors, tables, and alerts. Document their variants and states as they are added.
- Use BEM for custom CSS classes: `.block`, `.block__element`, and `.block--modifier`. Use lowercase names with hyphens between words. A modifier accompanies the base class, for example `button button--primary`.
- Name blocks by their UI function so they can be reused across screens. For example, `.card__title` works on both an account and a statement, `.form-field__label` works in different forms, and `.badge--overdue` works for different kinds of bills.
- Build screens from shared blocks. When a section needs its own structure, use a specific block such as `.transaction-form` while reusing the design system fields and buttons inside it.
- Verify that components work on a phone and with a keyboard, keep focus visible, and communicate errors with a message as well as color.

### Development and deployment

- Use Dev Containers and Docker Compose to run the monorepo and PostgreSQL in a reproducible environment. Document the commands to start the project, migrate the database, and run tests.
- Run the web app and the NestJS API together from the root checkout on `main` in one Dev Container.
- Run Proxmox on the mini PC and deploy the containers with Portainer. Nginx serves the web app and the API. LAN and Tailscale restrict access. Configure HTTPS for mobile use and PWA notifications. Keep credentials and secrets in environment configuration.
- There is one mini PC and no NAS or Proxmox Backup Server yet. Start by scheduling backups of PostgreSQL and receipts to a local destination separate from the app volumes, and verify a restore. A local backup does not protect against loss of the machine. Choosing an external or remote destination and defining retention and recovery objectives remain open.

## 10. Release order and acceptance criteria

| Release | What ships | How to verify it |
| --- | --- | --- |
| 1. Personal expense tracker | Development environment, one user with private access, PWA, design system foundation, accounts with opening balances, categories, quick entry for income and expenses, transfers, basic transaction search and correction, and a dashboard with monthly spending and balances by currency. | Without setting up a household, log an expense on a phone, find it again, and correct it with its history intact. Check that a transfer updates both balances without adding to spending. Verify use of shared tokens and BEM blocks, and test a backup restore before storing real data. |
| 2. Credit cards and recurring bills | Personal credit cards, installments, statements, payments, subscription management, tax and utility bills, a payment calendar, and reminders on the dashboard, on phones, and through Telegram. | The calendar distinguishes upcoming, overdue, and paid bills. A tax or utility payment pre-fills the last paid amount and allows a correction before confirmation. Retrying automatic recording still creates one transaction. An ARS and USD statement accepts a partial payment without counting card purchases a second time. |
| 3. Shared household expenses | A second user, separate private finances, a shared space, expense splitting, shared installments and bills, reimbursements, and the balance breakdown by currency. | With incomes of $3,000,000 and $1,000,000, a $100,000 shared expense splits into $75,000 and $25,000. A partial reimbursement reduces the debt and appears in its breakdown. A shared purchase in three installments creates a share to reimburse each month. Neither user can access the other's private account by its ID. |
| 4. Reports and planning | Expanded dashboard, advanced search and filters, favorites and batch entry, reconciliation, CSV, budgets, goals, forecasts, net worth history, receipts, and categorization rules. Complete financial and administrative CLI operations. | Totals stay in their own currencies, reports distinguish purchases from installments, exports respect the user's scope, and users can correct suggested categories. |
| 5. Credit card statement PDFs | Import a real bank statement, extract line items, and on confirmation automatically link clear matches and create identified new transactions. | The preview distinguishes matches, new transactions, and ambiguous cases. Ambiguous cases require review. Importing the same statement again does not duplicate transactions. Only the cardholder can see the PDF and the extracted data. |

### Testing

- **Unit tests.** Monetary precision, proportional and custom splits, income history, installment scheduling and rounding, debt, due dates, and recurring rules.
- **PostgreSQL integration tests.** Atomic transfers, rule retries, access with both user profiles, deduplication, corrections, partial payments, refunds, and reimbursements. Verify that permissions also hold when looking up a record by an ID the user should not have access to, searching, and exporting.
- **End-to-end validation.** Verify personal mobile entry, a cross-currency transfer, and a restore in the first release. Add partial payments and notifications with personal bills, shared installments and reimbursements with the second user, and reconciliation and CLI workflows with reporting. Validate the PDF importer in its release using a bank statement example with anonymized data where appropriate.

## 11. Decisions to finalize during delivery

- Define the Prisma schema, migration conventions, error conventions, CI, and UI libraries. These are implementation decisions and do not change the agreed product rules.
- Finalize rounding, when a shared installment becomes due for settlement, and how to handle changes to statements after settlement, together with their tests.
- Confirm notification lead times and verify notification support on the phones that will be used.
- Choose backup retention and an external destination when one becomes available.
- Before the PDF release, obtain a voluntarily provided statement and confirm the bank's formats, extraction quality, and which cases need review.
