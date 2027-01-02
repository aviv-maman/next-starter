# React state and session changes

## Study the header on the reference branch

Use the saved branch until milestone 5. Read the locale layout, the provider composition and the accessibility feature. Draw a line from the
validated request cookie to the HTML attributes and initial provider value. Compare the server
response with the hydrated page. Disable JavaScript and verify that the initial choice is visible.
Then enable it and change text size. Inspect the DOM, the stored cookie and another tab separately.

- The server owns the first snapshot. A menu choice is an event. A provider supplies the shared
  value. A media query is an external subscription. Treat a query result as a live input.
- Use a consistent hydration snapshot and a cleanup function per listener. Compare reading an OS
  preference with CSS, useSyncExternalStore and the installed browser API in a disposable copy. Use
  CSS for visual changes. Use a subscription when React needs to change behavior.
- A notification about a cookie is a prompt to reread storage. Delay the read, change the menu again
  and resolve the old result. The newer choice should win. Repeat with storage access denied.
- The URL owns the fragment and search keys. Check repeated values and a hash replaced just before
  choosing the other language. Verify an ordinary anchor still works without JavaScript.

## Apply this to sessions later

A browser signal is only a reason to ask the server. Use BroadcastChannel for an anonymous change
notice, a storage event fallback, then focus, visibility and pageshow rechecks. Close the channel on
unmount. No tokens, email or user IDs in signals. Recheck a restored document before exposing its
old private subtree. A server session renewal keeps the same rendering identity.

| Scenario                           | UI result                                                           | Server result                                             |
| ---------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------- |
| Owner signs out in B while A types | Clear A's private form when notified.                               | Delayed submit fails even if A never received the signal. |
| Same owner renews                  | Keep draft and focus.                                               | Original fresh-auth clock stays fixed.                    |
| Another person signs in            | Remount private subtree and clear optimistic edits.                 | Session reference mismatch rejects the old request.       |
| Revocation during a save           | Show signed-out recovery or the committed result to the same owner. | Transaction order determines the outcome.                 |
| Restored history while offline     | Hide old private UI until the server answers.                       | Do not queue private writes.                              |

## React comparison

Use Activity to preserve a hidden editor within one account. Compare unmounting it with hiding it.
Observe effect cleanup and reactivation, and discard the entire keyed subtree on identity change.
Use useEffectEvent for logic that needs the latest translation inside a genuine subscription. Keep
subscription dependencies explicit. Try React context shorthand and use(Context) with a real
conditional consumer. Measure renders before introducing memoization. Repeat the review in Strict
Mode and production because development deliberately exercises cleanup.
