# Account and sign-in contract

**Planned only.** The foundation serves public pages. These rules define the target behavior and the
transaction tests to write before implementing account features. [Storage](03-database.md) owns
columns and constraints. [Security](07-security.md) owns operational limits and release checks.

## Methods

Support GitHub, Google and email one-time codes. Require exactly one verified primary contact
address per person. Any enabled method can be the first or only one. A verified social address
proves a contact for registration under the rules below. Email sign-in requires a separate opt-in.
No automatic merging on matching emails. Exclude passwords, SMS and passkeys from this release. Use
authenticator-app TOTP as the second step and give each user distinct backup and recovery codes.

Use Next.js Route Handlers, Web Fetch and Node crypto for the local protocol exercise. No copied
package sources or direct authentication package dependencies. Keep the same application policy and
callback contract for deployment. Require independent review against provider specifications and the
[Next.js authentication guidance](https://nextjs.org/docs/app/guides/authentication) before enabling
this implementation for real accounts. A failed review blocks deployment.

## Registration and invitations

The primary sign-in endpoint is a localized page with three buttons. The app serves the form in the
current URL language. Display configured choices only. Registration mode is a server deployment
setting. On a new GitHub or Google registration, require an inbox code unless the authoritative
Google conditions below are met. The first administrator and member use the same verification rules.

Default to invitation-only. Open admits new users. Closed rejects new registrations, including
outstanding invitations. Existing members can sign in in each mode. Recheck the current mode when
committing. Bind an invitation to one email, valid for seven days and redeemable exactly once by any
enabled method. The email link lands on a confirmation screen. A GET never spends the invitation.
Strip the secret from the URL after binding it to the browser. Revoke or reissue from
administration. Two tabs redeeming one invitation produce one account. A failed insert leaves the
invitation usable.

## Social sign-in

1. Start from a same-origin form. Record a ten-minute `oauth` verification in PostgreSQL with random
   one-use state, a browser binding, provider, intent, local destination and PKCE S256 data. Use
   separate registered callback URLs behind `/api/auth/callback/[provider]`. Reject unknown or
   disabled providers. Consume the matching state once before exchanging a code. Restart after a
   provider failure. Link and reauthentication also require the original live session.
2. For
   [GitHub](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps),
   use the authenticated numeric ID. For new accounts prove the selected verified primary contact
   through our inbox code. Request only identity and email access.
3. For [Google](https://developers.google.com/identity/openid-connect/openid-connect), validate the
   signed ID token using the provider keys, allowed algorithm, issuer, audience, authorized party
   when applicable, expiry and one-use nonce. Identify by sub. Accept verified Gmail or verified
   Workspace with an hd claim as contact proof. Require a fresh inbox code for all other addresses.
   See
   [Google's verification guidance](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token).
4. A known subject selects its existing user even if the provider changed email. An unknown subject
   may register only for an unclaimed confirmed address. For a collision, direct the person to sign
   in with their existing method and link from settings. Never overwrite an address on callback.
5. Complete registration or recheck the existing owner, ban and second factor. Issue a session only
   after the final required proof. Discard provider tokens and temporary secrets. Send users to a
   validated internal destination. Test with fake provider endpoints before live configuration.

## Email codes

Use six random digits, five minutes, three guesses and one active generation per browser,
destination and purpose. Resending retires the previous generation. Use a random request ID in the
initiating tab. Bind it to a secure browser cookie and compare a keyed code digest. Return the same
public response for unknown, ineligible and registered addresses. The email code for an unclaimed
address only registers a new person. Confirmation of a social address never enables email login on
its own.

### Email ownership

A proof authorizes one purpose for **the owner at issuance**, including an explicit unclaimed state.
Do not look up a new session target from the submitted address after consuming the proof.

- Lock before reading the owner and issuing or replacing a proof. Verify the same owner, address,
  purpose and generation during consumption. Check the final user again before creating a session.
  An unclaimed proof can authorize only the ID created by that registration transaction.
- A wrong guess atomically decrements the live proof. An address change invalidates outstanding
  requests for both addresses, including pending second factors and registrations. Carry the
  original email and identity through every intermediate step. A late retry cannot recreate a row.
- A routine email change needs fresh authentication, the original session, current inbox proof and
  then proof from the new inbox. Bind both to the person and both addresses. Allow 15 minutes for
  the whole flow and five per code. Revalidate ownership and uniqueness in the commit transaction.
  Preserve social IDs and the email login preference, revoke other sessions, notify both inboxes and
  record activity. Rollback preserves the original address and retryable proof.

## Sessions

Use 30 days as the absolute limit from the last full sign-in. Cap every rolling extension at that
instant. Same-browser renewal keeps the same database row. Revoke the current session on sign-out.
When no contact is verified or the user is blocked, refuse issuance and return the generic screen.

Keep opaque database sessions. Use a fresh random 32-byte secret in a host-only HttpOnly cookie,
Secure on HTTPS, SameSite=Lax, Path=/ and no Domain. Use a host-prefixed name in production. Persist
only the digest. Expire seven days after creation or renewal. Renew on eligible use after 24 hours
through a response that can set cookies. Require authentication less than 15 minutes old for
linking, unlinking, factor changes, recovery material, address changes, bans and deletion. Renewal
keeps the authentication time. Fresh proof rotates the session.

Each private form carries its rendering session's public row ID. Reject a mismatch even if both
sessions belong to the same person. Check expiry, revocation, current ban and ownership in each
server operation. List current and other sessions with localized timestamps and a coarse device
label. Support sign-out here, revoking one other session and revoking all others. Never send token
digests to the browser.

### Sign-out and account changes

Broadcast a change signal with no identity data. Recheck on focus, restoration from browser history
and reconnect. On a new identity discard private drafts and refresh the route. Renewal preserves
drafts. Test sign-out offline, expiry, a second tab switching users and back navigation. A failed
server revocation must leave a visible retry path.

## Linking and recovery

- Start linking in account settings after fresh proof. Show the method about to be connected. Verify
  ownership at the provider or current inbox and update under the user lock. Refuse identities
  linked elsewhere. Never remove the final primary method. Alert on changes.
- Enroll TOTP with a locally generated QR and manual secret. Use 30-second steps, six digits and a
  one-step clock allowance. Confirm before enabling. Once enrolled every primary method leads to a
  five-minute pending sign-in. Accept a fresh step once or one unused factor backup code. Complete
  proof consumption and session creation together. Revoke other sessions after changes.
- Issue separate primary recovery codes after initial verified registration. Lost primary access
  requires one primary recovery code, proof of a replacement inbox and the enrolled second factor if
  present. A lost authenticator requires a working primary plus a factor backup code. Restrict
  recovery to replacing the missing method, issue new codes, revoke sessions and alert the previous
  contact. If both independent proofs are lost, deny self-service. Support staff cannot grant
  access.
- Confirm deletion with fresh authentication including the enrolled factor and an explicit final
  confirmation. Delete owned data in one transaction and expire the cookie after commit. Retain only
  the independent records and time bounds in [the data model](03-database.md).
- Show personal security history newest first. Send security messages for changes to contact,
  methods, factors, recovery, revocation and deletion. Personal activity, admin audit and
  operational logs have separate purposes. Never send alerts for rolled-back writes.

## Administrators

Assign the first admin through an operator command using a verified user ID. Use the same audited
command to grant and revoke roles. Serialize role changes and keep at least one active admin.
Administrators can search by name or email, filter by status, paginate, inspect session timestamps,
invite, revoke invitations, revoke access, ban and unban members. Keep role changes, impersonation,
private tasks and provider edits outside the directory. No admin may moderate themselves or peers.

Grant list, detail, invitations, revocation and bans separately through a server policy constant.
Default name correction and ban editing off. Deny disabled operations on the server even for direct
submissions. Bans last 1, 7 or 30 days or until lifted. An active ban revokes sessions and blocks
new ones. Expiry restores eligibility only. Use revision checks for conflicting edits. Require a
moderation reason and transactional audit for each successful operation.

## Contact, delivery and enrollment

Registration mode is invitation-only by default. Before the admin screen exists the operator uses a
local CLI with a separate audited database role to issue the first invitation. Keep inviter nullable
for this bootstrap. Store the application email as trimmed lowercase ASCII, preserving plus suffixes
and dots. No provider-specific alias rewriting.

Use the registration normalization rules for linking and recovery. For existing GitHub or Google
subjects, a provider email change has no effect on the saved contact. At registration enable email
login only for an email-first account. Use one live verification generation per tab and destination.
Consume provider claims bound to a social registration when finalizing that user.

Every challenge has a deadline. Provider callbacks last ten minutes. Inbox and second-factor codes
last five. Pending enrollment, consent, recovery and deletion confirmations last ten. An address
change also observes the 15-minute outer deadline. The delivery channel never determines what a
successful verification can authorize. Apply [the limits](07-security.md#limits-and-expiry) before
queuing mail. Use a new proof for a resend. Keep a confirmed enrollment until its replacement has
been verified. Require a valid current factor or an unused factor backup code for replacement.

Issue a security event and a mail job in the same transaction for each sensitive change. Send
contact changes to both addresses. Deliver in the account language using the initiating page as the
fallback at registration. The worker rechecks pending proof expiry before delivery. A permanent
delivery failure records an operational counter. Never undo a committed user change on SMTP failure.

## Acceptance checks

Use PostgreSQL and synthetic browser identities. Run the same sign-in matrix for every enabled
method with each registration mode, with and without TOTP. Repeat a provider callback, race two
invitation redemptions, switch users between render and submit, rotate codes, revoke a pending
method, lose a device, delete an account with tasks and force an audit failure. Verify both the
user-visible result and the resulting rows. See
[the ownership regression](09-roadmap.md#ownership-regression).

## Delivery and release conditions

Queue inbox proofs, invitation messages and security alerts through the transactional outbox. Render
messages in the communication language captured for the recipient at enqueue time. Before sending a
proof, recheck expiry, the intended destination and the live verification generation. Do not reuse
this email path as a public contact form.

Use local test identities throughout the implementation. A separate reviewer must sign off before
using provider flows for real accounts. If review blocks a release, keep private deployments
disabled and record the failed criterion. Registration defaults, permissions and session behavior
are fixed here. There is no fallback login method hidden in the app. Recovery links and form
confirmations require an intentional submission.
