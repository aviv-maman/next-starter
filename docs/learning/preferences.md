# Where should a preference live?

Start with three questions. Should a shared link reproduce this choice? Should the first HTML
response reflect it? Should it follow the person to another browser? The answers can differ even for
two settings called “language”.

The [architecture guide](../01-architecture.md#language-and-navigation) describes how English and
Hebrew URLs work today. The [roadmap](../09-roadmap.md#english-and-hebrew) schedules the browser and
account preferences below. Implement each choice with its feature.

## What survives a reload?

| Where                       | Lifetime and scope                                                     | Can the server read it on a direct visit?     |
| --------------------------- | ---------------------------------------------------------------------- | --------------------------------------------- |
| React state                 | While React preserves the component                                    | Only an initial value supplied from elsewhere |
| URL path or query           | Reloads, history, bookmarks and shared links                           | Yes. A fragment stays in the browser          |
| [`sessionStorage`][session] | Usually until the tab closes, scoped to the origin and tab             | No                                            |
| [`localStorage`][local]     | Across visits to the same origin in one browser profile, until cleared | No                                            |
| [Persistent cookie][cookie] | Until expiry or removal in one browser profile                         | Yes, on matching requests                     |
| PostgreSQL                  | Across signed-in devices, until reset or deletion                      | Yes, after verifying ownership                |

A phone can have two browsers with different preferences. Two people sharing a browser profile can
inherit each other's browser settings. Treat browser choices as hints. Validate stored values,
handle blocked storage and offer a reset. Never use a preference to establish identity or access.

## Which setting goes where?

| Setting                     | Planned home                                               | Example                                      |
| --------------------------- | ---------------------------------------------------------- | -------------------------------------------- |
| Current language            | URL                                                        | A shared `/he/account` opens in Hebrew       |
| Remembered site language    | Persistent next-intl cookie                                | Returning to `/` on this browser             |
| Communication language      | Account in PostgreSQL                                      | A notification sent while signed out         |
| Theme                       | Cookie and system setting                                  | Light, Dark or System on this browser        |
| Accessibility               | Existing cookie and browser signals                        | Larger text on a small screen before sign-in |
| Currency                    | Account default or a guest cookie                          | Suggest the currency for a new estimate      |
| Time zone                   | Account, initially suggested by the browser                | An upcoming reminder                         |
| Date format                 | Locale with an account override                            | A preferred short date                       |
| First day of the week       | Locale with an account override                            | A calendar starting on Sunday or Monday      |
| Measurement units           | Account or guest cookie                                    | Show a distance in kilometres or miles       |
| Notification choices        | Account                                                    | Whether to send a task reminder              |
| Sidebar                     | Browser storage                                            | Keep a sidebar collapsed on a narrow laptop  |
| Table columns               | Browser storage, or account for cross-device views         | Hide the due date column                     |
| Search, filters and sorting | URL query                                                  | Reopen the same filtered list                |
| Pagination                  | URL query                                                  | Return to page two with Back                 |
| Drafts                      | React state, tab storage or an owner-scoped database draft | Resume a task description                    |
| Open dialogs                | React state                                                | Cancel a confirmation when leaving the page  |
| Active tab                  | URL for a destination, React state for a temporary view    | Bookmark the activity tab                    |

Use a cookie for a sidebar or table layout if the server needs the choice to avoid a visible jump.
Otherwise start with local storage for non-sensitive layout details. Keep private searches out of
shared links and histories. Decide whether a draft should survive sign-out before persisting it.
Check [draft recovery](tasks.md#4-save-private-drafts) with two accounts in one browser.

## Which language wins?

1. An explicit URL wins. Serve `/en/account` in English even with a Hebrew cookie.
2. On an unprefixed visit, [next-intl][routing] tries a supported cookie, then the browser's
   [`Accept-Language`][accept] preferences, then English. Set the [locale cookie][locale] lifetime
   with `localeCookie: { maxAge: 31_536_000 }` for one year.
3. Test a direct link as well as the switcher. With next-intl 4.17.5, visiting a different language
   can update the browser cookie. It need not create one when the browser already prefers that
   language. A cookie represents a recent browser preference. A shared link must never change the
   account's communication language.

For [email codes](../04-authentication.md#email-codes), the form sends the page language in
`X-Auth-Locale`. The server checks whether it supports that language. Any caller can set the header,
so it cannot establish which page sent the request. A missing or unsupported value selects English
even if the browser prefers Hebrew. [OAuth](../04-authentication.md#sign-in) carries the localized
success and error URLs in its own state.

For a background notification, read the recipient's saved communication language and fall back to
English. Someone can read the site in Hebrew on a phone, English on a laptop and receive security
alerts in Hebrew on both. Switching a page in one tab should leave another tab's explicit URL alone.

## Why a theme cookie?

Imagine the system is light and the visitor selected Dark yesterday. With a small cookie, the
[server layout][cookies] can render Dark in the first HTML response. With only local storage, the
server cannot see the override. Applying it after React starts can flash the light theme. A script
running before paint can also read local storage, but it must respect the
[script nonce policy](../07-security.md#script-restrictions) and handle unavailable storage. Cookies
add bytes to matching requests. Keep them small.

Persist the choice `light`, `dark` or `system`. For System, let [CSS][scheme] or the theme library
follow the device, including changes while the page is open. Check a hard reload with scripts
delayed, an explicit override opposite to the device setting and a reset to System. Resetting
[accessibility preferences](../01-architecture.md#accessibility-preferences) must leave theme and
language intact. Keep the existing browser-level accessibility controls available before sign-in.

## When do we add a table?

The language for [security notifications](../04-authentication.md#security-notifications) needs to
follow the account even when the owner is signed out. The application owns the
[`user_preferences` table](../03-database.md#account-preferences) with two fields.

- `user_id` is both the primary key and a foreign key to the user with `ON DELETE CASCADE`. This
  allows one row per user. The [primary key][constraints] already indexes this lookup.
- `communication_locale` holds a supported language or no override. A missing row also means use the
  default. Existing accounts need no bulk insert.

Create the row on the first explicit save. Derive the owner from the verified session and reject a
stale form after an account switch. Update only the field being edited. Test invalid values, reset,
two devices, unrelated simultaneous edits and account deletion. Grant only the database operations
needed by the feature. Read the row where needed, keeping locale negotiation independent of a
database lookup.

Add typed columns as account settings ship. For a signed-in default, prefer the explicit account
choice over guest storage. Ask before importing browser choices into an account. Keep account values
out of shared browser storage and clear account-specific UI state on sign-out. A changed default
should leave existing tasks untouched.

## How should the account page load preferences?

The [email language section](../../src/app/[locale]/account/email-language.tsx) reads the preference
after session verification and passes the saved choice to the form as a prop. Storage, loading and
sharing are separate choices.

### Where does the value live?

An [additional Better Auth user field][fields] can travel with an existing user lookup. A separate
table keeps application settings independent of the authentication schema and can serve both
authentication variants. Either design lets a notification read the recipient's preference without a
browser session.

### Which requests need it?

Disposable production builds based on `9f279ac` counted Drizzle queries per request with PostgreSQL
19, Better Auth 1.7.32, GitHub enabled and a fresh synthetic session. The page columns cover the
document GET only. The last column covers a separate Chromium session check triggered by a
`visibilitychange` event. These counts describe this setup and say nothing about query latency.

| Design                                           | Account | Signed-in home | Browser session check |
| ------------------------------------------------ | ------: | -------------: | --------------------: |
| Existing behavior                                |       4 |              1 |                     1 |
| Additional user field                            |       4 |              1 |                     1 |
| Separate table read by [`customSession`][custom] |       5 |              2 |                     2 |
| Separate table read by the account page          |       5 |              1 |                     1 |

The user field kept the account page at four queries. Both separate-table prototypes added a fifth.
The user field also appeared in identity-only database reads. `customSession` fetched the preference
even when the [browser response][browser-session] discarded it. All three prototypes returned
English when unset and Hebrew after a database update. The browser session response still contained
only the user ID, session timestamps and refresh flag. Keep the [response checks][session-tests] in
place.

Prefer one lookup after [session verification][server-session] on the account page. With read access
to the preferences table revoked, the prototype showed an unavailable setting while the account,
home and session requests still succeeded. A missing row means the default language. A failed read
should leave the editor unavailable so it cannot present a false saved value.

Joining the preference to the active session list would tie it to a read that stale sessions skip.
Use [React `cache()`][cache] if several Server Components need the same read during a render.
Consider a combined server helper only if several pages need identity and preferences together.

### How do components share the result?

After session verification, a Server Component for the email language section can serve both the
summary and the editor with one read. In this example, `getUserPreferences` returns
`{ communicationLocale: null }` for a missing row or a reset preference. It handles a failed
database read by returning `undefined`. Only this section shows the localized unavailable message.

```tsx
const preferences = await getUserPreferences(session.user.id);
if (preferences === undefined) return <p>{unavailableMessage}</p>;

const { communicationLocale } = preferences;
return (
  <>
    <EmailLanguageSummary locale={communicationLocale ?? DEFAULT_LOCALE} />
    <EmailLanguageForm initialLocale={communicationLocale} />
  </>
);
```

Pass only the [serializable fields the client needs][components]. A nested Server Component can also
call the same cached reader directly. Server Components cannot consume client Context.

If a preview should change while the visitor edits, lift the draft into a common Client Component.
Pass props to nearby children. For distant interactive consumers, compare a scoped
`UserPreferencesProvider` and `useUserPreferences()` with the prop-based version. Context can share
React state or select an [external store][store]. It does not save anything by itself.

### What happens after Save?

Start with a [Server Action][actions] and show success only after the write commits. Revalidate the
account page. Test a delayed or rejected save and preserve the attempted choice for a retry. A
second device should see the saved choice on its next account read. A database write alone does not
refresh open tabs. Test an account switch before submission. Revisit an
[optimistic preview][optimistic] if a later feature needs one.

Before choosing a conflict policy, try saving English on one device and Hebrew on another for the
same account. Try letting the last committed write win. Test both commit orders. After both writes
commit, reload both editors and trigger a new security notification. Check that both editors show
the last committed choice and that the subject and body use that language, even if the save
responses arrived in the opposite order.

For a [security notification](../04-authentication.md#security-notifications), pass the verified
owner ID alongside the existing recipient address. Read the language in the scheduled delivery
callback so a disabled mail transport adds no query. Test a Hebrew preference with an English page
and no language cookie. If the lookup fails, report a sanitized diagnostic and try sending in
English.

Revisit sharing when
[task estimates and rates](tasks.md#when-would-exchange-rates-need-a-subscription) give several
components a reason to update together.

### What would be generic?

A typed `UserPreferences` model can serve several account features. A generic settings system goes
further by defining a registry that chooses storage, validation and synchronization for any setting.
Build shared machinery only when concrete features repeat the same rules.

[session]: https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage
[local]: https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage
[cookie]: https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies
[routing]: https://next-intl.dev/docs/routing/middleware#locale-detection
[locale]: https://next-intl.dev/docs/routing/configuration#localecookie
[accept]: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Accept-Language
[cookies]: https://nextjs.org/docs/app/api-reference/functions/cookies
[scheme]:
  https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-color-scheme
[constraints]: https://www.postgresql.org/docs/19/ddl-constraints.html
[fields]: https://better-auth.com/docs/concepts/database#extending-core-schema
[custom]: https://better-auth.com/docs/concepts/session-management#customizing-session-response
[cache]: https://react.dev/reference/react/cache
[server-session]: ../../src/features/auth/session.ts
[browser-session]: ../../src/lib/auth.ts
[session-tests]: ../../tests/auth/auth.test.ts
[components]: https://nextjs.org/docs/app/getting-started/server-and-client-components
[store]: react-state-and-sessions.md#why-use-context-with-an-external-store
[actions]: https://nextjs.org/docs/app/getting-started/updating-data
[optimistic]: https://react.dev/reference/react/useOptimistic
