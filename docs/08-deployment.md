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
2. Run `bun install --frozen-lockfile` and `bun run build` in the project directory.
3. [Prepare PostgreSQL](06-configuration.md#prepare-postgresql) and set the
   [runtime variables](06-configuration.md#environment-files) in the app service. Use
   `BETTER_AUTH_URL=https://app.example.com` and register
   `https://app.example.com/api/auth/callback/github` with the GitHub OAuth app.
4. Run `bun run start` as a non-root service with `PORT=3000`. The app listens on `127.0.0.1`.
5. With the [official Caddy service](https://caddyserver.com/docs/running#using-the-service)
   running, save the edited example as `/etc/caddy/Caddyfile`. Validate it before reloading.

```sh
sudo -u caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile &&
  sudo systemctl reload caddy
```

The example limits request bodies to 1 MiB and sets timeouts for small forms. It leaves access
logging off and removes request URLs and headers from structured runtime logs. Apply the same
[privacy rules](07-security.md#secrets-and-access) to monitoring.

## Raspberry Pi

Use [64-bit Raspberry Pi OS](https://www.raspberrypi.com/software/operating-systems/) and install
the project dependencies on the Pi. For a public site, follow the steps above.

For home use only, point a local name such as `app.home.arpa` at the Pi. Use that name in Caddy,
`BETTER_AUTH_URL` and the GitHub callback. GitHub sign-in still needs internet access. Each device
needs to trust
[Caddy's local root certificate](https://caddyserver.com/docs/automatic-https#local-https). Browsers
ignore HSTS on IP addresses.

## Verify the deployment

```sh
curl -sSI http://app.example.com/
curl -sSI https://app.example.com/
curl -sSI https://app.example.com/missing
```

Expect an HTTP redirect to HTTPS without HSTS. Both HTTPS responses (200 and 404) should include
exactly one `Strict-Transport-Security: max-age=63072000` from [Next.js](../next.config.ts) and
`Cache-Control` with `private` and `no-store`. Test GitHub sign-in, saving a display name and
sign-out.

In a disposable staging setup, stop the app and request a page through Caddy with synthetic values
in the query string and `Invitation-Code` header. Confirm Caddy records the 502 error without the
request URL, headers or test values. Restart the app and verify that it responds.
