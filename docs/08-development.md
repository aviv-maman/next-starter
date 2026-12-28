# Development

For the current home page, follow [local setup](../README.md#run-locally). The steps below apply
once database migrations and authentication are implemented.

## First setup

1. Install the [selected toolchain](02-technology-stack.md#version-1-dependency-baseline). Use a
   dedicated development database. Obtain credentials for a development GitHub OAuth app.
2. Run `pnpm install --frozen-lockfile`. Use `pnpm exec playwright install chromium firefox webkit`
   when browser binaries are needed. See
   [Playwright browsers](https://playwright.dev/docs/browsers).
3. Copy `.env.example` to `.env.local` if the private file is absent. Fill in the
   [configuration](06-configuration.md). Use a separate generated secret for each deployment.
4. Register `http://localhost:3000/api/auth/callback/github` as the local callback for the default
   Better Auth route. For any other origin, adjust the
   [GitHub callback](https://better-auth.com/docs/authentication/github) to match.
5. Prepare PostgreSQL, then run `pnpm dev` and open `http://localhost:3000`. Follow the
   [first-account procedure](04-authentication.md#first-account). Confirm sign-out removes access to
   the protected page.

## Prepare PostgreSQL

Use a fresh database or an existing database dedicated to this deployment. For self-managed
PostgreSQL, an operator can run the following in
[psql](https://www.postgresql.org/docs/current/app-psql.html) as a database administrator on a fresh
instance. Confirm the connection with `\conninfo` first. Use different passwords at the prompts.
Stop if any example name is already in use.

```sql
\set ON_ERROR_STOP on
CREATE ROLE starter_migrator LOGIN;
\password starter_migrator
CREATE ROLE starter_app LOGIN;
\password starter_app
CREATE DATABASE starter OWNER starter_migrator;
REVOKE CONNECT, TEMPORARY ON DATABASE starter FROM PUBLIC;
GRANT CONNECT ON DATABASE starter TO starter_app;
\connect starter
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO starter_app;
```

For managed PostgreSQL, provision equivalent [roles and access](07-security.md#database-access) with
the provider's controls. The examples assume the default `public` schema.

1. Supply the migration connection only to the migration process. Verify its target with
   `SELECT current_database(), current_user;` and check the host and port.
2. Apply committed SQL with `pnpm exec drizzle-kit migrate`. Check the migration history.
   [Drizzle Kit](https://orm.drizzle.team/docs/drizzle-kit-migrate) uses the selected configuration.
3. As the object owner, [grant](https://www.postgresql.org/docs/current/sql-grant.html) the runtime
   role the required table and sequence privileges. Review grants for new objects after each schema
   change. Verify a normal application query and confirm the runtime role cannot create tables.
4. Start the application with only its runtime credentials.

## Everyday work

Use the [development commands](05-delivery.md#development-commands). Before running a database test
suite, confirm that it targets a fresh disposable instance. Never point tests at a development or
production database.

For intentional schema changes, update the [schema](03-database.md#migration-ownership), run
`pnpm exec drizzle-kit generate`, review the SQL and apply it to a disposable database first. Commit
the reviewed migration with the schema change. Test both a clean setup and an upgrade.

## Troubleshooting

| Symptom               | First check                                                          |
| --------------------- | -------------------------------------------------------------------- |
| Connection refused    | Service status, address and port from the application's network      |
| Authentication failed | Target database, login role, password encoding and host access rules |
| Certificate rejected  | Hostname and trusted CA for the selected server                      |
| Tables missing        | Effective connection target and applied migration history            |
| Permission denied     | Runtime grants for the affected table or sequence                    |
| GitHub redirect error | Registered callback URL and application origin                       |
