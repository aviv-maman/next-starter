# Self-hosting with Caddy

**On Vercel, skip Caddy.** [Vercel handles HTTPS](https://vercel.com/docs/cdn-security/encryption)
and redirects HTTP automatically. The starter matches its two-year HSTS policy for custom domains.

Use the [example Caddyfile](../deployment/Caddyfile) on a dedicated Linux server with browsers
connecting directly to Caddy and one Next.js process on the same machine. If you add a CDN or
another proxy, review the
[proxy defaults](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy#defaults) to make
sure rate limits still use the visitor's IP address.

## Set up the server

Review the [two-year HSTS policy](07-security.md#http-strict-transport-security) before going live.

1. Replace `app.example.com` throughout with your hostname. Keep port 3000 private. For a public
   site, point DNS at the server and open TCP ports 80 and 443 for
   [automatic HTTPS](https://caddyserver.com/docs/automatic-https). For a
   [home network](#raspberry-pi), use local DNS and keep public access closed.
2. Run `npm ci` and `npm run build` in the project directory.
3. [Prepare PostgreSQL](06-configuration.md#prepare-postgresql) and set the
   [runtime variables](06-configuration.md#environment-files) in the app service. Use
   `BETTER_AUTH_URL=https://app.example.com`. Register the
   [callback](06-configuration.md#environment-files) for each enabled OAuth provider on this origin.
   GitHub uses `https://app.example.com/api/auth/callback/github` and Google uses
   `https://app.example.com/api/auth/callback/google`. For
   [email sign-in](04-authentication.md#email-codes), verify delivery to an inbox you control before
   relying on it for access.
4. Run `npm run start` as a non-root service with `PORT=3000`. The app listens on `127.0.0.1`.
5. With the [official Caddy service](https://caddyserver.com/docs/running#using-the-service)
   running, save the edited example as `/etc/caddy/Caddyfile`. Validate it before reloading.

```sh
sudo -u caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile &&
  sudo systemctl reload caddy
```

The example limits request bodies to 1 MiB and sets timeouts for small forms. It leaves access
logging off and removes request URLs and headers from structured runtime logs. Apply the same
[privacy rules](07-security.md#secrets-and-access) to monitoring.

## Schedule database cleanup

The [example user crontab](../deployment/cleanup.crontab) runs the three
[cleanup jobs](03-database.md#daily-cleanup) daily at 04:10, 04:15 and 04:20 in the cron daemon's
time zone. Use one scheduler per database. Each job runs independently of Next.js and the other
jobs.

1. Use a dedicated non-root scheduler account. Give it read access to the SQL files. Keep its
   connection files outside the project and private to that account. Configure the
   [runtime grants](06-configuration.md#runtime-grants) and the separate
   [event cleanup login](06-configuration.md#audit-access).
2. Set up two [connection services](https://www.postgresql.org/docs/19/libpq-pgservice.html) in the
   scheduler account's `~/.pg_service.conf`. For a local database, use the example below. Adapt both
   entries to the same database and port. For a remote database, use
   [verified TLS](07-security.md#database-access). Supply passwords through
   [`~/.pgpass`](https://www.postgresql.org/docs/19/libpq-pgpass.html) with mode `0600`.

   ```ini
   [starter_app]
   host=127.0.0.1
   port=5432
   dbname=starter
   user=starter_app

   [starter_retention]
   host=127.0.0.1
   port=5432
   dbname=starter
   user=starter_retention
   ```

3. Check the paths to `psql` and the scripts. Choose a positive `retention_days` value for both
   personal activity and audit events. The example uses 90 days. As the scheduler account, verify
   the database, role, host and port for both connections before running any deletes.

   ```sh
   psql -Xw -d service=starter_app -c '\conninfo'
   psql -Xw -d service=starter_retention -c '\conninfo'
   ```

4. In a disposable staging database, use synthetic rows on both sides of each cutoff. Run each
   command without the five time fields. Check that expired sessions and invitations disappear,
   valid ones remain and both event tables lose only rows older than the cutoff. Run the commands
   again before any more rows expire and expect `DELETE 0` for each table.
5. Use `crontab -e` to append the three adjusted lines to the scheduler account's
   [user crontab](https://manpages.debian.org/trixie/cron/crontab.5.en.html). Check `crontab -l`.

Verify the first scheduled run of each job. Set a separate daily success check for each script. If
you use cron mail, confirm that the subject includes the SQL filename and use it to identify the
job. Expect two `DELETE` counts from `cleanup-audit.sql` and one from each other script. `DELETE 0`
counts as success. Alert on a nonzero exit or any count missing by the daily deadline. After
correcting a failure, rerun the affected command.

## Raspberry Pi

Use [64-bit Raspberry Pi OS](https://www.raspberrypi.com/software/operating-systems/) and install
the project dependencies on the Pi. For a public site, follow the steps above.

For home use, resolve the app hostname to the Pi's private IP address through local DNS. Keep public
access closed. GitHub and Google require internet access. Email sign-in requires access to your SMTP
server.

- With GitHub alone, you can use `app.home.arpa`. Set `BETTER_AUTH_URL=https://app.home.arpa` and
  register `https://app.home.arpa/api/auth/callback/github` with GitHub.
- If Google is enabled, use a hostname under a domain you own that meets
  [Google's redirect URI rules](https://developers.google.com/identity/protocols/oauth2/web-server#uri-validation).
  Set `BETTER_AUTH_URL` to that HTTPS origin and register the exact Google callback, for example
  `https://app.example.com/api/auth/callback/google`. If GitHub is also enabled, register its
  callback on the same origin.

Use the chosen hostname in the Caddyfile. For locally issued certificates, add
[`tls internal`](https://caddyserver.com/docs/caddyfile/directives/tls) inside the site block and
trust [Caddy's local root certificate](https://caddyserver.com/docs/automatic-https#local-https) on
each device.

## Verify the deployment

```sh
curl -sSI http://app.example.com/
curl -sSI https://app.example.com/
curl -sSI https://app.example.com/en
curl -sSI https://app.example.com/en/missing
```

Expect HTTP to redirect to HTTPS without HSTS. On HTTPS, `/` should return a 307 redirect to `/en`.
Expect 200 from `/en` and 404 from `/en/missing`. All three HTTPS responses should include exactly
one `Strict-Transport-Security: max-age=63072000` from [Next.js](../next.config.ts). The 200 and 404
responses should include `Cache-Control` with `private` and `no-store`.

Sign in, save a display name and connect any other enabled methods in **My account**. Sign out and
sign back in with each method. Confirm that every method reaches the same user ID and shows the
saved name.

In a disposable staging setup, stop the app and request a page through Caddy with synthetic values
in the query string and `Invitation-Code` header. Confirm Caddy records the 502 error without the
request URL, headers or test values. Restart the app and verify that it responds.
