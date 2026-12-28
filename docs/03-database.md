# Database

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
pool. Set its size from the database connection budget and expected application instances. The
example pool size in the documentation is not a project setting.

## Migration ownership

Use the [Better Auth Drizzle adapter](https://better-auth.com/docs/adapters/drizzle) to integrate
authentication with the application database. Generate the authentication schema from the enabled
features and review it alongside the application schema.

Use Drizzle Kit to [generate SQL migrations](https://orm.drizzle.team/docs/drizzle-kit-generate).
Review the SQL, keep migrations in version control and
[apply them](https://orm.drizzle.team/docs/drizzle-kit-migrate) through one migration process.

## Compatibility

Use the matching
[Drizzle release candidates](https://orm.drizzle.team/docs/latest-releases/drizzle-orm-v1rc6) in the
[dependency baseline](02-technology-stack.md#version-1-dependency-baseline). Pin both versions
exactly. This exception covers Drizzle ORM and Drizzle Kit. Review changes to migrations, type
conversions and driver behavior before upgrading.

Enable the adapter's `transaction: true` setting for PostgreSQL. Verify the complete
[invitation transaction](04-authentication.md#invitation-codes) in integration tests. Enabling the
option alone does not establish that application writes share the adapter transaction.
