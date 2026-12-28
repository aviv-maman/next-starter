# Configuration

The starter uses the same application code with local and remote PostgreSQL. The connection URL
selects the database. Changing it does not create tables or copy existing data.

## Environment files

Keep placeholders in the repository's `.env.example`. For local development, copy it to `.env.local`
at the repository root. Keep private files out of Git. Configure deployed instances through server
environment variables. A value already set in the process takes precedence over the file. Restart
the application after switching targets so its pool opens new connections.

[Next.js configuration](../next.config.ts) validates runtime settings through [Zod](../src/env.ts)
when starting the development or production server. An invalid configuration stops startup and
reports field names only. The build and type generation can run without private credentials. Keep
runtime values server-side. Tools outside Next.js must load the intended environment explicitly and
verify the effective target. See
[Next.js environment loading](https://nextjs.org/docs/app/guides/environment-variables).

Set `BETTER_AUTH_URL` to the origin alone, without a trailing slash. Use HTTPS except for local HTTP
on `localhost`, `127.0.0.1` or `[::1]`. Generate `BETTER_AUTH_SECRET` from at least 32 random bytes.
Startup rejects values shorter than 32 characters. Keep migration credentials separate.

| Variable                                   | Purpose                                                                                                         |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                             | Required PostgreSQL URL for the running application                                                             |
| `MIGRATION_DATABASE_URL`                   | Schema owner's URL, supplied only to migration tooling                                                          |
| `BETTER_AUTH_URL`                          | Public application origin, for example `http://localhost:3000` locally                                          |
| `BETTER_AUTH_SECRET`                       | Strong, randomly generated [Better Auth secret](https://better-auth.com/docs/installation) for this environment |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Credentials for the deployment's [GitHub OAuth app](https://better-auth.com/docs/authentication/github)         |
| `REGISTRATION_MODE`                        | Required. See [registration](04-authentication.md#registration) for exact values.                               |
| `ADMIN_USER_IDS`                           | Optional. See [administrators](04-authentication.md#administrators) for the list format.                        |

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
2. For a fresh database, apply the [committed migrations](08-development.md#prepare-postgresql). To
   preserve data, use a
   [backup and restore](https://www.postgresql.org/docs/current/backup-dump.html) into a clean
   target, then apply only outstanding migrations. Pause writes during the final copy.
3. Set the new connection details, restart and verify a protected read and write against the target.
   Keep the old database intact until the result is verified. Reconcile any new writes before
   switching back.
4. Review `ADMIN_USER_IDS` against the destination database before allowing traffic. If the
   application origin also changes, update the Better Auth URL and GitHub callback. A database-only
   change leaves the browser-facing URL alone.
