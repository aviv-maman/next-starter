# Before the scaffold

These are paper walkthroughs of the future app. They define observable examples for later
PostgreSQL and browser tests. They grant no real account access. The owner asked to complete the
review independently and reach the reset. Extra implementation details remain documented defaults.

Use [the architecture](01-architecture.md), [tables](03-database.md) and
[identity rules](04-authentication.md) as the contracts. Read each example once as the person using
the screen, then follow the committed changes. All names and records are synthetic.

## 0A. One invitation and two tabs

**At the screen.** Dana opens an invitation for `dana@example.test` in Hebrew, selects GitHub and
proves control of that inbox. After successful registration Dana sees a private empty list. The
application does not turn inbox sign-in on just because the address was verified.

| Moment           | Reads and writes                                                                                                                                                                                                                                          | Visible outcome                                                                                              |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Open the link    | Read the pending invitation. Check expiry, mode and destination. Bind the browser and remove the token from the URL. The invitation remains unused.                                                                                                       | Localized confirmation screen. A mail scanner visiting the link cannot register.                             |
| Choose GitHub    | Store the initial provider request in `verifications`. Return the registered provider URL.                                                                                                                                                                | The browser leaves the app. There is no account session.                                                     |
| Return           | Consume the matching callback state once. Fetch the synthetic identity outside the transaction. Read `social_accounts` by provider and subject. For the new subject save inbox proof and queue delivery in one commit.                                    | Ask for the code. No private content or provider token reaches the page.                                     |
| Confirm contact  | Recheck the browser, code, normalized address, registration policy, invitation and unclaimed identity under the database lock order. Spend the proof and invitation and create the user, social link, recovery material, activity and session atomically. | Set the session cookie after commit. Display the new recovery codes once. Continue to the local destination. |
| Return next week | Use the same provider subject to identify the same person. Check current eligibility and the enrolled factor before issuing a new session.                                                                                                                | A returning user consumes no invitation. A new provider email cannot silently change the saved contact.      |

**Second tab.** Submit the two confirmations concurrently. One transaction commits. The second
rechecks the invitation and proof after waiting, returns a restart message and issues no cookie.
A losing tab cannot erase a valid cookie set by the winner. Count one account, one provider
identity and one invitation redemption. If the first insert fails, roll back the redemption and
completion proof. Already spent provider state stays spent. The queued mail worker runs after commit.

**Design consequence.** GitHub is the first provider. Milestone 9 requires inbox confirmation,
a worker, outbox and throttling. Milestone 12 adds email as an independent login choice.

## 0B. First private task and a repeated submit

Dana sees an empty list. The server renders a new creation ID and the public reference of this
session. Dana types “Buy milk” and submits twice after the first response disappears.

1. Resolve the active session, compare the rendering reference and derive Dana's ID on the server.
   Validate the title. The form supplies no trusted owner. Check the same session inside the write.
2. Write one active `tasks` row with Dana's ID, creation ID and initial revision. On retry with the
   same creation ID and same submitted values, return the saved result. A different title using that
   ID conflicts. Another intentional creation with the same text has a fresh ID.
3. Refresh the owner-scoped list after commit. Use the stable order from the task index and return a
   new creation ID. Dana reloads and sees one saved task. The list and counter agree.
4. Lee visits the detail URL and sees the same result as an unknown task. Lee's list is empty.
   A tab that rendered under Dana and now sends Lee's cookie cannot save the pending form.

**Acceptance** — reload both lists, inspect the owner and count, then repeat with a failed insert.
No partial task appears on failure. Test a lost response separately from a rejected write.

## 0C. Two edits at revision 3

Dana opens the same task in two tabs. A edits the title to “Buy milk and bread”. B changes it
to “Buy oat milk”. Both submit against revision 3.

1. A commits the owner-scoped update and receives revision 4. B's conditional update matches zero
   rows. Read the latest safe version for the same owner. Preserve B's unsaved text and focus.
2. B sees the stored version beside the draft and can discard the draft or explicitly resubmit
   against revision 4. A confirmed new submission advances to 5. Refreshing or retrying the stale
   request alone never changes the stored value.
3. Repeat with deletion in A and completion in B. After deletion B cannot recreate the row with an
   edit. When the session changed, clear the private draft instead of showing a comparison.

**Acceptance** — one winner per revision. Restore focus or move to the next valid control. Check the
active filter, announcements and RTL while the row moves out of view.

## 0D. Contact ownership changes during verification

Dana has two linked providers and email login disabled. She proves fresh identity and confirms
the original inbox followed by the destination. Preserve both subjects and her disabled preference.
The original session must still belong to Dana when she commits the change.

| Timing                                                            | Expected outcome                                                                                                      |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Proof issued before the destination is claimed                    | That proof can only create the original registration if the address is still free. It can never select Dana.          |
| Address change wins before a successful final proof               | The earlier proof is inactive. A late completion creates no session for the new owner.                                |
| Sign-in wins before the address changes                           | Finish only for the bound owner. The change invalidates conflicting work and revokes other sessions.                  |
| Incorrect guess overlaps cleanup                                  | Decrement only the live generation. A failed attempt cannot recreate a retired proof.                                 |
| Primary step finishes before the address or linked method changes | Reject the outdated pending factor. Never select a new account on factor completion.                                  |
| Security history or mail queuing fails                            | The change rolls back. Keep the old address and retryable confirmation. No success notice or activity entry survives. |

Run the [two-connection regression](09-roadmap.md#ownership-regression) when storage exists. Repeat
with a previously occupied address and email-first registration. Check the resulting session owner,
proof count and notification recipients independently of what the screen says.

## 0E. Recovery paths and deletion

Dana has two linked providers, an enrolled authenticator and one private task.

- **One linked method lost.** Use the other primary and the factor. Remove or replace the missing
  method after fresh proof. Prevent removal of the last available primary under the user lock.
- **Primary lost.** Use the primary recovery material, replacement inbox and enrolled second step.
  Permit replacement only. Rotate codes and revoke prior sessions. A lost authenticator instead
  requires a functioning primary and a factor backup code. One backup cannot serve both purposes.
- **Both proofs lost.** Deny account takeover through support. An administrator can moderate access
  without reading tasks, overriding identity checks or bypassing another person's second factor.
- **Deletion.** Require fresh authentication, the enrolled factor and explicit confirmation. Recheck
  the same session. Delete the owner and private data, invalidate pending requests and queue the
  independent deletion receipt. An operator must preserve the final active administrator.
  Clear the cookie only after commit. A failed write leaves the account usable.

**Acceptance** — verify each code can be redeemed once. Inspect task, method, session, preference,
factor and personal event removal. Check the [retention rules](03-database.md) against the independent
audit history and the bounded deletion receipt. Signing in later cannot revive a deleted list.

## Outcome

These five cases establish the target through the planned migrations. The review found two
dependencies to introduce before their full screens exist. Contact delivery starts with GitHub and
revision enforcement starts with the first write. Re-run the examples as executable cases in their
own milestones. Production identity review and browser measurements require separate evidence.
