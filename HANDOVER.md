# Lapel 0.1.0 first-release handover

Signed by Codex, 27 December 2026 UTC.

**Lapel 0.1.0 is not ready to release yet.** The whole job has worked on pre-release builds on one computer. Three problems found in first use have since been changed in the source, and the runs must be repeated on the release build.

[CONTRACT.md](CONTRACT.md) holds the requirements, their acceptance points and their status. This page holds the release decision and the dated runs behind it.

## Purpose and minimum outcome

A business asks one person how a prepared email or social post sounds, and gets an answer tied to those exact words. The first release must let an owner do these things in their own copy.

1. Submit a message by hand or through an agent, read it, and approve or return it. This is `LAPEL-REVIEW-001` and `LAPEL-READ-001`.
2. Invite another eligible adult, share only chosen drafts and end that access. This is `LAPEL-SHARE-001`.
3. Check that an approval still stands before the text is used, and record what happened. This is `LAPEL-USE-001` and `LAPEL-AGENT-001`.

Core has 0 of 4 clauses done and the full target has 0 of 5. All five are partial.

## Needed before release

| Item | Clause | State on 27 December 2026 |
| --- | --- | --- |
| Sharing while no reviewer is active is refused with a next step | `LAPEL-SHARE-001` point 5 | Changed in the source. Not yet run in the assembled product, from the page or from an agent. |
| The last decision never appears beside the next draft | `LAPEL-READ-001` point 5 | Changed in the source. Not yet run again in a browser. |
| An owner is told when a draft they have open was already decided | `LAPEL-READ-001` point 5 | Changed in the source. Not yet run again in a browser. |
| Both public review tests pass on the release build | All | Pending |
| The refusals and expiry marked below are repeated on the release build | `LAPEL-REVIEW-001`, `LAPEL-USE-001` | Pending |
| The repository's Verify workflow passes on the exact release commit | All | Pending |

## Runs so far

All of these ran on 27 December 2026 with made-up messages, people and businesses. They used pre-release builds of 0.1.0 from before the three changes above. Nothing was deployed, and no message or invitation was sent to anyone.

| Run | What it used | Result |
| --- | --- | --- |
| Agent journey, `tests/door/agent.test.mjs` | The built Worker with a local database | 1 of 1 passed on Node 22.23.2 |
| Shared agent checks | The built Worker's `/mcp` address | 931 of 931 passed on Node 22.23.2 |
| Revisions, decisions and outcomes | The built Worker, through the owner's web routes and agent grants | 1 of 1 passed. This test is not in the repository. |
| Two separate businesses | Two fresh installations and five drafts from test sources | Passed. Each draft was returned, replaced and approved, then held by its source's own rule. |
| Invited reviewer with mail off | A local Worker | 1 of 1 passed. The reviewer saw the shared draft alone and had no owner or agent controls. |
| Invitations and access | Lapel's people code and local accounts, with the mail provider's answers supplied by the test | 21 of 21 passed |
| First use | `rer dev` in two browsers, one at 1440 by 900 and one emulating a 390 by 844 phone | A return, a rewrite and a fresh approval were completed. The three problems above were found. |

The shared agent checks cover access, policy, Pause and audit for any Lapel agent. They say nothing about whether a tone review is good. They did not try a sponsor whose account is inactive.

`tests/door/people.test.mjs` is newer than these runs and has no recorded result yet.

## Coverage by acceptance point

Shown means a run above did it in the running product. It describes the earlier builds and does not make a clause done.

| Clause | Shown on a pre-release build | Not shown yet |
| --- | --- | --- |
| `LAPEL-REVIEW-001` | Points 1 to 4 | Nothing beyond the release build |
| `LAPEL-READ-001` | Points 1 to 3. For point 4, withdrawn and expired drafts. | Deciding a replaced draft, and point 5 |
| `LAPEL-SHARE-001` | The first half of point 1, point 2, and the link in point 4 when mail is off | A reviewer trying to decide an owner-only draft, removal and leaving in the assembled product, a provider refusing an email there, and point 5 |
| `LAPEL-USE-001` | Points 1 to 4 | Nothing beyond the release build |
| `LAPEL-AGENT-001` | Points 1 to 3. For point 4, a refused submission and the short receipt. | Withdrawal and outcomes with only the reading scope, and point 5 for an inactive owner |

## Repeat the checks

Use a clean checkout with Node 22.20.0 and pnpm 10.12.4. The tests create their own local installation and remove it.

```sh
pnpm install --frozen-lockfile
pnpm run build
node --test tests/door/agent.test.mjs
node --test tests/door/people.test.mjs
node node_modules/@runeditrun/rer/cli/agent-door.mjs .
```

Then use a local copy for what those tests do not cover. [Run Lapel locally](RUN-LOCALLY.md) explains how to open it as someone else.

1. Before inviting anyone, choose **Share with active reviewers** under **Add message**. The page should say that nobody is active, offer an invitation and keep the text you typed. Have an agent submit the same choice through `lapel.submit`. It should be refused, and **History** should gain nothing.
2. Invite a reviewer and accept as that person. Share two messages. Decide the first on a phone-sized screen and check that the second opens with no earlier decision beside it.
3. Leave a shared draft open as the owner and switch that browser to another tab. Return the draft as the reviewer, then switch the owner back. The page should say that the message is no longer waiting and show it under **Returned for revision**.
4. Submit an email with no subject, the same revision with other words, a rewrite that names an older review, and an expiry in the past. Each should be refused with a reason.
5. Approve a draft with an expiry a few minutes away and check it again afterwards. It should read Expired and keep its decision.
6. Record an approved draft as `used`, then try to record it as `held`. The second report should be refused.

## Not covered by any run

- A physical phone, a real invitation email, a hosted copy with real sign-in, and a real message sent after a check. These are the four rows in the [Field proof register](CONTRACT.md#field-proof-register). They do not stop a clause from being done.
- Accessibility has had checks of keyboard use, zoom and narrow screens, using supplied answers in place of a server. There has been no WCAG audit.
- Speed, load and running cost have not been measured.

## Wider requirements that stay open

These are outside the minimum outcome above. They stay open and are not waived.

- There is no control to delete a stored draft or decision, which `BASE-DATA-003` in [BASELINE.md](BASELINE.md) requires.
- `rer` can back up and restore a local copy, but it cannot restore a hosted one. See [Hosted data](OPERATIONS.md#hosted-data).
- Agents get no events, so they must check status.
- The business checks who is eligible to review, what may be shared and which laws apply. Lapel does not check these and makes no legal claim. No relationship to the owner gives someone access.

## Decision rule

Release 0.1.0 when every row under **Needed before release** has passed on the exact release build. Then record the dated results here, update each clause's status from what those runs showed, and regenerate the contract documents.

```sh
node src/base/contract-docs.mjs write
node src/base/contract-docs.mjs check
```

If a row fails, the release waits and the clause stays partial. A successful build, publication or deployment does not count as proof of a clause.
