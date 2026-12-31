# Develop the web app and API together

Open the repository root on `main`. Its Dev Container runs Next.js and NestJS together. Next.js calls the API from the server via `API_BASE_URL=http://127.0.0.1:3001`. NestJS owns the persistent development database and uses a separate disposable database for integration tests.

The Compose project is named `backend_devcontainer` so the root checkout reuses the existing `backend_devcontainer_postgres-data` volume. Close any VS Code windows attached to the old worktrees before opening the root container.

Run **Dev Containers: Reopen in Container** in VS Code, or **Dev Containers: Rebuild Container** if it was already open. From the repository root inside the container, run:

```sh
pnpm install --frozen-lockfile
pnpm migrate:status
pnpm migrate # Apply pending development migrations, if any.
pnpm start:dev
```

Open the web app at `http://localhost:3000`. Inside the container, `curl --fail http://127.0.0.1:3001/ready` verifies API and database readiness. For an API-only run, use `pnpm --filter @expense-tracker/api start:dev`. To restart only the web app during troubleshooting, use `pnpm --filter @expense-tracker/web dev` with the API already running.

Keep `pnpm start:dev` running as you edit. Next.js uses Webpack with polling inside the container so it sees changes saved on Windows. The API command generates the Prisma client, polls for TypeScript changes, and restarts the API after a successful compilation. If compilation fails, the last successful API build keeps running while the compiler reports the error. Restart after changing the Prisma schema to regenerate the client. Press Ctrl+C to stop both servers.

Open Swagger UI at `http://localhost:3001/docs` while running `pnpm start:dev`. Use **Try it out** on `POST /auth/login`, then paste the returned `accessToken` into **Authorize** to test protected routes. Import `http://localhost:3001/openapi.json` into an API client for the same contract. These routes are served only with `NODE_ENV=development`, which the dev command sets.

The container installs Linux dependencies into named volumes separate from your Windows `node_modules` directories.

In another terminal, run `curl --fail http://localhost:3001/health`. Expect HTTP 200 and `{ "status": "ok" }`. This liveness check does not connect to PostgreSQL.

Set `PORT` to override the default of `3001`. It must be a decimal integer from 1 to 65535; an invalid value stops startup. Forward the chosen port in your editor if you need host access.

`DATABASE_URL` is optional. If set, it must be a `postgresql://` or `postgres://` URL with a host and database. Invalid configured values stop startup without printing the URL. The API does not run migrations at startup.

## Make the local API ready

| Compose hostname | Database | Storage |
| --- | --- | --- |
| `postgres` | `expense_dev` | Named volume, retained across container restarts |
| `postgres-test` | `expense_test` | In memory; discarded when the test container stops |

Neither database publishes a host port. The Dev Container workspace already sets the two URLs below; the credentials are local-only placeholders. Run the development migration only against your local development database.

```sh
export DATABASE_URL='postgresql://expense_dev:local-dev-only@postgres:5432/expense_dev'
pnpm --filter @expense-tracker/api exec prisma generate
pnpm migrate
```

Run these migration commands from the workspace root:

| Command | Purpose |
| --- | --- |
| `pnpm migrate:status` | Check the migration status for `DATABASE_URL`. |
| `pnpm migrate` | Apply pending migration files to `DATABASE_URL`. |
| `pnpm migrate:new --name add_feature` | Generate a migration on the local development database for review. The new migration remains pending until you run `pnpm migrate`. |
| `pnpm migrate:test` | Apply migrations to the disposable database configured by `TEST_DATABASE_URL`. |

After changing the Prisma schema and applying the migration, restart `pnpm start:dev` to regenerate the client.

Prisma generates the client into `apps/api/src/generated/prisma` (ignored by Git). API build and test scripts generate it automatically; the explicit command above also works when you only need to refresh the client. Generating does not connect to PostgreSQL.

After applying the migration and starting the API, run `curl --fail http://localhost:3001/ready`. Expect HTTP 200 and `{ "status": "ready" }`. If the API cannot query the currency table (including when no database is configured), expect a generic HTTP 503. `/health` still returns HTTP 200.

## Provision the first local user

In the Dev Container, apply the local migrations above before provisioning. Prisma installs the currencies, then creates the user, local credential, and session tables. The migrations do not create a user.

Build the API with `pnpm --filter @expense-tracker/api build`. Check usage with `pnpm --filter @expense-tracker/api --silent run provision:user --help`. This operator command uses the local `DATABASE_URL`; it does not start the API or expose a signup endpoint.

Run this in Bash with your chosen email. Enter a 15–256 character passphrase when prompted. The terminal does not echo it, and the command receives it only on stdin.

```bash
(
  set +ax
  unset -v passphrase
  if IFS= read -r -s -p 'Passphrase: ' passphrase; then
    printf '\n' >&2
    printf '%s\n' "$passphrase" | pnpm --filter @expense-tracker/api --silent run provision:user operator@example.test
  fi
)
```

The command prints `User provisioned.` on success. It trims and lowercases the email, rejects duplicates without changing their credentials, and stores only a salted passphrase hash.

## Sign in, inspect the session, and sign out

Use a provisioned user. There is no public signup. All three endpoints send `Cache-Control: no-store`.

| Request | Success | Rejected request |
| --- | --- | --- |
| `POST /auth/login` with JSON `{ "email": "…", "passphrase": "…" }` | `200` with `accessToken`, `tokenType: "Bearer"`, and `expiresAt` as an ISO 8601 UTC timestamp. The fixed lifetime is eight hours from issue; requests do not extend it. | `400` `Invalid login input` for malformed JSON or schema violations; `401` `Invalid credentials` for an unknown email or wrong passphrase; `429` `Too Many Requests` if throttled. |
| `GET /auth/me` with `Authorization: Bearer <accessToken>` | `200` with only `id` and canonical `email`. | `401` `Invalid session` for missing, malformed, unknown, expired, or revoked tokens. |
| `POST /auth/logout` with the same authorization header | `204` with no body; revokes only that session. | `401` `Invalid session` under the same conditions, including replay after logout. |

Login accepts only the two fields shown. Email is trimmed and lowercased. Enter the original passphrase verbatim: 15–256 Unicode characters, not blank, with no CR, LF, or NUL. The bearer is an opaque, unpadded base64url token issued only at login. PostgreSQL stores its SHA-256 digest, the user reference, and timestamps, never the bearer itself.

Error responses use `{ "statusCode": number, "message": string }`. Bearer failures include `WWW-Authenticate: Bearer`. Oversized or unsupported request bodies can be rejected by the HTTP parser (`413` or `415`). Internal failures return a generic `500`; a full login work limit returns `503` without queueing more password checks.

**Development limits.** Nest's in-memory login throttle permits 10 attempts per IP per minute and five schema-valid attempts per canonical email per minute. Login requests that reach the guard count towards the IP limit even with invalid credentials or fields. Password-check work is capped at two concurrent logins per process. Limits don't apply to the other routes. They are process-local, reset on restart, and are not a production protection for replicated or exposed API instances. Revoked and expired session rows are retained; automated cleanup is not part of this slice.

**Transport and secrets.** Express uses the socket IP and does not trust forwarding headers; behind a proxy, clients can share the proxy's IP limit. Use HTTPS for real credentials and bearer tokens, and configure a reverse proxy to avoid logging bodies, authorization headers, or login responses. Define trusted proxy boundaries and deployment-wide limits before exposing the service; do not enable blanket trust for client-supplied headers.

### Try all three endpoints without putting secrets in shell history

The [disposable PostgreSQL integration tests](#run-the-postgresql-integration-tests) exercise the full flow against `expense_test`. For a manual run, use a provisioned *synthetic* user and a loopback API inside the isolated Dev Container. To target the disposable database, run its `migrate:test` first, then provision and start the API with `DATABASE_URL='postgresql://expense_test:local-test-only@postgres-test:5432/expense_test'` for those two commands only. Do not apply the disposable credentials or URL to a host or development database.

This Bash example reads the passphrase silently, transports it over stdin (not arguments or environment), and keeps the returned token in the client process. It prints only HTTP statuses. Keep `http://127.0.0.1:3001` for disposable credentials only; for real credentials point it at your trusted `https://` endpoint. Don't paste real credentials into a command or enable request tracing.

```bash
(
  set +ax
  unset -v passphrase
  IFS= read -r -s -p 'Passphrase: ' passphrase || exit 1
  printf '\n' >&2
  printf '%s' "$passphrase" | node --input-type=module -e '
    import { readFileSync } from "node:fs";
    const [base, email] = process.argv.slice(1);
    const login = await fetch(`${base}/auth/login`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, passphrase: readFileSync(0, "utf8") }),
      redirect: "error",
    });
    console.log("login:", login.status);
    if (!login.ok) process.exit(1);
    const { accessToken, tokenType } = await login.json();
    const headers = { Authorization: `${tokenType} ${accessToken}` };
    console.log("me:", (await fetch(`${base}/auth/me`, { headers, redirect: "error" })).status);
    console.log("logout:", (await fetch(`${base}/auth/logout`, { method: "POST", headers, redirect: "error" })).status);
    console.log("me after logout:", (await fetch(`${base}/auth/me`, { headers, redirect: "error" })).status);
  ' http://127.0.0.1:3001 operator@example.test
)
```

Expect `200`, `200`, `204`, and `401` in that order.

## Create and read personal accounts

Send `Authorization: Bearer <accessToken>` with all account requests. `POST /accounts` creates an account and its opening entries in one database transaction. For example:

```json
{
  "name": "Bank account",
  "kind": "bank",
  "openingDate": "2026-07-09",
  "openingBalances": [
    { "currency": "ARS", "amount": "12000.34" },
    { "currency": "USD", "amount": "50.00" }
  ]
}
```

Only `name` is required. `kind` accepts `bank`, `cash`, `wallet`, or `other`. The opening date defaults to today in Buenos Aires and omitting `openingBalances` opens the account with ARS `"0.00"`. Use each currency once, with up to two decimal places for ARS and USD or eight for BTC. Opening entries affect the account balance and carry the ledger kind `opening_balance`.

The create response (`201`) and `GET /accounts/:id` (`200`) return `id`, `name`, `kind`, and `balances`, with decimal strings for IDs and amounts. `GET /accounts` returns the same objects in an array for the signed-in user. Requests without a valid session receive `401`. An account outside the user's scope receives `404`.

## Categorize and record transactions

Use the bearer token for each request. `GET /categories` lists active categories in the shared catalog. Create a category with `POST /categories` and a body such as `{ "kind": "expense", "name": "Groceries", "icon": "shopping-basket" }`. Send `parentId` as a string to create a subcategory of the same kind. `PATCH /categories/:id` can update `name`, `icon`, or `parentId`. Send `"parentId": null` to move a category to the top level.

`DELETE /categories/:id` archives a category and returns `204`. Move or archive any active subcategories first. `GET /categories/:id` can still resolve archived categories by ID for transaction history and includes their `deletedAt` timestamp. Archived categories cannot be edited or selected for new transactions.

Send this body to `POST /transactions` with an `Idempotency-Key` header unique to the entry. Substitute IDs from your actual account and categories.

```json
{
  "kind": "expense",
  "accountId": "1",
  "currency": "ARS",
  "amount": "120.00",
  "businessDate": "2026-12-28",
  "allocations": [
    { "categoryId": "2", "amount": "90.00" },
    { "categoryId": "3", "amount": "30.00" }
  ]
}
```

For a single category, send `categoryId` in place of `allocations`. Income and expenses can both use splits. Every split must use a distinct active category of the matching kind, with positive amounts that add up to the total. The amount is a positive decimal string for both kinds. Currency defaults to ARS. `memo` and `paymentMethod` are optional. Using a new currency opens that currency's balance on the chosen account.

The API returns `201` with the transaction ID and formatted allocations. To retry a submission, send the same key and data. The API returns the original transaction without adding another posting. Reusing the key with different data returns `409`. `GET /transactions/:id` returns the owner's transaction and responds with `404` for another user's transaction.

## Run the API tests

Keep API tests next to the module they exercise under `apps/api/src`. Use `*.test.ts` for tests that run without PostgreSQL and `*.integration.ts` for tests that use the disposable PostgreSQL instance. Shared test configuration lives in `apps/api/test/support`.

```sh
pnpm --filter @expense-tracker/api test
```

The default tests do not connect to PostgreSQL. With Node.js 24 and pnpm 12.6.0, you can also run these tests and start the built API outside the Dev Container without a database.

### Run the PostgreSQL integration tests

Use a dedicated, disposable `expense_test` instance, never the development database. In its Dev Container workspace, run:

```sh
export TEST_DATABASE_URL='postgresql://expense_test:local-test-only@postgres-test:5432/expense_test'
pnpm migrate:test
pnpm --filter @expense-tracker/api test:integration
```

Both commands require `TEST_DATABASE_URL` to point to `postgres-test:5432/expense_test` without URL query options. They never fall back to `DATABASE_URL`. The integration tests check the three migrated currency rows, HTTP readiness, operator provisioning (UUIDv7, hash-only credential storage, and duplicate rejection without overwriting), and the HTTP session lifecycle (digest-only storage, expiration, and revocation). The provisioning test leaves a synthetic test user in the disposable database.
