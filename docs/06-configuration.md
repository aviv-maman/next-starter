# Configuration

[Server startup](../next.config.ts) requires a database URL, origin, secret, at least one sign-in
method and an explicit registration mode. Builds and type generation need no credentials. The
[validator](../src/env.ts) keeps values out of error messages.

Use a PostgreSQL URL with a host and database name. Omit query strings and fragments. The driver
controls TLS. Keep the migration URL out of the web server environment. Both the app and migrations
use plaintext only for `127.0.0.1` and `[::1]`. All other hosts, including `localhost`, require a
trusted certificate that matches the host. See [database access](07-security.md#database-access).

## Environment files

Copy `.env.example` to `.env.local` if the private file is missing. Replace the placeholders. Keep
credentials server-side and out of Git. Process settings take precedence over
[Next.js environment files](https://nextjs.org/docs/app/guides/environment-variables).

For each OAuth provider you want, set its client ID and secret. Leave both blank or unset to disable
it. Startup rejects incomplete pairs. For [email codes](04-authentication.md#email-codes), set
`EMAIL_OTP_ENABLED=true` and configure [delivery](#optional-email-delivery). Email can be the only
method. Restart after changes. Before disabling any method, make sure its users have connected
another one.

Register the exact callback for each enabled OAuth provider. With the example `BETTER_AUTH_URL`, use
these URLs.

| Provider                                                                | Callback                                         |
| ----------------------------------------------------------------------- | ------------------------------------------------ |
| [GitHub OAuth app](https://better-auth.com/docs/authentication/github)  | `http://127.0.0.1:3000/api/auth/callback/github` |
| [Google web client](https://better-auth.com/docs/authentication/google) | `http://127.0.0.1:3000/api/auth/callback/google` |

The example uses `invitation`. To register a new user,
[issue a code](04-authentication.md#invitation-codes) from a separate shell. Existing users can
leave the code blank.

Set `BETTER_AUTH_URL` to the origin alone, without a trailing slash. Use HTTPS except for local HTTP
on `localhost`, `127.0.0.1` or `[::1]`. Generate `BETTER_AUTH_SECRET` from at least 32 random bytes.
Startup rejects values shorter than 32 characters. Keep migration credentials separate.

| Variable                                   | Purpose                                                                                                         |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                             | Runtime PostgreSQL URL for the application role                                                                 |
| `MIGRATION_DATABASE_URL`                   | Schema owner's URL, supplied only to migration tooling                                                          |
| `BETTER_AUTH_URL`                          | Public application origin, for example `http://127.0.0.1:3000` locally                                          |
| `BETTER_AUTH_SECRET`                       | Strong, randomly generated [Better Auth secret](https://better-auth.com/docs/installation) for this environment |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Set both to enable GitHub                                                                                       |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Set both to enable Google                                                                                       |
| `EMAIL_OTP_ENABLED`                        | `true` enables email sign-in and requires SMTP. Defaults to `false`.                                            |
| `REGISTRATION_MODE`                        | Required. See [registration](04-authentication.md#registration) for exact values.                               |
| `ADMIN_USER_IDS`                           | Optional. See [administrators](04-authentication.md#administrators) for the list format.                        |

## Optional email delivery

Leave the five delivery settings below empty or unset to disable delivery. GitHub and Google work
without email. Configuring SMTP enables
[email address changes](04-authentication.md#email-address-changes) and
[security notifications](04-authentication.md#security-notifications) for address changes and new
sign-in methods. Only `EMAIL_OTP_ENABLED=true` enables email sign-in.

Before deployment, set `Common.appName` in [the shared messages](../messages/en-shared.json) and
give users a way to contact the site administrator. Check the recipient inbox after connecting a new
method in a test account.

To use a provider, verify your sending domain and set these variables on the server. Restart after
changes. Startup checks the settings without contacting the provider.

| Variable        | Value                                                              |
| --------------- | ------------------------------------------------------------------ |
| `EMAIL_FROM`    | One authorized sender address, such as `accounts@auth.example.com` |
| `SMTP_HOST`     | Provider's DNS name, such as `smtp.example.com`                    |
| `SMTP_PORT`     | `465` for implicit TLS or `587` for STARTTLS                       |
| `SMTP_USER`     | SMTP username                                                      |
| `SMTP_PASSWORD` | SMTP password or a sending key supplied by the provider            |

The starter configures [Nodemailer](https://nodemailer.com/smtp) to require STARTTLS on every
provider port except 465. Keep credentials private and use a key restricted to sending from your
domain when available.

If the password contains `$`, set `SMTP_PASSWORD` in the server's process environment and omit it
from all loaded `.env` files. Even a blank entry can trigger
[Next.js variable expansion](https://nextjs.org/docs/app/guides/environment-variables#referencing-other-variables).
If you supply the password only in `.env.local`, escape each literal `$` as `\$` for Next.js.
[Node's `--env-file`](https://nodejs.org/api/cli.html#--env-filefile) keeps that backslash.

For local development, use a mail catcher such as [Mailpit](https://mailpit.axllent.org/docs/). Bind
its SMTP service and inbox to loopback only. Set `EMAIL_FROM=sender@example.com`,
`SMTP_HOST=127.0.0.1` and `SMTP_PORT=1025`. Leave both credentials empty. Only `127.0.0.1` and `::1`
allow this setup. Use synthetic addresses and check the inbox at `http://127.0.0.1:8025`.

Call [`sendEmail`](../src/lib/email.ts) from server code with one recipient and a translated subject
and plain-text body. Use this check only with the local mail catcher. Confirm that the shell and
`.env.local` point to loopback and leave both credentials empty. Start
`node --conditions=react-server --env-file=.env.local` from the project root and run the following
in the Node.js prompt.

```js
const { sendEmail } = await import("./src/lib/email.ts");
await sendEmail({ to: "reader@example.com", subject: "Delivery check", text: "Test message" });
```

Success means the SMTP server accepted the message. Check the inbox separately. The sender stops
waiting after 10 seconds. A lost reply can leave acceptance uncertain, so it never retries
automatically.

## Choose a database

Use one of these example entries, replacing the placeholders with the deployment's values. Encode
special characters in the username and password as
[URI components](https://www.postgresql.org/docs/current/libpq-connect.html#LIBPQ-CONNSTRING-URIS).

Local PostgreSQL on the same machine as the Node.js process

```dotenv
DATABASE_URL=postgresql://starter_app:<password>@127.0.0.1:5432/starter
```

Remote PostgreSQL on a private network

```dotenv
DATABASE_URL=postgresql://starter_app:<password>@db.example.com:5432/starter
```

The examples show the destination only. Enforce [verified TLS](07-security.md#database-access) for a
remote host. A private certificate authority may require its CA certificate in the driver's trust
configuration. A database in a different container also needs its own reachable hostname. Loopback
always refers to the environment running the connecting process.

Set the migration connection separately for the same target with its migration role. Confirm the
host, port, database name and role before applying changes. Keep development, test and production
credentials separate.

## Switch safely

1. Check that the destination exists, permits the intended connection and has the expected schema.
2. For a fresh database, apply the [committed migrations](#prepare-postgresql). To preserve data,
   use a [backup and restore](https://www.postgresql.org/docs/current/backup-dump.html) into a clean
   target, then apply only outstanding migrations. Pause writes during the final copy.
3. Set the new connection details, restart and verify a protected read and write against the target.
   Keep the old database intact until the result is verified. Reconcile any new writes before
   switching back.
4. Review `ADMIN_USER_IDS` against the destination database before allowing traffic. If the
   application origin also changes, update the Better Auth URL and OAuth callbacks. A database-only
   change leaves the browser-facing URL alone.

## Prepare PostgreSQL

Choose one database setup for local development.

- [Native PostgreSQL 19](#native-postgresql-19) runs directly on your computer.
- [Docker Compose](#docker-compose) runs PostgreSQL 19 in a container with its own storage.

Both options run Next.js on your computer with `npm run dev`.

### Native PostgreSQL 19

Install [PostgreSQL 19](https://www.postgresql.org/download/) and put its `bin` directory first on
`PATH`. Check `postgres --version` and `psql --version`. Both should report 19.x. For example, in
PowerShell with the default Windows installation, use this for the current terminal.

```powershell
$env:Path = "C:\Program Files\PostgreSQL\19\bin;$env:Path"
```

The [integration tests](05-delivery.md#verification) start their own servers. You can leave the
local PostgreSQL service stopped when running them.

### Roles and migrations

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
2. Apply committed SQL with `npm run db:migrate`. Check the migration history.
   [Drizzle Kit](https://orm.drizzle.team/docs/drizzle-kit-migrate) uses the selected configuration.
3. As the object owner, [grant](https://www.postgresql.org/docs/current/sql-grant.html) the runtime
   role the required table and sequence privileges. Review grants for new objects after each schema
   change. Verify a normal application query and confirm the runtime role cannot create tables.
4. Start the application with only its runtime credentials.

### Runtime grants

For the current schema, the [disposable database](../tests/postgres.ts) uses these runtime grants.

```sql
GRANT SELECT, INSERT, UPDATE ON "user", account TO starter_app;
GRANT SELECT, INSERT (user_id, communication_locale), UPDATE (communication_locale)
  ON user_preferences TO starter_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON session, verification TO starter_app;
GRANT SELECT, DELETE ON invitation TO starter_app;
GRANT SELECT, INSERT (action, provider, user_id) ON security_event TO starter_app;
GRANT INSERT (action, actor_id, target_id, affected_sessions) ON audit_event TO starter_app;
```

### Audit access

Keep [audit history](03-database.md#administration-audit-log) private. The application can append
events. It cannot supply the timestamp or event ID, read the log, change past entries or delete
them. An application administrator has no log viewer. Restrict access to trusted operators and
review it periodically. Anyone with the runtime credentials could still insert false events.

Use separate database roles for inspection and scheduled cleanup. Keep both credentials out of the
application. To create the [event cleanup](03-database.md#event-retention) login on a self-managed
database, connect to `starter` as an administrator in `psql` after migration.

```sql
CREATE ROLE starter_retention LOGIN;
\password starter_retention
GRANT CONNECT ON DATABASE starter TO starter_retention;
GRANT USAGE ON SCHEMA public TO starter_retention;
GRANT DELETE, SELECT (created_at) ON public.audit_event, public.security_event TO starter_retention;
```

For an existing inspection role with database access and schema usage, run
`GRANT SELECT ON public.audit_event TO starter_auditor;` separately.

### Invitation operator

For invitation mode, create a separate login for the [operator command](../scripts/invite.ts). In
`psql`, connect to the target database as an administrator. Choose a distinct password.

```sql
CREATE ROLE starter_issuer LOGIN;
\password starter_issuer
GRANT CONNECT ON DATABASE starter TO starter_issuer;
GRANT USAGE ON SCHEMA public TO starter_issuer;
GRANT INSERT, SELECT (id, expires_at), DELETE ON invitation TO starter_issuer;
```

In a separate shell, supply the issuer connection as `DATABASE_URL` only to the invitation command.
Check the database name, host and role before issuing a code. Keep issuer credentials out of the web
server environment and its `.env.local`. The runtime role can redeem codes but cannot issue them.

## Docker Compose

Docker Compose reads [compose.yaml](../compose.yaml) and starts a
[PostgreSQL 19](https://hub.docker.com/_/postgres) container. Next.js and Drizzle connect to it at
`127.0.0.1:5434`. To change the port, set `STARTER_DB_PORT` in your terminal before starting Compose
and use the same port in every connection URL.

With Docker running, run these commands once from the project root.

```sh
node scripts/create-postgres-password.ts
docker compose up --wait
docker compose exec db psql -U postgres -d postgres
```

The first command creates a random administrator password in the Git-ignored `.docker-secrets/`
directory. Keep it private. Compose mounts the file as a
[secret](https://docs.docker.com/compose/how-tos/use-secrets/). PostgreSQL reads it when
initializing an empty volume. Replacing the file does not change an existing database password.

If password generation stops with `EEXIST`, check `.docker-secrets/` for files, including hidden
ones. Only when the directory is empty, run `rmdir .docker-secrets` and retry the first command.
Keep any existing password file.

1. In the container's `psql` prompt, run the [role and database setup](#roles-and-migrations) one
   command at a time. Choose separate passwords for the migrator and the app. Exit with `\q`.
2. On the host, set `MIGRATION_DATABASE_URL` to
   `postgresql://starter_migrator:<password>@127.0.0.1:5434/starter` in a separate shell. Run
   `npm run db:migrate`, then close that shell.
3. Run `docker compose exec db psql -U starter_migrator -d starter` and apply the
   [runtime grants](#runtime-grants). For invitation mode, use
   `docker compose exec db psql -U postgres -d starter` for the
   [invitation operator](#invitation-operator).
4. Set `DATABASE_URL` in `.env.local` to
   `postgresql://starter_app:<password>@127.0.0.1:5434/starter`. Follow the
   [environment instructions](#environment-files) for the remaining settings.

Use `docker compose down` to stop and remove the container and `docker compose up --wait` to start
it again. The named volume keeps your data. **Adding `--volumes` to `down` deletes that data.** Use
a distinct [Compose project name](https://docs.docker.com/compose/how-tos/project-name/) and port
for each copy of the starter.

The [integration tests](05-delivery.md#verification) still use native PostgreSQL 19 tools and create
separate disposable clusters.

## Everyday work

Avoid deleting the entire `.tmp/` folder because it can contain a local database, credentials and
the active package store.

Use the [development commands](05-delivery.md#development-commands). Before running a database test
suite, confirm that it targets a fresh disposable instance. Never point tests at a development or
production database.

Keep one `initial` migration while every database can be recreated. After a
[schema change](03-database.md#migration-ownership), move the previous migration folder outside
`drizzle/` and run `npm run db:generate -- --name initial`. Review the SQL and test it on a fresh
disposable database. Recreate any disposable database that used the old baseline before applying its
replacement. Commit the replacement SQL and snapshot with the schema.

Once an existing database needs to retain data, preserve applied migrations. Generate a named
migration for each change and test both a clean setup and an upgrade.

## Troubleshooting

| Symptom               | First check                                                          |
| --------------------- | -------------------------------------------------------------------- |
| Connection refused    | Service status, address and port from the application's network      |
| Authentication failed | Target database, login role, password encoding and host access rules |
| Certificate rejected  | Hostname and trusted CA for the selected server                      |
| Tables missing        | Effective connection target and applied migration history            |
| Permission denied     | Runtime grants for the affected table or sequence                    |
| OAuth redirect error  | Registered callback URL and application origin                       |
