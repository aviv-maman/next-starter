# Run and deploy

## Current foundation

In a clean development environment run `npm ci`, `npm run check`, `npm run build` and `npm start`.
Smoke-test the loopback root and a missing URL. No Caddyfile, database or worker is needed here.
This branch stays local for learning. Review release requirements with [delivery](05-delivery.md).

## Target hosting

Verify the [Caddy configuration](../deployment/Caddyfile) in milestone 7. Terminate HTTPS there and
pass only trusted forwarding information to a loopback Node listener on port 3000. Keep each
response and its matching assets on the same build. Verify streaming, forwarded protocol handling,
fresh nonces and localized 404s. Do not log addresses, full paths or headers. Retain the previous
release as a full rollback artifact. Activate mail and migration operations in the private
milestones below.

## Release rehearsal

For the planned application use a private database network, verified transport, a restricted runtime
role, one migration job and a separately supervised worker from the same release. Keep provider
secrets and outbound email settings in the runtime secret store. All replicas share the same
application build. Deploy compatible schema additions before code that uses them.

- Restore an encrypted backup into isolation. Target daily backups, continuous WAL archiving, at
  most 15 minutes of lost writes and a four-hour restore window. Retain backups 30 days. Replay
  deletions before restored data is made available. Invalidate old sessions and pending proofs after
  restore. Keep outbound integration traffic disabled in rehearsal.
- Apply the migration to an empty database and a restored previous schema. Capture duration, lock
  waits and row counts. Switch traffic only after readiness and a synthetic task lifecycle succeed.
  Delay destructive changes until old code has drained.
- Run expiry cleanup hourly and retention daily. Verify a queued retry after worker restart. Track
  queue age, failures, delivery receipts, restore duration and unexpected HTTP errors. Simulate a
  database outage, alert failure and rollback. Do not declare success from a healthy process alone.
- If rollback is needed, stop the new worker, return traffic to the prior compatible build and
  reconcile in-flight writes. Use a forward repair migration for data corrections. Exercise these
  steps on synthetic data before admitting real users.
