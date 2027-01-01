# Database

See [PostgreSQL setup](06-configuration.md#prepare-postgresql) for roles and migrations.

## Choices

PostgreSQL is the only supported database. Use **PostgreSQL 19** as the reference version for
development, CI and deployment. Keep the
[minor release](https://www.postgresql.org/support/versioning/) current. The integration suites
require version 19.

Use a [transaction](https://www.postgresql.org/docs/current/tutorial-transactions.html) when several
database changes must succeed or fail together.
[Row-level locking](https://www.postgresql.org/docs/current/explicit-locking.html) is available when
competing writes need coordination.

Use Drizzle ORM for TypeScript schemas and queries. Use the built-in
[Drizzle Postgres driver](https://orm.drizzle.team/docs/get-started-postgresql) through
`drizzle-orm/postgres` for Node.js. Keep the connection URL private and reuse a bounded connection
pool.

## Runtime

Use [getDb](../src/db/client.ts) in Node.js server code. Each process shares one lazy pool. The
starter allows up to four connections per process and retires idle connections after 30 seconds.
Budget for all processes and reserve connections for maintenance before scaling. Use a numeric
loopback address for local development. Other hosts require verified TLS.

Use `await closeDb()` in a script's `finally` block after its work finishes. Keep the pool open
between requests. To run the [read-only connection check](../scripts/check-db.ts) with an exported
`DATABASE_URL`, use `node --conditions=react-server scripts/check-db.ts`. The check verifies pool
reuse and a simple query.

## Daily cleanup

Schedule session, invitation and [event](#event-retention) cleanup once a day per database, even
when several app instances share it. The app starts no background job. Use the
[Linux cron example](08-deployment.md#schedule-database-cleanup) or run the same commands in the
deployment scheduler. Use
[`psql -Xw -v ON_ERROR_STOP=1`](https://www.postgresql.org/docs/19/app-psql.html) to skip startup
files, avoid password prompts and stop on SQL errors.

### Expired sessions

Run [cleanup-sessions.sql](../scripts/cleanup-sessions.sql) as `starter_app`.

Better Auth rejects expired sessions even if no request deletes the row. The job removes obsolete
tokens, IP addresses and user agents. It compares the UTC timestamps to the database clock
independently of the scheduler's time zone. Measure the job on real data before adding an expiry
index.

### Expired invitations

Run [cleanup-invitations.sql](../scripts/cleanup-invitations.sql) as `starter_app`. An invitation
cannot be redeemed at or after its expiry. The job removes the leftover hash and keeps valid
invitations. Both expiry jobs use the database clock.

## Account preferences

The [preferences table](../src/db/schema/user-preferences.ts) has one row per user who has saved a
setting. Its primary key references the user and cascades on deletion. A missing row or a null
`communication_locale` means the default language for
[security notifications](04-authentication.md#security-notifications). When adding a supported
language, include the PostgreSQL enum change in the migration.

Before retiring a language, stop accepting new saves for it on every running version. Set matching
`communication_locale` values to `NULL` and verify that none remain before removing the
translations. This lets notifications fall back to the default language. Removing the label from the
[PostgreSQL enum](https://www.postgresql.org/docs/19/datatype-enum.html) requires recreating the
type.

The [account action](../src/app/[locale]/account/actions.ts) checks the submitted user ID against
the verified session and uses the session owner for the [write](../src/db/user-preferences.ts).
Concurrent saves update only the language column. The last committed choice wins. Other devices see
the change the next time they load the account page. Session checks skip the preference lookup.

## Personal security activity

The [personal history](04-authentication.md#personal-security-activity) uses a separate
[table](../src/db/schema/security-events.ts). Each event stores an ID, user ID, timestamp, action
and the provider name for social sign-ins and connections. PostgreSQL assigns both the ID and the
timestamp. Deleting the user removes their history.

The [query](../src/db/security-events.ts) matches the current unexpired session to its owner's
events. An index on user ID, timestamp and event ID supports reading the latest 20 events in a
consistent order even when timestamps match.

Each activity insert runs in its own transaction with a
[500 ms statement timeout](https://www.postgresql.org/docs/19/runtime-config-client.html#RUNTIME-CONFIG-CLIENT-STATEMENT).
PostgreSQL cancels a blocked insert and the application logs a fixed diagnostic. The account
operation stays in effect. [`SET LOCAL`](https://www.postgresql.org/docs/19/sql-set.html) keeps the
timeout specific to this transaction. It does not limit the wait for a pool connection.

## Administration audit log

Each successful [moderation action](04-authentication.md#administrators) appends one
[audit event](../src/db/schema/audit.ts) in the same transaction. PostgreSQL assigns the event ID
and timestamp. The application supplies the action, the verified administrator's user ID, the target
user ID and the number of session rows deleted. A ban includes any expired rows it removes. Unbans,
ban edits and display name changes record zero. The log excludes session IDs, tokens, IP addresses,
names, email addresses, user agents and ban reasons. User IDs remain in the log independently of the
user records.

## Event retention

Start with **90 days** for both personal activity and the audit log. Choose a window that fits the
deployment's
[retention requirements](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html#disposal-of-logs),
including backups and exports. Run [cleanup-audit.sql](../scripts/cleanup-audit.sql) daily as
[`starter_retention`](06-configuration.md#audit-access). The
[example schedule](../deployment/cleanup.crontab) passes `-v retention_days=90` to `psql`.

The job deletes events older than the specified number of 24-hour periods. It keeps events at the
exact cutoff. Zero and negative values delete nothing. Events remain until a job runs.

## Migration ownership

Use the [Relations v2 adapter](https://better-auth.com/docs/adapters/drizzle#drizzle-relations-v2)
with [joins](https://better-auth.com/docs/adapters/drizzle#joins) enabled. Better Auth reads the
session and its user in one SQL statement.

Keep [Better Auth's four core tables](../src/db/schema/auth.ts) separate from application tables.
Drizzle Kit manages [invitations](../src/db/schema/invitations.ts),
[account preferences](../src/db/schema/user-preferences.ts),
[personal activity](../src/db/schema/security-events.ts) and
[audit events](../src/db/schema/audit.ts) separately from the Better Auth CLI output.

The [Better Auth CLI](https://better-auth.com/docs/concepts/cli) discovers the named `auth` export
in [src/lib/auth.ts](../src/lib/auth.ts). The CLI needs runtime settings. Next.js loads the same
module at request time so production builds need no secrets.

Generate a separate preview with the locked CLI before editing the schema. Keep the generated
`authRelations` after `defineRelations(schema)` in the [database client](../src/db/client.ts) so the
[relation definitions](https://orm.drizzle.team/docs/relations#relations-parts) take precedence.
Changing only these definitions requires no SQL migration.

Preserve the foreign keys, user ID indexes and three changes to the CLI output.

- Set `optional: false` on the account and session relations to `user`. Both foreign keys are
  non-null and cascade on deletion, so each row has a user.
- Keep the unique constraint on `(providerId, accountId)`. It prevents two users from claiming the
  same provider identity while allowing different providers to assign the same account ID.
- Keep the application-owned `user.banRevision` counter. Each new ban or edit increments it in the
  same update. Never reset it on unban or expiry. A stale form must not change a replacement ban,
  even if it has the same reason and duration.

Use Drizzle Kit to [generate SQL migrations](https://orm.drizzle.team/docs/drizzle-kit-generate).
Review the SQL, keep migrations in version control and
[apply them](https://orm.drizzle.team/docs/drizzle-kit-migrate) through one migration process.

## Compatibility

Pin Drizzle ORM and Drizzle Kit together at
[1.0.0-rc.6](https://orm.drizzle.team/docs/latest-releases/drizzle-orm-v1rc6). This exception covers
Drizzle ORM and Drizzle Kit. Review changes to migrations, type conversions and driver behavior
before upgrading.

Keep the adapter's `transaction: true` setting for PostgreSQL. For OAuth callbacks carrying a
verified invitation ID, the [auth adapter](../src/lib/auth.ts) passes one Drizzle transaction to
Better Auth and the invitation hook. Better Auth 1.7.32 inserts email users without an account row
or a registration transaction. The adapter wraps that insert and invitation redemption in one
transaction. Better Auth's `consumeOne` returns model fields. The application needs a
[SQL expression in RETURNING](https://www.postgresql.org/docs/current/sql-delete.html) to check
expiry after the delete acquires its lock. After upgrades, run the
[invitation](../tests/auth/invitations.test.ts) and [email code](../tests/auth/email-otp.test.ts)
tests to verify expiry, rollback and single use.

Email code requests take a
[transaction-level advisory lock](https://www.postgresql.org/docs/19/explicit-locking.html#ADVISORY-LOCKS)
on the code purpose and normalized email address. This coordinates the first request even when there
is no verification row to lock. Better Auth's `runWithAdapter` keeps the cooldown check and code
creation on the same PostgreSQL connection. Email delivery runs after the transaction.
