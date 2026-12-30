# Roadmap

## Account security

- **Email address changes** — Require recent authentication, verify the new address and notify the
  previous address.
- **Account recovery** — Require a single-use recovery code and proof of a replacement sign-in
  method before restoring access. Notify the account owner after successful recovery. Keep linked
  Google and GitHub identities intact. OAuth-only deployments rely on recovery through the provider
  or another connected identity.
- **Account deletion** — Require recent authentication and explicit confirmation. Explain which data
  will be deleted or retained.
- **Passwordless 2FA compatibility** — Use the `two-factor-authentication-best-practices` skill when
  planning and implementing two-factor authentication (2FA). First verify how the installed Better
  Auth version handles a second factor for GitHub, Google and email OTP sign-in.
- **Two-factor authentication** — Verify that every supported sign-in method enforces the second
  factor for users who enable it. Notify the owner when 2FA is enabled or disabled and when recovery
  codes are replaced. Test single-use recovery codes for a lost second factor.

## Later

- **Manual PostgreSQL backup and restore guide** — Document how to back up PostgreSQL 19, restore
  into a separate database and verify the restored data. Cover both native PostgreSQL and Docker
  Compose. Keep backups manual.
- **Passkeys**
- **Durable email delivery** — Consider a PostgreSQL outbox and a worker if pending notifications
  need to survive server restarts.
- **Production maintenance** — When deploying, schedule the
  [cleanup jobs](03-database.md#daily-cleanup) once per database and verify that each runs daily.
  Remove expired sessions and invitations. Delete personal activity and audit events older than the
  configured retention period.
