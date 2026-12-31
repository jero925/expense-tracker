# Release 1 backend data model — draft

One personal ledger tracks each account's balance separately by currency. Each transaction has a stable ID and one or more complete revisions, so a correction replaces what reports count without erasing what was originally recorded. This is a PostgreSQL design proposal for [Release 1](plan.md#10-release-order-and-acceptance-criteria), not an implemented schema. Cards, recurring bills, households, and receipts are out of scope.

## Entity relationships

```mermaid
erDiagram
    USER ||..o{ ACCOUNT : owns
    USER ||..o{ TRANSACTION : owns
    USER ||..o{ TRANSACTION_REVISION : records
    ACCOUNT ||..o{ ACCOUNT_CURRENCY : has
    CURRENCY ||..o{ ACCOUNT_CURRENCY : denominates
    CATEGORY |o..o{ CATEGORY : "is parent of"
    TRANSACTION ||..|{ TRANSACTION_REVISION : has
    TRANSACTION_REVISION ||..|{ POSTING : contains
    ACCOUNT_CURRENCY ||..o{ POSTING : receives
    POSTING ||..o{ CATEGORY_ALLOCATION : "splits into"
    CATEGORY ||..o{ CATEGORY_ALLOCATION : classifies

    USER {
        uuid id PK "UUIDv7"
        text identity_subject UK
    }
    ACCOUNT {
        bigint id PK
        uuid user_id FK
        text name
        text kind
    }
    CURRENCY {
        text code PK
        smallint minor_unit_precision
    }
    ACCOUNT_CURRENCY {
        bigint id PK
        bigint account_id FK
        text currency_code FK
    }
    CATEGORY {
        bigint id PK
        bigint parent_category_id FK
        text name
        text kind
        text icon
        timestamptz deleted_at
    }
    TRANSACTION {
        bigint id PK
        uuid user_id FK
    }
    TRANSACTION_REVISION {
        bigint id PK
        bigint transaction_id FK
        integer revision_number
        text kind
        date business_date
        text memo
        text payment_method
        text adjustment_reason
        text correction_reason
        uuid recorded_by_user_id FK
        timestamptz recorded_at
    }
    POSTING {
        bigint id PK
        bigint revision_id FK
        bigint account_currency_id FK
        bigint amount_minor
        text role
    }
    CATEGORY_ALLOCATION {
        bigint id PK
        bigint posting_id FK
        bigint category_id FK
        bigint amount_minor
    }
```

## Proposed constraints and ledger rules

- **Identifiers.** Use UUIDv7 for users and for sensitive entities such as cards in a later release. Use PostgreSQL `bigint GENERATED ALWAYS AS IDENTITY` for ordinary records, including accounts, categories, and transactions (income and expenses). Foreign keys match the referenced key type. Currency keeps its natural string code as its key. ID type does not replace authorization.
- **Fields and keys.** Fields are required except `ACCOUNT.kind`, `CATEGORY.parent_category_id`, `CATEGORY.deleted_at`, and revision `memo`, `payment_method`, `adjustment_reason`, and `correction_reason`. Account kinds, when present, are `bank`, `cash`, `wallet`, or `other`. `identity_subject` is an identity reference only; authentication credentials are not modeled. Propose uniqueness of `(account_id, currency_code)` and `(transaction_id, revision_number)`. Revision numbers increase within a transaction. `business_date` is the reporting date; `recorded_at` is the audit instant, recorded in UTC.
- **Ownership and categories.** The recording user and every posting's account owner must match the transaction owner. The backend scopes reads, writes, history, and reports to that owner. Categories are an editable shared catalog, not user-owned; `kind` is `income` or `expense`. A category may have one same-kind parent, without cycles. Each allocation references a category of the same kind as the income or expense revision. Archived categories retain their allocations and are excluded from new entries.
- **Exact amounts.** Store signed minor units in postings. Allocation amounts are positive minor units in the posting's currency. ARS and USD have 2 decimal places; BTC has 8. Use decimal strings in the API and exact conversion to and from minor units; reject excess precision. Never sum amounts across currencies.

| Revision kind | Postings and category allocations |
| --- | --- |
| `income` | One positive `principal` posting and one or more allocations whose sum equals the amount. |
| `expense` | One negative `principal` posting and one or more allocations whose sum equals its absolute amount. |
| `opening_balance`, `adjustment` | One signed `principal` posting and no allocations. These affect balances only. An adjustment requires an `adjustment_reason`. |
| `transfer` | Exactly one negative `transfer_out` and one positive `transfer_in` between distinct `ACCOUNT_CURRENCY` rows (which may be in the same account). Store the actual amount on each side; absolute amounts must match for same-currency transfers only. An optional separate negative `fee` posting uses the charged account and currency. Transfer postings have no category allocations in this draft. |

**Revision writes and reporting.** A correction appends a complete replacement revision with a `correction_reason`; a corrected adjustment also retains its adjustment reason. Write the revision, postings, and allocations in one database transaction, leaving earlier revisions and their child rows immutable for audit. For current balances and monthly reporting, select the highest revision number per transaction before applying date or category filters. Derive balances by summing all selected postings per account and currency. Group income and spending by business month and currency using income and expense allocations, without also counting their principal postings. Transfer principal is neither income nor spending; show fees separately. Whether and how fees enter monthly spending by category remains open.

Keys, allowed values, and row-level checks are proposed PostgreSQL constraints. Authorization, same-owner and same-kind checks, revision immutability, and whole-revision posting and allocation rules must hold at the write boundary. The division between database enforcement and transactional backend validation is not finalized.

## Verification guide

- **Currency transfer.** Exchange ARS for USD in one account: `-100000` ARS minor units (`"-1000.00"`), `+100` USD minor units (`"1.00"`), and a separate `-2500` ARS fee (`"-25.00"`). Expect balance changes of `"-1025.00"` ARS and `"1.00"` USD, no income or spending from the principal, and a separately visible `"25.00"` ARS fee.
- **Expense correction.** On the same business date, replace an ARS `"120.00"` expense (Groceries `"100.00"`, Household `"20.00"`) with `"110.00"` (Groceries `"90.00"`, Household `"20.00"`). Expect one `"110.00"` debit and only the corrected split in monthly spending. History still shows the original under the same transaction ID, with the correction's reason, actor, and timestamp on the new revision.
- **Rejected writes.** Check that a foreign-owned endpoint, missing transfer side, same-currency mismatch, excess decimal precision, or incorrect allocation total is rejected without changing balances or leaving a partial revision.
