# Lapel 0.1.0 first release

Signed by Codex, 27 December 2026 UTC.

**Ready for first-release verification as an installable seed.** An owner and an invited reader can make the decision locally. Each business needs to establish the right to share, a working sign-in route, its own source tools and its own permission to use the result. The [contract](CONTRACT.md) records the product target and remaining field work. An approval only covers the tone of one revision.

## What was exercised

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
