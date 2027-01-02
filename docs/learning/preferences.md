# Preferences and ownership

## Which setting goes where

All rows describe the target. The saved comparison build implements the locale and accessibility
rows. A transient preview uses local React state and an explicit Save or Cancel.

| Setting                           | Source of truth                                                | Test                                                                                                             |
| --------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Current language                  | URL prefix                                                     | Direct Hebrew link beats the saved English choice.                                                               |
| Remembered language               | next-intl cookie for one year                                  | Opening the bare root after switching remembers the language.                                                    |
| Accessibility                     | Browser cookie plus system signals                             | A direct visit renders known settings without scripts.                                                           |
| Theme                             | Browser cookie for Light or Dark. System deletes the override. | Change system theme, then reload with scripting disabled.                                                        |
| Task filter, cursor, admin search | URL                                                            | Back restores the result and the language links retain repeated parameters.                                      |
| Communication language            | Account                                                        | A queued alert uses the language captured for the recipient even after logout.                                   |
| Time zone and date style          | Account                                                        | Render an instant either side of a daylight-saving boundary. Use a localized UTC fallback.                       |
| Week start, currency and units    | Account                                                        | Preview a week, a fixed amount and a distance across devices. Changing currency labels never converts an amount. |
| Optional task notifications       | Account, initially off                                         | Security alerts always go through independently of marketing and task choices.                                   |
| Collapsed sidebar or density      | Device-local browser storage when the control exists           | Storage disabled still leaves usable navigation.                                                                 |
| Task text and pending proof       | Draft in memory or temporary server verification               | Switching users clears pending UI.                                                                               |

For guests derive formatting from locale and preview settings without persisting account choices. On
first registration seed communication language from the current URL. Default to UTC until the user
explicitly saves a suggested IANA zone. Use the
[stored choices](../03-database.md#user_preferences). Use Intl for display. Keep original instants
and currency codes as data. Never store a translated label as a durable value. Use a single profile
revision to detect concurrent preference changes.

## Accessibility in the reference build

The server validates a small cookie and sets document attributes before first paint. Text sizes are
100, 125, 150 and 200 percent. Contrast, grayscale, highlighted links, readable font, text spacing,
reduced motion and large cursor are independent controls. Reset returns the browser to defaults.
Validate unknown values and deduplicate flags. Respect system contrast and reduced motion even when
the saved menu switches are off. Avoid persisting a media query result as user intent.

Keep the menu usable on the keyboard with visible focus and localized status. A failed cookie write
can still apply for the current document. Test ignored writes and storage exceptions. Check delayed
refresh, a concurrent reset and navigation across tabs. See
[state exercises](react-state-and-sessions.md).

When styling the controls, compare enlarged arrow and hand cursors on a fine pointer. Preserve the
text cursor in editable fields and check the native fallback when an image fails to load. If a fixed
menu or floating control is introduced, scroll with grayscale enabled and verify that the control
stays in position and remains usable. Check both text directions at 200% text.

## Language review

Use masculine singular for direct Hebrew actions, preserve tense in results and use nouns for
labels. Translate Save as שמור and use נשמר for a completed save. Use separate plural cases for one,
two and many. Test Hebrew text with an English filename, an ID and a number. Keep a known LTR value
inside a directional boundary. Use logical start and end spacing. Review both visible names and
accessible names. Never rely on color or the order of icons to convey completion.

Wrap user-provided names and task titles of unknown direction in `<bdi>`. Try a Hebrew name inside
an English activity entry and an English name inside a Hebrew one. Check that adjacent punctuation
and numbers stay in the right order.

## Device and account reset

Resetting the browser choices clears the device overrides. Resetting the account replaces its row
with registration defaults after revision validation. Neither operation changes the active URL. A
second device picks up new account settings on the next server read. A private cache key includes
the current user and session generation. The current device retains accessibility choices on
sign-out.
