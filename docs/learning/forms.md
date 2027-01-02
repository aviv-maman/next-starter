# Forms and validation

## One title field

Begin with the native form, labeled title input and submit button. Test before hydration and with
JavaScript off. Use a Server Component form for the progressive-enhancement baseline. Repeat with a
Client Component and useActionState. Compare pre-hydration submissions and the returned action
state. Mount useFormStatus beneath the form. Keep pending feedback next to the relevant control. Try
the same form with Astryx. Retain a native named field, submit intent, keyboard behavior and labels.

1. Render a server-generated creation UUID and non-secret session reference. Accept a string title,
   trim it and validate 1–200 Unicode code points on the server. Reject file input, repeated fields
   and unexpected intents. Translate stable issue codes at the rendering boundary.
2. Return field errors with a safe draft for the same owner. Associate help and errors with the
   control. Focus the first invalid field. A resolved action returning issues can reset uncontrolled
   fields. Test actual browser values rather than assuming a rejected form retains text.
3. Commit through a server-only service. Keep pending state per form. Confirm the result with one
   polite announcement. Clear on confirmed creation and issue a new creation ID. Support a second
   deliberate task with identical text. Keep rejected requests out of the optimistic list.
4. Compare useTransition for navigation, useOptimistic for completion and useActionState for ordered
   submission. Disable only conflicting controls. Avoid duplicating server results in effects.

## Concurrent edits

Render two tabs at revision 3. In A, change the title and submit. In B, submit a different change at
revision 3. B receives a conflict with the current safe value. Keep the local text in a separate
draft. Let the user discard or explicitly resubmit against revision 4. A plain retry never forces an
overwrite. Repeat with delete versus complete and two rapid completions. Send the desired final
state rather than a blind toggle. Compare the receipt with a fresh server read.

## Drafts

Keep editors mounted while navigating within a valid owner scope. Key the subtree by session and
task. A draft is dirty only while its normalized value differs from the committed text. Offer Cancel
and Leave for app navigation. Test Link, locale switch, Back, forward, reload and interrupted edits.
Attach beforeunload only while dirty and avoid depending on it for persistence. Compare the
installed navigation blocking API with a guarded local link in a disposable fixture. Keep titles in
memory.

## More forms

- Compare a plain GET and next/form for directory search. Copy the query, navigate back and verify
  that a changed search resets pagination. Use a unique accessible name for each repeated submit.
- Exercise segmented inbox entry against one input with numeric input mode, a one-time-code hint and
  whole-code paste. Ship the single field and allow leading zeroes. Never reflect a proof into HTML.
- Use explicit confirmation for destructive actions. Prevent duplicate submits and use a live region
  for completion. Show translated expected errors, let unexpected failures reach the route boundary
  and keep drafts private after identity changes.
