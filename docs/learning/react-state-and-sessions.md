# React state, shared sessions and visitor preferences

Imagine a header and an account panel that both display the signed-in user. If you sign out, both
should update. If you then open a bookmark to `/en/account`, the server should send you home.

These are two separate jobs. **React keeps the screen up to date. The server decides what each
request may read or change.** You can change how the header gets its data without changing how the
server protects the account.

You can compare [two independent previews](#why-use-context-with-an-external-store), follow the
[session](#why-better-auth-works-without-an-authprovider) from the browser to a
[protected route](#how-does-a-protected-route-work), or jump to
[browser preferences](#which-accessibility-settings-can-the-browser-report),
[reduced motion](#how-do-the-menu-and-system-motion-settings-combine),
[Light, Dark and System](#how-do-light-dark-and-system-work-with-astryx) or
[language](#does-saving-a-language-on-the-server-change-the-choice-of-hook).

## How can two components share state?

Start with a small experiment. Imagine both components call this hook.

```ts
import { useState } from "react";

function useTextSize() {
  return useState("100");
}
```

Change the size in the header. The panel still reads `"100"`. Each component has its own state. The
[custom hook](https://react.dev/learn/reusing-logic-with-custom-hooks) lets them reuse the code. To
share the value, both components need to read from the **same owner**.

| Where the value lives | How both components find it                                                                              |
| --------------------- | -------------------------------------------------------------------------------------------------------- |
| A common parent       | The parent calls `useState` once and passes the value and actions as props.                              |
| A React provider      | The provider holds the state and supplies it through context. Each component reads the nearest provider. |
| An external store     | Both components subscribe to the same JavaScript object. The store tells React when its value changes.   |

A [context provider](https://react.dev/learn/passing-data-deeply-with-context) makes a value
available to components below it. You need the wrapper when those components use context to find the
value. That value can even be a store. For example, the
[React Redux provider](https://react-redux.js.org/api/provider) supplies a
[Redux store](https://redux.js.org/api/store) to the component tree. A hook can also get a store
directly from an imported module. That is how the starter reaches Better Auth.

### When should I call React's use API?

Call [`use(resource)`](https://react.dev/reference/react/use) during render in a component or custom
Hook. Start by identifying what the component needs to read.

| What does the component need?                  | Start with                                                                                 |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------ |
| The nearest provider's current value           | `use(SomeContext)` in a Client Component or its Hook                                       |
| Data only a Server Component needs             | `await` in that Server Component                                                           |
| Data already loading for an interactive child  | Pass a stable Promise and read it with `use(promise)` under Suspense                       |
| A browser API with no meaningful server result | [`use(browser())` with a server fallback](forms.md#when-does-a-component-need-the-browser) |
| A value that changes outside React             | [Subscribe to it](#why-use-context-with-an-external-store)                                 |

**Trace the accessibility menu.** The
[provider](../../src/features/accessibility/accessibility-provider.tsx) owns the visitor's choices,
combines them with device settings and supplies a value through
`<AccessibilityContext value={...}>`. The
[custom Hook](../../src/features/accessibility/accessibility-context.ts) reads it during the
[menu's render](../../src/features/accessibility/accessibility-menu.tsx).

```ts
const context = use(AccessibilityContext);
```

When the visitor changes text size, the provider updates its state. React renders consumers with the
new context value. The read itself creates no state and starts no request. Without a provider above
the menu, React returns the context's default `null`. The Hook throws a descriptive error so
consumers always receive a usable value.

Keep this usage. [`useContext`](https://react.dev/reference/react/useContext) also works here
because the read is unconditional. Switching between them would give the same subscription. Neither
selects individual properties. If device changes cause costly renders in consumers that only need
the saved choices, measure that before splitting the context.

**Which calls can be conditional?** React permits a direct `use` call in a condition or loop,
including after an early return. For example, a preview that sometimes receives an explicit theme
can read `use(ThemeContext)` only when it needs the default. Regular Hooks, including `useContext`
and our own `useAccessibility()`, still belong at the top level before early returns. See the
[Rules of Hooks](https://react.dev/reference/eslint-plugin-react-hooks/lints/rules-of-hooks). Keep
`use` out of event handlers and `try/catch`. Server Components cannot read client context.

**Try a Promise with the task editor.** After checking access on the server, start loading label
choices. If only the server renders the labels, await them there. If an interactive picker needs
them, try
[streaming the Promise](https://nextjs.org/docs/app/getting-started/fetching-data#streaming-data-with-the-use-api)
to that Client Component. Inside the picker, `const labels = use(labelsPromise)` reads the resolved
value. Keep the editor outside the picker's Suspense and error boundaries.

Delay the read, type a draft and let the read fail. A rejected Promise stays rejected. Put the
server read inside the picker's error boundary so
[`retry()`](https://nextjs.org/docs/app/api-reference/file-conventions/error#retry) can start a
fresh read and supply a new Promise. Let the second read succeed. Verify that the labels appear and
the editor still contains the draft.

Reuse the same Promise across client renders within each attempt. Starting a fetch on every render
can suspend the component repeatedly. Pass only serializable results the visitor may see. For a user
clicking Save, use the [form action's pending state](forms.md#which-state-does-a-task-editor-need).

### Why use context with an external store?

Two components can import the same store and each call `useSyncExternalStore`. They share the store.
Each call subscribes to it. This works without a provider.

Now imagine an editor showing two independent previews side by side. Both use the same toolbar
component. Changing the text size in the left preview should leave the right preview alone.

```text
Left preview                          Right preview
Provider supplies leftStore           Provider supplies rightStore
  Toolbar reads 150%                    Toolbar reads 100%
  Article displays 150%                 Article displays 100%
```

Inside either toolbar, the two steps would look like this. Assume each store exposes the current
text size as its snapshot.

```ts
const store = use(PreviewContext);
const size = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
```

1. **Which store?** Context selects the nearest preview's store. Passing the store as a prop would
   work too. Importing one shared store in both toolbars would link the previews together.
2. **When should React update?** The store object can stay the same while its text size changes. The
   subscription tells React to read the new size. Context alone would see the same object.

The starter has one set of site preferences. A provider holding React state can share the actual
preferences directly. If an animation also needs a live browser setting, it can read that
separately, as in the [motion example](#how-do-the-menu-and-system-motion-settings-combine).

## Why Better Auth works without an AuthProvider

Look at where [the starter's browser client](../../src/lib/auth-client.ts) is created. This line
runs when the module loads, outside every component and hook.

```ts
const authClient = createAuthClient({ plugins: [emailOTPClient()] });
```

Inside `useSessionStatus()`, the starter calls `authClient.useSession()`. Imagine two components
calling `useSessionStatus()` in the same tab.

```text
Header         → useSessionStatus() → authClient.useSession() ─┐
                                                              ├─ one client, one session store
Account panel  → useSessionStatus() → authClient.useSession() ─┘
```

There are two subscriptions to one store. Both calls refer to the same `authClient` because
JavaScript
[reuses the loaded module](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/import#module_namespace_object)
in that browser environment. Creating a new client inside each component would give each its own
store. On the server, each request must get its own session from its request headers. Never keep a
visitor's session in a server module variable shared between requests.

### What makes the screen update?

Sharing an object only solves half the problem. Changing a regular JavaScript object by itself
doesn't tell React to render again.

1. The [Better Auth client](https://better-auth.com/docs/concepts/client) checks the session with
   the server. In version 1.7.32 it keeps the result, loading status and errors in a small in-memory
   store from Nano Stores.
2. Better Auth's React hook uses
   [`useSyncExternalStore`](https://react.dev/reference/react/useSyncExternalStore). Its `subscribe`
   function registers a listener. Its `getSnapshot` function returns the current value in memory.
3. When the store changes, React reads the value again and updates subscribers whose snapshot
   changed. A snapshot stays the same between changes, so React can tell when an update is needed.

The network request can take time. Reading the latest result from memory is synchronous. The hook
doesn't need to read the session cookie during rendering. The starter's
[browser session response](../../src/lib/auth.ts) includes the user ID, session timestamps and
whether renewal is needed. The server keeps the session token out of that response body.

### What about a second tab?

Each tab has its own memory. When you sign out in one tab, Better Auth can notify the others. A
receiving tab checks the server again and updates its own store. The starter also sends a recheck
signal after a successful sign-in in a new document. The message carries no user identity.

The starter's [SessionStatus component](../../src/features/auth/session-status.tsx) and
`useSessionStatus()` compare the browser result with the user ID and sign-in time supplied by the
server. The hook reports status. The [account page](../../src/app/[locale]/account/page.tsx) gets
the actual profile on the server. When the session changes, the component can refresh the page or
send the visitor home. If a notification is missed, the old screen may remain visible until another
check. The next protected server request still has to pass its own checks.

### Why might another app have a SessionProvider?

Suppose a site keeps a display name in a separate cookie that JavaScript can read. A navigation
component can read that name into local state. If a chat panel also needs the name, a
`SessionProvider` can read it once and share it through context. A hook called `useSession()` in
that app might simply return the context value.

That cookie holds a copy for display. The server still verifies the real session before returning
private data. A provider that rereads a cookie on navigation can miss a change while the page sits
open. Passing an empty subscription to `useSyncExternalStore` cannot notify the app when another tab
changes the cookie.

## How does a protected route work?

Open `/en/account` directly in a new tab. No client component has mounted yet.

1. The browser sends the applicable cookies with the request.
2. The [account page](../../src/app/[locale]/account/page.tsx) calls `getAccountSession()` on the
   server. The [session helper](../../src/features/auth/session.ts) passes the request headers to
   [Better Auth](https://better-auth.com/docs/integrations/next#rsc-and-server-actions), which
   verifies the session against PostgreSQL.
3. A valid session lets the page show that user's account. A missing or expired session redirects to
   `/en`. If verification fails unexpectedly, the page offers a retry and withholds the profile.

**Authentication** identifies the user. **Authorization** checks what that user may do. For example,
the security activity page starts with these checks before it loads any events.

```ts
const [session, locale] = await Promise.all([getSession(), getLocale()]);
if (!session) redirect(`/${locale}`);
if (!session.isFresh) redirect(`/${locale}/account#sign-in-methods`);
```

| Request                                                                    | Server decision                                                                                        |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| [View security activity](../../src/app/[locale]/account/activity/page.tsx) | Require a valid session and a sign-in less than 15 minutes ago before loading events.                  |
| [Open the admin directory](../../src/features/admin/users.ts)              | Redirect signed-out visitors home. Return a 404 for ordinary members or when listing is disabled.      |
| [Submit a moderation change](../../src/features/admin/actions.ts)          | Recheck the administrator, original session, freshness, confirmation, operation permission and target. |

### Why check again when saving a form?

Suppose you open your profile in tab A, then sign out in tab B. Before tab A updates, you press
**Save display name**. The [Server Action](../../src/app/[locale]/account/actions.ts) checks the new
request and refuses to save. If someone signed in with a different account, the old form's expected
user ID also catches the switch. The verified session identifies whose name can change.

The same principle applies to protected Route Handlers. A hidden button or a redirect in a shared
layout cannot enforce permissions on a separate request. Next.js can reuse layouts across
navigations. Check access close to each protected read or write, as described in the
[Next.js authentication guide](https://nextjs.org/docs/app/guides/authentication). The starter's
[Proxy](../../src/proxy.ts) sets the content security policy. The server functions above enforce
account access.

## Which design fits accessibility preferences?

The [accessibility design](../01-architecture.md#accessibility-preferences) uses one browser cookie,
correct initial HTML, immediate changes, reset and updates across tabs. Both designs below can
provide the same `useAccessibility()` interface. A header menu and a settings panel can both call
`setTextSize("150")` without knowing how the preference is saved.

| Design                     | What happens when you select 150%?                                                                                                  |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `useState` in one provider | The provider updates its React state and saves the choice. All consumers read the same provider.                                    |
| `useSyncExternalStore`     | A separate store updates its in-memory value and notifies subscribers. The provider can expose that value through the same context. |

Three questions help choose between them.

1. **Who owns the active choice?** If every change goes through one React provider, start with
   `useState`. If an independent store already serves other code, subscribe to it with
   `useSyncExternalStore`. Adding more menus under one provider works with either design.
2. **What happens if saving fails?** The current tab should keep showing 150%. A design that always
   reads the cookie as its only value could lose the change. Either React state or a store can keep
   the active choice in memory.
3. **What happens when another tab changes the cookie?** Both designs need a signal, such as
   [BroadcastChannel](https://developer.mozilla.org/en-US/docs/Web/API/Broadcast_Channel_API), and a
   way to read the latest saved value. An older read must never overwrite a newer local choice.
   [`cookieStore.get()`](https://developer.mozilla.org/en-US/docs/Web/API/CookieStore/get) returns a
   promise, so an external store needs a synchronous snapshot while the read completes.

Reading [`document.cookie`](https://developer.mozilla.org/en-US/docs/Web/API/Document/cookie)
directly would give a synchronous string, but it can block the browser. A cookie read alone also
gives React no signal that something changed.

For the first page load, the server can read the preference cookie and render the matching HTML. Use
that same value to initialize React state or supply `getServerSnapshot` during hydration, when React
makes the server-rendered page interactive.

**Try this thought experiment.** Remove the menu from the page. If another part of the app still
needs the preferences, a shared provider can serve it. If code outside React must read and update
the same live value independently, a separate store has a clear job.

## Which accessibility settings can the browser report?

Operating systems expose many controls to their users. Websites can observe only some of them. Start
with [CSS media queries](https://www.w3.org/TR/mediaqueries-5/) for visual changes. If JavaScript
needs to react too,
[`matchMedia`](https://developer.mozilla.org/en-US/docs/Web/API/Window/matchMedia) can supply both
the current result and notifications when it changes.

| Menu choice     | Browser support and recommended behavior                                                         |
| --------------- | ------------------------------------------------------------------------------------------------ |
| Reduced motion  | Respect `prefers-reduced-motion: reduce` as well as the site choice.                             |
| High contrast   | Respond to `prefers-contrast: more`. Preserve the visitor's palette in `forced-colors: active`.  |
| Text size       | Respect browser font sizing and zoom. A site's 150% setting is an additional choice.             |
| Grayscale       | Keep a site control. `monochrome` describes the display's capabilities.                          |
| Highlight links | Keep links recognizable by default. The menu can add emphasis.                                   |
| Readable font   | Keep a site control. A system font stack can use the device's fonts.                             |
| Text spacing    | Keep a site control and let users adjust spacing without clipping content.                       |
| Large cursor    | Keep a site control. `any-pointer: fine` reports pointer precision, leaving cursor size unknown. |

The last five choices have no reliable cross-browser media query for the equivalent user setting.

### Which four browser signals does the provider read?

The eight menu choices belong to the visitor. The browser supplies four additional signals that can
change independently. For example, a visitor can connect a mouse without editing the menu.

| Browser signal                   | Value from `useAccessibility()` | Also considers the menu |
| -------------------------------- | ------------------------------- | ----------------------- |
| `prefers-reduced-motion: reduce` | `shouldReduceMotion`            | Reduce motion           |
| `prefers-contrast: more`         | `shouldIncreaseContrast`        | High contrast           |
| `forced-colors: active`          | `forcedColorsActive`            | No                      |
| `any-pointer: fine`              | `hasFinePointer`                | No                      |

Two other signals belong to [future styling work](../09-roadmap.md#accessibility). Use
[`prefers-color-scheme`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-color-scheme)
for the System theme and
[`prefers-reduced-transparency`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-transparency)
when introducing translucent surfaces.

**Contrast needs two checks.** A visitor can request
[more contrast](https://www.w3.org/TR/mediaqueries-5/#prefers-contrast) without choosing a new
palette. Stronger borders and focus indicators can help. In
[forced colors](https://www.w3.org/TR/mediaqueries-5/#forced-colors), the browser enforces a chosen
palette that can even have lower contrast. Preserve those colors. For example, a chart drawn in
JavaScript could subscribe to the browser settings to redraw its lines. Ordinary form controls can
respond through CSS.

### What does 100% text size mean?

100% means the visitor's normal size. Keep the baseline inherited, use relative sizes for text and
allow browser zoom. The menu multiplies the baseline the browser supplies. For example, with a 20px
baseline, 125% gives 25px, 150% gives 30px and 200% gives 40px. Reset returns to 20px.

Partial support concerns how the browser incorporates the operating system's text scale. The four
menu choices work with relative CSS without reading the device setting in JavaScript.
[`<meta name="text-scale" content="scale">`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/text-scale)
is an optional browser feature with limited availability. It changes the root font size and can
disable existing mobile text autosizing. Before adopting it, follow the
[browser guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/accessibility/respect-os-text-scale)
on preserving the root size and test the largest device settings. Avoid applying the system factor
twice.

For [resize checks](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html), measure the
starting size at 100% before comparing the other three steps. Include a larger browser default,
check form controls and reset, and verify that zoom and text spacing leave all content usable.

### Does every preference need a hook?

No. The menu and other components use
[`useAccessibility()`](../../src/features/accessibility/accessibility-context.ts). The
[provider](../../src/features/accessibility/accessibility-provider.tsx) calls one reusable
[`useMediaQuery`](../../src/hooks/use-media-query.ts) hook for each browser signal. Each call uses
[`useSyncExternalStore`](https://react.dev/reference/react/useSyncExternalStore) to read the current
match and listen for changes. Context shares the results, so adding a second menu or a chart adds no
listeners.

## How do the menu and system motion settings combine?

The menu remembers one choice, **Reduce motion on this site**. The browser also knows whether the
operating system requests reduced motion. Either request should stop nonessential motion.

| Menu checkbox | System requests reduced motion | Page behavior       |
| ------------- | ------------------------------ | ------------------- |
| Unchecked     | No                             | Allow normal motion |
| Unchecked     | Yes                            | Reduce motion       |
| Checked       | No                             | Reduce motion       |
| Checked       | Yes                            | Reduce motion       |

Suppose you enable reduced motion on your phone and then reset the site's accessibility menu. The
checkbox clears and the site removes the saved preference. Motion stays reduced because the phone
still requests it. If you later turn off the phone setting, the page can resume normal motion. Only
the visitor's explicit site choice belongs in the cookie.

CSS can respond to the site's HTML attribute and
[`prefers-reduced-motion: reduce`](https://www.w3.org/WAI/WCAG22/Techniques/css/C39.html) even
before React runs. JavaScript can use the same decision. A component that draws a chart can read
both values during rendering.

```ts
const { preferences, shouldReduceMotion } = useAccessibility();
const checkboxChecked = preferences.options.includes("reducedMotion");
const animateChart = !shouldReduceMotion;
```

On the server and during hydration, `shouldReduceMotion` starts as `true` to avoid starting an
optional animation until the browser reports its setting. React then updates the component as the
menu or browser changes. The chart can stay still even when the checkbox is clear.

## How do Light, Dark and System work with Astryx?

For a future styled variant, offer **Light**, **Dark** and **System**. System is the recommended
default. The [roadmap](../09-roadmap.md#astryx) leaves the choice of styled variants open. Astryx is
the example here. The unstyled starter has no Astryx dependency.

Theme follows a different rule from motion. An explicit color choice wins. Selecting System hands
the choice back to the browser. Assume the page allows both color schemes.

| Selection to remember | System is light | System is dark |
| --------------------- | --------------- | -------------- |
| Light                 | Light           | Light          |
| Dark                  | Dark            | Dark           |
| System                | Light           | Dark           |

The
[Astryx Theme provider](https://github.com/meta/astryx/blob/main/docs/specs/components/theme/Theme.spec.md)
accepts all three choices in its `mode` prop. For example, with the
[neutral theme and its styles](https://github.com/meta/astryx/blob/main/packages/core/README.md)
loaded, the application can pass the visitor's choice directly to Astryx.

```tsx
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";

const page = (
  <Theme mode={selectedMode} theme={neutralTheme}>
    {children}
  </Theme>
);
```

The application owns the selector and remembers `selectedMode`. It could read a cookie on the server
for the first render and use React state to apply changes immediately. Astryx provides the theme to
descendants. Its
[`useTheme().mode`](https://github.com/meta/astryx/blob/main/docs/architecture/theme-application.md)
reports the **displayed** mode, either `"light"` or `"dark"`. With the standard Astryx reset, leave
the page's color scheme unforced so System can follow the device.

One selector can receive the choice and its change handler as props. If several distant controls
need to edit it, a small context can share those two values. Astryx already supplies the theme
itself. Keep the theme choice independent of the accessibility menu so resetting text size and
motion leaves the color choice alone.

**Example.** At noon you select System and the page is light. At sunset your device switches to
dark. The page turns dark, the selector still says System and the saved value stays `"system"`. If
the selector saved the displayed value, it would now be locked to Dark the next morning.

The
[Astryx theme hook](https://github.com/meta/astryx/blob/6cdd510c624005381b1c4584d6ee00a161d587b0/packages/core/src/theme/useTheme.ts)
combines React context with browser subscriptions through `useSyncExternalStore`. Use the library's
resolved mode when a component such as a chart needs it in JavaScript. A second color-scheme
listener would duplicate that work. When evaluating a styled variant, also check that the site's
Reduce motion option reaches any library animations that run in JavaScript.

## Does saving a language on the server change the choice of hook?

Storage answers **what should survive a reload?** State ownership answers **who can change the value
while the page is open?**

For example, a URL, a cookie or an account record could determine whether a request uses English or
Hebrew. The server can choose the locale, load the translations and set the document language and
direction. The [root layout](../../src/app/[locale]/layout.tsx) already uses
[`NextIntlClientProvider`](https://next-intl.dev/docs/usage/configuration) to share localization
settings with Client Components. The starter uses
[language-prefixed URLs](../01-architecture.md#language-and-navigation). Opening `/en/account`
selects English, including after a reload or when opening a shared link. The
[language cookie](preferences.md#which-language-wins) helps choose a destination on an unprefixed
visit. Changing it in another tab leaves this URL alone, so there is no need to subscribe to cookie
changes or keep a second copy of the locale in React state.

The [switcher](../../src/i18n/language-switcher.tsx) uses
[`useUrlHash`](../../src/hooks/use-url-hash.ts) to subscribe to the URL fragment. Try opening
`/en/admin?status=active#search`. The server never receives `#search`, so
[`useSyncExternalStore`](https://react.dev/reference/react/useSyncExternalStore) returns an empty
fragment on the server and during hydration. React then reads `window.location.hash`. The link must
already include the fragment when someone copies it or opens it from the context menu. Changing it
in a click handler can be too late.

Try following the skip link, pressing Back and calling `history.replaceState` with a new fragment.
[`hashchange`](https://developer.mozilla.org/en-US/docs/Web/API/Window/hashchange_event) covers
ordinary fragment changes. History API writes skip that event. Where supported,
[`currententrychange`](https://developer.mozilla.org/en-US/docs/Web/API/Navigation/currententrychange_event)
covers those updates. Without the Navigation API, a fragment-only `history.pushState()` or
`history.replaceState()` can leave the language link pointing to the previous fragment. Ordinary
anchor links still work. The [browser test](../../tests/e2e/language-switcher.spec.ts) checks both
sequences in supported browsers.

A site that deliberately follows live browser language changes could observe
[`languagechange`](https://developer.mozilla.org/en-US/docs/Web/API/Window/languagechange_event).
That is a separate feature. An explicit language selection can use the normal next-intl request and
navigation flow.

## A quick way to choose

| Value                              | Starting point                                            | Reason                                                       |
| ---------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------ |
| Better Auth session in the browser | Existing `useSession()`                                   | Better Auth already owns a store and the React subscription. |
| Future custom session client       | Consider `useSyncExternalStore` if it owns a shared cache | Server authorization remains a separate responsibility.      |
| Site accessibility choices         | `useState` in a shared provider                           | Menus can share one set of choices and actions.              |
| System motion preference           | CSS, or a subscription for JavaScript                     | The device can change it independently.                      |
| Theme selection                    | Pass the saved choice to Astryx's `Theme`                 | The selector must preserve all three options.                |
| Displayed color scheme             | Astryx styles and `useTheme().mode`                       | Astryx already resolves the current appearance.              |
| Application language               | next-intl                                                 | The request establishes the active locale.                   |
