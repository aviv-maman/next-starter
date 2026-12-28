# Reusable Next.js starter

Build a reusable foundation for self-hosted developer tools and general-purpose web applications.
Keep product-specific features and business rules in the applications built from this starter.

## Scope

Use one full-stack Next.js application. Keep it understandable, secure, testable and affordable to
run. Consider performance, data ownership, accessibility and ease of maintenance alongside reuse.

See [local setup](../README.md#run-locally) for the current build. The topics below cover the full
version 1 plan. Follow the [implementation order](05-delivery.md#implementation-order).

## Decisions

| Document                                   | What it covers                                                     |
| ------------------------------------------ | ------------------------------------------------------------------ |
| [Architecture](01-architecture.md)         | Application boundaries, hosting and organization                   |
| [Technology stack](02-technology-stack.md) | Runtime, tools and coding conventions                              |
| [Database](03-database.md)                 | PostgreSQL, Drizzle and migrations                                 |
| [Authentication](04-authentication.md)     | Passwordless sign-in and delivery order                            |
| [Delivery](05-delivery.md)                 | Development commands, verification and implementation order        |
| [Configuration](06-configuration.md)       | Environment variables and switching database targets               |
| [Security](07-security.md)                 | Trust boundaries, permissions and secrets                          |
| [Development](08-development.md)           | First setup, database provisioning, migrations and troubleshooting |

See [project skills](skills.md) for optional agent setup and review guidance.

## How to use this plan

Record each approval in its topic document. Keep later features at scope level until their own
planning begins. Group related changes for review.

Check official guidance before selecting exact versions. Prefer free, open-source, self-hosted
options. Get approval before adding a paid dependency, enabling billing or installing software.

Version 1 starts with GitHub OAuth and
[configurable registration](04-authentication.md#registration). The first working flow is GitHub
sign-in, access to a protected page and sign-out.
