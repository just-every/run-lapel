# Lapel 0.1.7 · Know which business and which version

Prepared by the Run Edit Run fleet, 29 December 2026 UTC.

**New drafts and rewrites start with just the owner.** An owner and an invited reader can make the decision locally. Each business needs to establish the right to share, a working sign-in route, its own source tools and its own permission to use the result. The [contract](CONTRACT.md) records the product target and remaining field work. An approval only covers the tone of one revision.

## Two businesses, one replaced approval

Two fictional workshops queued the same words in one browser. The comedy workshop approved them. The tutoring workshop returned them, with a note finished after a tab switch. The business name was beside the choices each time. While its owner rewrote another post, a return for that post appeared above the draft with the selected words still selected. A return for a second post with the same opening never appeared there.

An approved post was then replaced while History stayed open. On 0.1.6 the old entry still opened as Approved. On 0.1.7 it opened as Replaced with a past decision, and showed no decision while the check was slow or had failed. The replacement may be on another page or outside the chosen status, so look under **All messages**.

These checks ran at 320, 390 and 1440 pixels in desktop Chromium with fictional roles and mail off. A late return is checked for when you come back to the tab, not while you keep typing. Lapel cannot see an edit made in the source app.

## Same joke, different readers

Two fictional emails used the same joke. One was for a friend and the other for someone attending a funeral. The first tone approval stayed with the friend’s email. On the second email, the reader typed “Un.”, moved back one character, switched tabs and typed “kind” on returning. The writer received “Unkind.” for that review alone. A deliberate move to **Cancel** also survived a queue check.

The [reader tests](tests/door/reader.test.mjs) cover a skip, a return and a tab switch in Chromium. The message number helps during one visit. Match the permanent review ID, revision and audience in **History** before acting. These scripted choices in a phone-sized browser cannot establish how someone would judge the words on a real phone.

## Coming back to the last line

A joke between friends can sound very different in a first reply to a customer who has just suffered a loss. When the original audience scrolls out of view, look beside the tone choices or your return note. Open a long description to read the whole situation. Copy unfinished text before reloading.

The long-message test uses fictional messages in desktop Chromium at phone and laptop widths. It simulates a focus event to check that the note and audience survive a queue refresh.

## One post for two audiences

Two fictional cycling posts had identical wording. One was for weekend racers and one was for people learning to ride. The owner picked the learners’ return by its audience and opened the matching note and review ID. The rewrite started private. A second window could no longer revise the replaced draft. The racers’ return and a waiting post stayed untouched.

These local Chromium checks ran at 320, 390 and 1440 pixels on 28 December. When only the audience changed, the old card closed on refocus and the server refused a late decision. On narrow screens the reader could check the new audience again below the long post. The checks used a desktop browser and fictional readers. They did not cover a physical phone or a hosted upgrade.

Before editing, recover the feedback for the exact revision in [History](README.md#find-a-returned-message). If an earlier answer is incomplete, keep the draft on hold and get the current decision. The reader judges tone. The writer checks each claim against its evidence and the business decides who may see the draft. The original tool still needs any required editorial approval and separate authority to send or publish. [Update](OPERATIONS.md#update) covers earlier versions and how to go back.

## Two readers and one message

A second reader returned a fictional email while its owner was writing. On returning to the tab, the owner could copy their unfinished note and see the other reader’s decision on the right email. A second email with the same subject remained undecided. The same check with an approval gave the owner a different result. We repeated the exercise at 390 and 1440 pixels in desktop Chromium.

Lapel checks on window focus and when a hidden page becomes visible. A window left in front can still show an old view. Use **Refresh** in History to check again. The saved decision wins. There is no background delivery.

## Reading a return during a busy shift

In two local sessions an invited reader sent back a message while the owner was writing a note on another draft. The owner refocused the window, opened the feedback and kept the unfinished note. Two identical subjects with different source items and revisions matched their History entries on 320, 390, 1360 and 1440 pixel views, with and without other work waiting. A rewrite in Lapel went back to the owner for a fresh decision.

A first-time owner followed the revision link while typing a note for another message and lost that note. The revised app asks before discarding the note or changed form. Cancel kept the text on the revision link, the home link and browser Back in a local Chromium run. No prompt appeared after submission or after reverting the edits. A completed revision showed that either the owner or the chosen reader could decide. Unsubmitted text lives only in the form. A browser can suppress its own warning when leaving the page.

These checks used fictional drafts in a desktop browser, including narrow views. They did not test a physical phone, a hosted installation or sending. There is no new migration from 0.1.1.

## Choosing one reviewer

The owner chose between two active reviewers with the same name, using their different addresses. Only the chosen person and the owner could see the draft. That reader returned it as unprofessional. The owner revised it, explicitly selected the same reader and received an approval of the new text. A later invitation opened neither version. An earlier invitation could not be reused after removal. The owner could still answer a named draft.

This local run used the app on desktop and a phone-sized browser, test people and mail disabled. The emitted Worker checks in `tests/door/people.test.mjs` cover the named choice through the agent and owner routes. The earlier Worker refused an unsupported named submission. It did not share the text with everyone.

The 0.1.0 store kept four review records and six reader assignments after the new migration. Both the earlier and updated local archives restored the same owner history in fresh stores. A new invitation did not pick up old work. See [Update](OPERATIONS.md#update) before applying the migration.

## Earlier checks

These checks used fictional people and messages. No outreach was sent. The integrated code at `503dfe124de7` ran with Node 22.20.0 and the pinned CLI. A subsequent change makes the runtime check use an isolated copy of the emitted Worker so its temporary files stay out of the distributable. It does not change the Worker.

| Journey | Observed on 27 December |
| --- | --- |
| `LAPEL-REVIEW-001` | An email reached the owner with its exact text. Missing subjects, different content under an existing revision, obsolete predecessors and past deadlines were refused. A repeat kept its ID. The default deadline was 72 hours. |
| `LAPEL-READ-001` | A desktop owner and emulated phone reviewer returned a draft, revised and approved it. A new message opened cleanly. Skipping the first of two messages left it waiting, the second could be approved and the first reopened. The owner's window read the return on focus. The headless test supplied the focus event. A separate unchanged tab learned of a competing decision on the next tap. |
| `LAPEL-SHARE-001` | With mail off, the owner got a one-use invitation link. An active reader saw shared work only. A later joiner could not pick up earlier messages. Leaving, removal and a fresh invitation did not revive earlier assignments. The page, owner route and agent all refused sharing without an active reviewer. The page kept the draft when the last reviewer left during composition. |
| `LAPEL-USE-001` | Concurrent opposite decisions gave one winner. Changing the text of a post, reply or direct message required a new decision. Withdrawn, replaced and expired work could not be decided. An approval expired without losing its record. A reported use stood after late reports of a hold and an unknown result. |
| `LAPEL-AGENT-001` | An agent proposed exact text, got a human return and the wording note without the person's identity, submitted the correction and read its approval. Read-only grants could not submit, withdraw or report. An approval for a tool call did not decide tone. A separate two-business exercise with a development version of Business used five source examples. Stop in one installation did not stop the other. |
| Local recovery | Four decisions and drafts, including history and links between revisions, survived local export and import. Former readers had no access. A new invitation opened only new work. The owner needed the original address. |

## Repeat

Use a clean checkout. The route tests create and close their own installations.

```sh
pnpm install --frozen-lockfile
pnpm run build
pnpm run test:reviews
pnpm run test:runtime
pnpm run build --site
pnpm run check:deployment-spec
node scripts/delivery/base/cli.mjs artifact --config packaging.json
```

Use [Run locally](RUN-LOCALLY.md) to open a separate owner and reviewer in different browser profiles. Make an owner-only post and a shared one. Check that the first is absent from the reader's queue. Return the shared message with a note. Revise it from the owner's desk and select sharing again. Approve that version, open another and check that its decision is blank. Leave as the reviewer while the owner has a shared submission open. Try to submit and confirm that the text stays editable. Check the [agent route](docs/routing.md) with the business's own policy before relying on an integration.

## Release and adoption

Use [Verify](VERIFY-WORKFLOW.md) and the release record for the exact revision. A packaged Worker is not a hosted installation. Check the installation and mail delivery separately. Use [Operations](OPERATIONS.md) for recovery. A business that requires deletion of individual records or hosted archive import must resolve the limits in the contract before storing those records. Physical devices, real mail, real publication and the outcome of any business activity remain outside the local evidence.
