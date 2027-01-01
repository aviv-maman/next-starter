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

For an immediate sign-in code, carry the validated language of the initiating page through the
request. For a background notification, read the recipient's saved communication language and fall
back to English. Keep the two choices independent. Someone can read the site in Hebrew on a phone,
English on a laptop and receive email in Hebrew on both. Switching a page in one tab should leave
another tab's explicit URL alone.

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

During the third [Hebrew PR](../09-roadmap.md#english-and-hebrew), add an explicit email language
setting for [security notifications](../04-authentication.md#security-notifications). The proposed
design is an application-owned `user_preferences` table under the
[Drizzle migration workflow](../03-database.md#migration-ownership). Start with two fields.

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

Plan this after the language switcher merges, before the third Hebrew PR. The working proposal is a
typed `UserPreferences` record, an authenticated server read and a small prop for the form. Compare
the following decisions separately. A single database table does not require a single way to load or
share its contents.

### Where does the value live?

Compare the proposed table with [Better Auth user fields][fields]. A field on the user can travel
with an existing user lookup. A separate table can evolve independently of authentication and serve
a notification worker with no browser session. Test both with a missing preference. An account
setting should survive sign-out and session replacement across devices.

### Which requests need it?

- **Include it in the session response.** Better Auth's [`customSession`][custom] can attach
  selected preferences when reading a session without copying them into each session row. The
  callback runs on each session fetch. Measure the extra work if it reads another table.
- **Load it on demand.** Compare a join on the account page with a separate
  `getUserPreferences(session.user.id)` read after authentication. If several Server Components
  request the same data during one render, use one module-level [React `cache()`][cache] wrapper
  with the same user ID. A single read needs no wrapper. A later request reads again.
- **Combine on the server.** If many pages need both, consider a server-only `getCurrentUser()` that
  returns the user and preferences together. The [server session helper][server-session] and
  [browser status response][browser-session] already serve different purposes.

Count queries on the account page, a page that needs only identity and a browser focus check.
Inspect which fields reach the browser. Preserve the [session response checks][session-tests] unless
a real client requirement justifies changing that contract. A failed preference read should leave
authentication working.

### How do components share the result?

A Server Component can pass the value to a server-rendered summary and an interactive editor. For
example, after verifying the session, the page could render both with one read.

```tsx
const { communicationLocale } = await getUserPreferences(session.user.id);

return (
  <>
    <EmailLanguageSummary locale={communicationLocale} />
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

Compare a [Server Action][actions] with pending feedback and a confirmed result against an
[optimistic preview][optimistic]. Delay and reject a save. Preserve the draft, distinguish it from
the saved value and verify which language the next notification uses. Check a second tab, another
device and an account switch. Decide when each screen must refresh. A database write alone does not
notify open tabs. Check whether any session response containing preferences becomes stale and how it
would be refreshed.

Record the chosen design, query counts, refresh behavior and rejected alternatives before coding.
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
