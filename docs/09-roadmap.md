# Roadmap

## Email sign-in

- **Email delivery** — Set up email delivery for sign-in codes, account recovery and security
  notifications.
- **Email OTP sign-in** — Let users sign in with a one-time code sent to their email address.

## Account security

- **Recent authentication** — Extend the existing session freshness checks to sensitive account
  changes. Ask users to confirm their identity again when needed.
- **Account recovery** — Provide single-use recovery codes for users who lose access to a sign-in
  method or second factor.
- **Personal security activity** — Let users review their own recent sign-ins and security events
  separately from the administrator audit log.
- **Security notifications** — Email users about important changes to their account.
- **Email address changes** — Require recent authentication, verify the new address and notify the
  previous address.
- **Account deletion** — Require recent authentication and explicit confirmation. Explain which data
  will be deleted or retained.
- **Passwordless 2FA compatibility** — Use the `two-factor-authentication-best-practices` skill when
  planning and implementing two-factor authentication (2FA). First verify how the installed Better
  Auth version handles a second factor for GitHub, Google and email OTP sign-in.
- **Two-factor authentication** — Verify that every supported sign-in method enforces the second
  factor for users who enable it. Test recovery.

## Later

- **Manual PostgreSQL backup and restore guide** — Document how to back up PostgreSQL 19, restore
  into a separate database and verify the restored data. Cover both native PostgreSQL and Docker
  Compose. Keep backups manual.
- **Passkeys**
- **Production maintenance** — When deploying, schedule the
  [cleanup jobs](03-database.md#daily-cleanup) once per database and verify that each runs daily.
  Remove expired sessions, expired invitations and audit events older than the configured retention
  period.
