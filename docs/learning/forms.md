# Forms, validation and state

Suppose you type a new display name and Save fails. Who still has the text? Who knows the save
failed? Who decides whether the name is valid? Each question can have a different answer.

## Learning sequence

Apply each exercise as you build a form. During the
[framework review](../09-roadmap.md#framework-review), compare the account forms with the working
task editor. Predict the behavior, try it and record which choice you would reuse in a different
project.

1. **HTML and submission.** Inspect
   [`FormData`](https://developer.mozilla.org/en-US/docs/Web/API/FormData) from named fields.
   Compare GET filters, a native POST and a React form action.
2. **Ownership.** Compare [controlled and uncontrolled inputs](#who-owns-the-text) field by field.
3. **Validation.** Choose [when to give feedback](#choose-field-ownership-and-validation-together).
   Compare browser constraints with [server-side Zod validation](#what-belongs-on-the-server).
4. **Server and client responsibilities.** Trace
   [submission before hydration](#does-a-form-need-a-client-component) and what the Client Component
   adds.
5. **State.** [Inventory existing state](#review-the-existing-starter). Try deriving a value and
   compare independent state with [a reducer](https://react.dev/reference/react/useReducer) when
   several transitions have to update related values together.
6. **Pending work.** Delay a save and press Enter twice. Compare
   [action state and form status](#which-state-does-a-task-editor-need).
7. **Messages.** [Walk through each flow](#walk-through-each-flow). Check success, field errors,
   form-wide failures, focus and announcements.
8. **Resets and retries.** Compare a rejected draft, a successful save and an account switch. Try
   [`requestFormReset`](https://react.dev/reference/react-dom/requestFormReset) when an Action needs
   to schedule a reset. Restore controlled values through their owner.
9. **Concurrency.** Try [two edits during one save](#what-if-someone-changes-a-task-twice). Compare
   optimistic feedback with waiting for confirmation.
10. **Navigation.** [Protect unsaved changes](#protecting-unsaved-changes). Try leaving a page with
    two edited forms after saving just one.

## How should a form submit?

Use native HTML, React and Next.js with the existing Zod schemas. Keep form libraries out of the
starter. Choose the submission path before deciding who owns each input.

| What the visitor wants to do                 | Starting point                                                                            | What to check                                                                                   |
| -------------------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Share a filtered list                        | A GET form with named fields                                                              | The URL reproduces the results. Applying new filters starts at page one.                        |
| Save a profile or moderate an account        | `<form action={action}>` with a [Server Action](https://nextjs.org/docs/app/guides/forms) | Read `FormData`, verify access, validate, write and refresh the affected data.                  |
| Start an OAuth flow or request an email code | A React form action calling the existing Better Auth client                               | Show pending and retry feedback. The server decides whether sign-in or registration is allowed. |

For a mutation that needs feedback, start with
[`useActionState`](https://react.dev/reference/react/useActionState). It supplies the last result,
the action to pass to the form and the pending flag. The hook works with both client and server
functions. A Server Action can also receive `FormData` directly if the page needs no action state.
Compare [Mutating Data](https://nextjs.org/learn/dashboard-app/mutating-data) with
[Adding Authentication](https://nextjs.org/learn/dashboard-app/adding-authentication). Take the
pending and error handling ideas from the latter. Keep the starter's
[passwordless
registration rules](../04-authentication.md#registration).

### Do we need onSubmit or a ref?

Usually the [form action](https://react.dev/reference/react-dom/components/form) is enough.
`onSubmit` runs first. Calling `preventDefault()` stops the action. Give the handler a specific job.

- The [sign-in form](../../src/features/auth/auth-form.tsx) checks `reportValidity()` on the
  invitation field when it belongs to the email form and someone selects a social provider.
- A focusable button with
  [`aria-disabled`](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-disabled)
  still allows submission. The pending guard also covers Enter. Compare native `disabled` when
  losing button focus is acceptable. React can queue repeated actions. Test the effect of a second
  submission on the server.
- Use a [ref](https://react.dev/reference/react/useRef) to focus an invalid input, run native
  validation or move focus to feedback after a control disappears. Read submitted values from
  `FormData`. Changing a ref alone won't update visible feedback.

### Would next/form improve search?

With a string action, [Next.js Form](https://nextjs.org/docs/app/api-reference/components/form)
enhances GET navigation after hydration and can prefetch shared UI. With a function action it uses
React form behavior. Keep native forms for mutations.

Try `<Form action={directoryPath}>` with the existing locale-aware path and omit `method`. Compare
it with the current GET form. Apply a search and a status, paginate, use Back and Forward, then
clear both filters. Also try Clear after typing without submitting on an already unfiltered page. An
input keyed by the URL query remounts when the query changes. Clearing an unsent edit can leave that
key unchanged. Verify the visible fields and the next submission in both languages, including
without JavaScript.

Treat live search as a separate decision.
[Search and Pagination](https://nextjs.org/learn/dashboard-app/adding-search-and-pagination) updates
the URL as the visitor types. Compare explicit Apply with debounced updates, including database
requests, history entries and resetting the page number.

## Review the existing starter

Use the original forms as a baseline. At `876924d`, the application had six JSX form definitions.
The directory uses a GET form. Provider authentication and email codes use client actions. Display
names, session revocation and moderation use Server Actions. The last two render a form per
operation and share action state within each group.

These are source counts in `src`. A definition can render many times. Recount after changes and use
the numbers to find the code to inspect. There is no target hook count.

| Calls                              | Review question                                                                                                          |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 7 `useState`                       | Which values can the browser own or the component derive during render?                                                  |
| 5 `useActionState`                 | Does each result belong to a field, a form or several related forms?                                                     |
| 10 `useRef`                        | Which hold DOM targets or information needed between renders? Would changing a ref need to update the screen?            |
| 9 `useEffect`, 1 `useLayoutEffect` | What external system or focus change requires each effect? Does it run and clean up at the right time?                   |
| 1 `useMemo`, 1 `useCallback`       | What identity or measured performance requirement remains with the React Compiler?                                       |
| 1 `useSyncExternalStore`           | Which external changes would React miss without the subscription? The media query hook has four callers in the provider. |

For each value, trace its owner, initial source, updates and reset conditions. Look for duplicate
copies, impossible combinations of flags and effects that only copy one value into another. Compare
[deriving state](https://react.dev/learn/choosing-the-state-structure), event handlers,
[effects](https://react.dev/learn/you-might-not-need-an-effect) and a reducer for related
transitions. Keep separate values when they change independently. Check what survives a refresh,
navigation or account switch.

## Choose field ownership and validation together

Ask two questions for each field. Does React need to supply its current value on every edit? When
would feedback help the person finish the field? A change handler can read the browser's current
value without taking ownership. A controlled input can wait until submission to show errors.

| Field ownership | When to consider live feedback                                                                                         | When to wait                                                                                                                      |
| --------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Uncontrolled    | Read `event.currentTarget.value` for a character counter or clear a stale error on edit. Store only what the UI needs. | Let native constraints check a required field on submit. Check a completed email address on blur if early guidance helps.         |
| Controlled      | Keep a preview or related controls in sync. Give immediate, actionable feedback when a limit is reached.               | Preserve a draft or coordinate two forms while waiting for the server to verify a code or decide whether an operation is allowed. |

Start with submission for errors that need a complete value. Consider blur after the person has
edited the field. After a failed submission, recheck a cheap local rule while correcting it if that
helps. Clearing an old message does not prove that the new value is valid. Avoid announcing an error
on every keystroke. Check typing, paste, autofill and input method composition. Compare
[WAI validation](https://www.w3.org/WAI/tutorials/forms/validation/) and
[feedback timing](https://www.w3.org/WAI/tutorials/forms/notifications/).

### Walk through each flow

- **[Directory filters](../../src/app/[locale]/admin/page.tsx).** Compare the existing GET form with
  live search. What benefit would justify extra requests, pending UI and history updates?
- **[Invitation](../../src/features/auth/auth-form.tsx) and
  [email code](../../src/features/auth/email-otp-form.tsx).** Trace the invitation shared across
  sign-in methods. Compare its controlled value with the native email and code fields. Check
  incomplete input, a pasted code with a leading zero, a rejected invitation and a retry. Keep
  verification on the server and unrelated messages cleared. Compare `sent` and `focusEmail` with an
  explicit request or verification step. Follow focus after send, resend, changing the address and a
  revoked invitation. Check what happens if someone starts a second sign-in method while the first
  is pending.
- **[Display name](../../src/app/[locale]/account/display-name-form.tsx).** Compare clearing stale
  feedback on edit with checking whitespace on blur or submit. Keep a rejected draft available.
- **[Session controls](../../src/app/[locale]/account/session-forms.tsx) and
  [moderation](../../src/features/admin/moderation-forms.tsx).** Decide whether one pending action
  should block every related form. Check which message is announced and where focus moves when the
  submitted control disappears. Compare the controlled
  [ban fields](../../src/features/admin/ban-fields.tsx) with native defaults. Test edited and
  untouched drafts, failed saves, revision changes and clearing confirmations against the
  [existing regressions](../../tests/auth/admin.test.ts).

For each flow, trace the initial render, editing, submission, slow response, success, rejection and
retry. Separate page loading from a pending action. Compare the existing pending flag with
`useFormStatus` for a nested button. Check repeated submissions and whether unrelated inputs remain
usable. Try native submission before hydration where supported.

Keep [server validation and authorization](https://nextjs.org/docs/app/guides/forms) authoritative.
Distinguish field errors, form-wide failures and
[unexpected exceptions](https://nextjs.org/docs/app/getting-started/error-handling). Check that
feedback explains what happened and how to recover. Associate field errors with their inputs,
preserve hints and verify keyboard focus. Listen for missing, repeated or stale status messages.
Recheck localized copy, direction and accessible names in English and Hebrew. Use
[Improving Accessibility](https://nextjs.org/learn/dashboard-app/improving-accessibility) to compare
field descriptions with live status announcements.

## Who owns the text?

Compare two fields already in the starter.

- **Display name.** The [account form](../../src/app/[locale]/account/display-name-form.tsx)
  supplies `defaultValue={result?.draft ?? name}`. The browser owns the current text. React tracks
  whether editing has resumed so it can clear stale feedback. The field is **uncontrolled** even
  though it has an `onChange` handler.
- **Invitation code.** The [sign-in form](../../src/features/auth/auth-form.tsx) supplies
  `value={code}`. Its change handler updates React state, which also supplies the code for
  authentication requests. React keeps the code available for a retry. The field is **controlled**.

For a text input, look for the prop that supplies the current value. For a checkbox, compare
`checked` with `defaultChecked`. Keep a field's ownership consistent while it is mounted. See
[React inputs](https://react.dev/reference/react-dom/components/input).

**Try this with a task title.** If you only need the text on submit, start with a named input and
read it from `FormData`. Add a live preview that must always show the same title and a controlled
input becomes useful. A character limit alone can use the browser's `maxLength`. An entire form can
mix these approaches field by field.

### How should controlled state be shaped?

- Use a string for text, including a code with leading zeros. Use a boolean for a checkbox. Keep
  independently edited values separate when this makes their updates clearer. The ban reason and
  duration each have their own setter.
- Group fields in a typed draft object when the editor loads, restores and resets them together. For
  example, `setDraft(previous => ({ ...previous, title }))` preserves the rest of a task. Compare a
  [reducer](https://react.dev/learn/extracting-state-logic-into-a-reducer) when adding, reordering
  and removing steps needs several coordinated updates.
- Derive comparisons and previews during render when React already owns the inputs. Keep the
  submitted result separate from the live draft. A form that has mutually exclusive steps can use a
  discriminated union so each step carries just the fields it needs.
- Keep typing updates immediate. A form action already runs in a transition. Reserve an explicit
  [transition](https://react.dev/reference/react/useTransition) for a separate non-urgent update or
  a manually dispatched action. Check the
  [interactive forms example](https://nextjs.org/docs/app/guides/interactive-apps#step-6-manage-form-lifecycle)
  before adding state for a reset or retry.

## What belongs on the server?

Walk through [the display-name action](../../src/app/[locale]/account/actions.ts) with a name
containing only spaces.

1. The browser's `required` check sees a nonempty value. Native
   [constraints](https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Constraint_validation)
   give immediate feedback for common mistakes.
2. The action reads the session. The hidden user ID helps detect an account switch in another tab.
   The session determines whose name can change.
3. The [server schema](../../src/lib/account-validation.ts) trims the name first.
   [Zod](https://zod.dev/basics) rejects the resulting empty string. No write takes place.
4. The action returns a localized message and the submitted draft. The form associates the error
   with the field and moves focus back to it. Editing clears the previous feedback.

This last step matters because
[React form actions](https://react.dev/reference/react-dom/components/form) can reset uncontrolled
fields after a successful return. An action that returns validation feedback has still returned
normally. Decide which values are safe to restore. Keep secrets out of returned form state, logs and
test diagnostics.

Read the [display-name tests](../../tests/auth/auth.test.ts) for failed saves and account switches.
Compare the [invitation retry](../../tests/auth/email-otp.test.ts) after a code is revoked.

## Does a form need a Client Component?

A [Server Component](https://nextjs.org/docs/app/getting-started/server-and-client-components) can
render a form that submits directly to a [Server Action](https://nextjs.org/docs/app/guides/forms).
That path can work before JavaScript loads. Add a client component where interaction needs it, such
as restoring focus, previewing a change or reporting pending work. A controlled field and an
uncontrolled field can both submit to the same server action.

For each write, check access on the server, validate the submitted data and enforce durable
constraints in the database. Add client validation where earlier feedback helps. Translate errors
with [next-intl](https://next-intl.dev/docs/environments/actions-metadata-route-handlers) and
[associate feedback with fields](https://www.w3.org/WAI/tutorials/forms/notifications/).

## Which state does a task editor need?

- **What was last saved?** Read the authorized database row on the server.
- **What has the user typed?** Let the browser keep it or use
  [local state](https://react.dev/reference/react/useState) when rendering depends on it.
- **Did the last submission fail?**
  [`useActionState`](https://react.dev/reference/react/useActionState) exposes the result and
  pending status.
- **Does a nested submit button need the form's pending status?**
  [`useFormStatus`](https://react.dev/reference/react-dom/hooks/useFormStatus) reads the parent
  form. Use the existing pending flag if already available.
- **Should a checkbox show the requested change immediately?** Try
  [`useOptimistic`](https://react.dev/reference/react/useOptimistic) and reconcile with the saved
  task on success or failure.
- **Can expensive results update behind typing?** Keep input updates immediate. Consider a
  [transition](https://react.dev/reference/react/useTransition) for non-urgent updates or
  [`useDeferredValue`](https://react.dev/reference/react/useDeferredValue) to let a slow list render
  an older query while typing. Deferring the display alone does not reduce requests.
- **Should a draft survive closing the tab?** Choose persistent storage and define who may restore
  it. [React state](https://react.dev/learn/preserving-and-resetting-state) lasts only while its
  owner survives.

A remaining-task count can be calculated from a complete list. A paginated list needs a total from
the server. Before adding state, ask what data the component can already derive. See
[choosing state structure](https://react.dev/learn/choosing-the-state-structure) and
[sharing state and subscribing to external changes](react-state-and-sessions.md).

## When does a component need the browser?

Compare three cases in [React 19.3](https://react.dev/blog/2026/09/09/react-19-3).

- **Show the device time zone.** In a Client Component, try [`use(browser())`][browser] with `use`
  from `react` and `browser` from `react-dom`. The nearest Suspense fallback appears in the initial
  HTML. Compare this with rendering a known time zone on the server. Keep the task's due date
  readable with JavaScript disabled.
- **Follow live device changes.** Change reduced motion while the page stays open. The existing
  [media query hook](../../src/hooks/use-media-query.ts) uses
  [`useSyncExternalStore`](https://react.dev/reference/react/useSyncExternalStore) to subscribe.
  Waiting for the browser once would miss later changes.
- **Coordinate with the DOM.** Trace the
  [preference provider](../../src/features/accessibility/accessibility-provider.tsx) as it connects
  listeners and reconciles a saved cookie. A browser can be available before these steps begin. Keep
  [effects](https://react.dev/reference/react/useEffect) for synchronization.

For a task form with optional fields, try a
[Fragment ref](https://react.dev/reference/react/Fragment) to focus the first available control
without adding a wrapper. Compare it with the specific input ref in the
[display name form](../../src/app/[locale]/account/display-name-form.tsx). An invalid field may be
the second control. Verify focus lands on the invalid field and preserve semantic groups such as
`fieldset` and `legend`.

[browser]: https://react.dev/reference/react-dom/browser

## What if someone changes a task twice?

Delay the first save. Mark a task complete, then reopen it before the first response arrives.
Compare disabling the checkbox until the save finishes with accepting both changes. Start with the
[Next.js to-do example](https://nextjs.org/docs/app/guides/single-page-applications).

1. Represent each change as the requested value. Try a
   [pure reducer](https://react.dev/learn/extracting-state-logic-into-a-reducer) to apply it to a
   list. Share the calculation where useful. Keep validation, ownership and writes on the server.
2. Dispatch both changes through the same
   [`useActionState`](https://react.dev/reference/react/useActionState) queue. It processes them in
   order. Pass the confirmed revision from the first save into the second. Compare a form action
   with a manual dispatch inside
   [`startTransition`](https://react.dev/reference/react/startTransition).
3. Use [`useOptimistic`](https://react.dev/reference/react/useOptimistic) to show the pending
   changes over the last confirmed list. Watch the checkbox and remaining count when the first save
   returns. Neither should jump back to the earlier choice.
4. Reject each save in turn. Return expected errors as localized feedback. Compare that with a
   thrown error, which cancels later actions in that queue. Check what can be retried and reload to
   verify the saved result. Repeat in two tabs. Each has its own queue, so the database still needs
   the [revision check](tasks.md#2-edit-complete-and-delete).

Keep pending state local when one row uses it. If a separate summary needs the same pending changes,
try a [Client Provider around server-rendered children][provider]. Only Client Components can read
that context. Keep the server reads in Server Components and the provider close to its consumers.
Check whether saving one task unnecessarily delays an unrelated task. A server save alone creates no
[external store subscription](react-state-and-sessions.md).

[provider]:
  https://nextjs.org/docs/app/getting-started/server-and-client-components#context-providers

## Protecting unsaved changes

Switching languages currently discards unsaved edits. Implement navigation warnings during
[Step 5 of the framework review](../09-roadmap.md#step-5-forms-and-validation), once the
[private task list](tasks.md#build-a-private-list) supports creating, editing, completing, deleting
and filtering tasks with due dates. Compare a new task with an empty starting form and an existing
task with its last saved values. Continue applying the form guidance as each feature ships.

### When is a display name unsaved?

Suppose the server has saved Alex. Type Daniel, change it back to Alex, then try Daniel again while
the database refuses the write. Three questions have different answers.

| Moment                                      | Has editing resumed since submission? | Does the visible draft differ from the saved name? | Is the action pending? |
| ------------------------------------------- | ------------------------------------- | -------------------------------------------------- | ---------------------- |
| Type Daniel                                 | Yes                                   | Yes                                                | No                     |
| Restore Alex                                | Yes                                   | No                                                 | No                     |
| Submit Daniel and wait                      | No                                    | Yes                                                | Yes                    |
| The write fails                             | No                                    | Yes                                                | No                     |
| Retry succeeds and the saved name is Daniel | No                                    | No                                                 | No                     |

The current `editing` flag clears stale feedback. A rejected draft can become the field's
`defaultValue` while the saved name is still Alex. Comparing the field to that default would
silently lose the warning. Keep the warning until the edit is reverted or the save is confirmed.

#### Display-name experiment

In a disposable production build based on `9f279ac`, three versions used the same Server Action,
mock sign-in and PostgreSQL database. Chromium, Firefox and WebKit preserved a draft after
validation and a denied write. A successful retry displayed the server's trimmed value. All three
kept a different local draft during a
[router refresh](https://nextjs.org/docs/app/api-reference/functions/use-router).

| Version                                 | What it taught us                                                                                                                                                                                |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Current uncontrolled field              | Editing stays true after reverting. The form has no unsaved-change signal.                                                                                                                       |
| Controlled text with a local draft      | Comparing the visible text with the saved name works during submission. Keeping a copy after reverting can hide a later server update.                                                           |
| Uncontrolled field with a separate flag | An edit handler can compare text with the saved name. Resets and refreshed props also need reconciliation. In WebKit the flag briefly stayed true after a successful retry until the effect ran. |

Try the decisive case. Restore the saved value, change the name elsewhere and refresh the page
through the router. The original field and both initial prototypes kept the old text. A revised
controlled prototype released the local draft on revert, followed the refreshed name and stayed
clean in all three browsers.

The prototype used `null` to mean "follow the saved name" while editing. An empty string still means
the visitor deliberately cleared the input. The input always receives a string.

```tsx
const [draft, setDraft] = useState<string | null>(null);
const value = editing ? (draft ?? name) : (result?.draft ?? name);
const isDirty = value !== name;
```

On change, enter editing mode and store `null` when the text matches `name`. Keep the draft during
submission. On the form reset after the Action returns, clear the local edit so the rejected draft
or the newly saved name appears. The prototype compared exact text and left trimming to the server.
Check focus, submission before hydration and account changes before adopting this approach. Decide
how to surface a conflicting server change while a genuine draft is open.

### How should navigation share the warning?

Compare the profile with the admin name and ban fields. Track changes per form. Saving a name must
leave an edited ban reason or duration protected. After a stale moderation response replaces an
outdated draft, compare the visible fields with the new server values. Keep confirmations, session
selections, invitations and one-time codes out of draft storage.

- For a full-page language switch, a typed URL, reload or tab close, attach
  [`beforeunload`](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event) only
  while edits are unsaved. The browser controls the wording and may skip the warning on mobile.
- For client-side links, evaluate
  [`onNavigate` and React Context](https://nextjs.org/docs/app/api-reference/components/link#blocking-navigation).
  Share which forms have unsaved edits with the nearby links that need this information. Keep field
  values with their owners. Remove a form's warning when it unmounts. Check that opening a new tab
  and following an anchor on the same page leave the editor alone.
- Test Cancel and Leave, successful and rejected saves, sign-out, session replacement and expired
  access. A full-page redirect after sign-out can also trigger a warning. Avoid trapping someone on
  a stale account page or carrying a draft into another account.
- Test Back and Forward separately. Same-document history changes can bypass both warnings. For long
  edits, plan [private draft recovery](tasks.md#4-save-private-drafts). Next.js
  [Draft Mode](tasks.md#when-would-nextjs-draft-mode-help) serves a different purpose.

In a separate disposable language-switch experiment on `8534b53`, canceling the browser's full-page
warning preserved the draft, URL and language preference in Chromium, Firefox and WebKit. With
next-intl 4.17.5, the [locale link](https://next-intl.dev/docs/routing/navigation) wrote the cookie
before `onNavigate` could cancel. Stopping the click during capture protected the cookie, but Back
and Forward still bypassed the client-side warning. Keep the native language link. Recheck this
behavior if the navigation implementation changes.

## What changes with a component library?

Start with native controls and React Actions. A component library can change who owns a field. In
the [optional Astryx comparison](../09-roadmap.md#optional-astryx-comparison), try its controlled
text input on the display-name form. Preserve the Server Action, validation rules, localized
feedback and recovery behavior. Compare the amount of state required and what works before
hydration. Let each implementation use its natural field API.

Continue with the [planned task examples](tasks.md).
