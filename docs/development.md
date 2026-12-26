# Run the API and its tests

Reopen the repository root in a Dev Container to get Node.js 24, pnpm 12.6.0, and two isolated PostgreSQL services. Run these commands from the repository root inside the container:

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm --filter @expense-tracker/api start
```

In another terminal, run `curl --fail http://localhost:3001/health`. Expect HTTP 200 and `{ "status": "ok" }`. This is a liveness check; it does not connect to PostgreSQL.

Set `PORT` in the API process environment to override the default of `3001`. It must be a decimal integer from 1 to 65535; an invalid value stops startup. Forward the chosen port in your editor if you need host access.

## Run the API tests

```sh
pnpm --filter @expense-tracker/api test
```

The tests use Node's test runner, Nest's testing utilities, and Supertest. They do not need a database. If you already have Node.js 24 and pnpm 12.6.0, the same install, build, start, and test commands also work outside the Dev Container.

## Development and test databases

| Service (Compose hostname) | Database | Storage |
| --- | --- | --- |
| `postgres` | `expense_dev` | Named volume, retained across container restarts |
| `postgres-test` | `expense_test` | In memory; discarded when the test container stops |

Neither service publishes a host port. Connect from the workspace over the Compose network; the credentials in `.devcontainer/compose.yaml` are local-only placeholders. Never use the development database for integration tests.

T2 owns Prisma setup, migrations, and database test commands. The initial API and tests need none of them.
