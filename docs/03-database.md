# Database

See [PostgreSQL setup](06-configuration.md#prepare-postgresql) for roles and migrations.

## Choices

Use PostgreSQL as the only supported database. It can run locally and supports concurrent changes to
independent rows. Use a
[transaction](https://www.postgresql.org/docs/current/tutorial-transactions.html) when several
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

## Migration ownership

Use the [Better Auth Drizzle adapter](https://better-auth.com/docs/adapters/drizzle) to integrate
authentication with the application database. Generate the authentication schema from the enabled
features and review it alongside the application schema.

Keep [Better Auth's four core tables](../src/db/schema/auth.ts) separate from application tables.
Add application tables by feature in the same directory, for example `src/db/schema/invitations.ts`.

When regenerating with the locked auth CLI, omit the legacy `relations()` helpers and their import.
Keep the foreign keys, the user ID index and our unique constraint on `(providerId, accountId)`. The
constraint prevents two users from linking the same provider identity, even concurrently.

Use Drizzle Kit to [generate SQL migrations](https://orm.drizzle.team/docs/drizzle-kit-generate).
Review the SQL, keep migrations in version control and
[apply them](https://orm.drizzle.team/docs/drizzle-kit-migrate) through one migration process.

## Compatibility

Pin Drizzle ORM and Drizzle Kit together at
[1.0.0-rc.6](https://orm.drizzle.team/docs/latest-releases/drizzle-orm-v1rc6). This exception covers
Drizzle ORM and Drizzle Kit. Review changes to migrations, type conversions and driver behavior
before upgrading.

Enable the adapter's `transaction: true` setting for PostgreSQL. Verify the complete
[invitation transaction](04-authentication.md#invitation-codes) in integration tests. Enabling the
option alone does not establish that application writes share the adapter transaction.
