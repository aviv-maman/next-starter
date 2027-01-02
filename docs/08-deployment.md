# Run and deploy

## Current foundation

1. Use a clean checkout on the pinned Node release. Run `npm ci`, `npm run check`, `npm run build`
   and `npm start`. Confirm a localized home returns 200 and a missing localized route returns 404.
   Test the actual build separately from the two disposable Playwright builds.
2. Run as a non-root user behind the [Caddy example](../deployment/Caddyfile). Replace the sample
   host, keep the Node listener on 127.0.0.1:3000 and allow public access only at the proxy.
   Restrict request bodies and timeouts. Preserve streaming and host information. Redact log fields.
3. Confirm forwarded HTTPS handling, script nonce propagation and absence of cached personal
   preferences. Check English, Hebrew and a missing file. Ensure a restarted instance serves
   matching static assets and HTML. Use a Node server for request-time rendering.
4. Keep the previous complete application artifact. Route traffic back to it on failed smoke checks.
   Deploying this foundation over an existing production account service would remove sign-in and
   callback paths. Give this starter its own origin and release history.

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
