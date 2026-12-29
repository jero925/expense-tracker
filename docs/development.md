# Run the personal dashboard

Open the frontend worktree root in its Dev Container. Rebuild the container if it was created before the web package was added. Run these commands from the repository root:

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm --filter @expense-tracker/web test
pnpm --filter @expense-tracker/web build
pnpm start:dev
```

Open `http://localhost:3000`. Check the balance cards, categories and recent movements at 320, 390 and 1440 pixels. Use the keyboard to select **Claro** or **Oscuro**, reload to confirm the selection persists, then select **Sistema** and change the device preference.

The dashboard uses synthetic view data and can also run directly on Node.js 24 and pnpm 12.6.0 without an API or database. The V1 API snapshot (`f1d8cb3`) defines `/health` and `/ready`. The backend foundation (`85e8f14`) adds the authentication endpoints documented below. The dashboard data shape is internal to the web app until the financial endpoints have a contract.

# Run the API and its tests

Reopen the repository root in a Dev Container to get Node.js 24, pnpm 12.6.0, and two isolated PostgreSQL services. Run these commands from the repository root inside the container:

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm --filter @expense-tracker/api start
```

**Upgrading an existing Dev Container on Windows?** Run **Dev Containers: Rebuild Container** in VS Code, then run `pnpm install --frozen-lockfile --ignore-scripts` from the repository root inside the rebuilt container. The source files stay shared, but the container installs Linux dependencies into Docker volumes separate from your Windows `node_modules` directories. Keep your existing volumes, including the development database volume.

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
pnpm --filter @expense-tracker/api exec prisma migrate deploy
```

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

## Run the API tests

```sh
pnpm --filter @expense-tracker/api test
```

The default tests do not connect to PostgreSQL. With Node.js 24 and pnpm 12.6.0, you can also run these tests and start the built API outside the Dev Container without a database.

### Run the PostgreSQL integration tests

Use a dedicated, disposable `expense_test` instance, never the development database. In its Dev Container workspace, run:

```sh
export TEST_DATABASE_URL='postgresql://expense_test:local-test-only@postgres-test:5432/expense_test'
pnpm --filter @expense-tracker/api migrate:test
pnpm --filter @expense-tracker/api test:integration
```

Both commands require `TEST_DATABASE_URL` to point to `postgres-test:5432/expense_test` without URL query options. They never fall back to `DATABASE_URL`. The integration tests check the three migrated currency rows, HTTP readiness, operator provisioning (UUIDv7, hash-only credential storage, and duplicate rejection without overwriting), and the HTTP session lifecycle (digest-only storage, expiration, and revocation). The provisioning test leaves a synthetic test user in the disposable database.
