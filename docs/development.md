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

In the Dev Container, apply the local migrations above before provisioning. Prisma installs the currencies, then creates the user and local credential tables. The migrations do not create a user.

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

Both commands require `TEST_DATABASE_URL` to point to `postgres-test:5432/expense_test` without URL query options. They never fall back to `DATABASE_URL`. The integration tests check the three migrated currency rows, HTTP readiness, and operator provisioning (UUIDv7, hash-only credential storage, and duplicate rejection without overwriting). The provisioning test leaves a synthetic test user in the disposable database.
