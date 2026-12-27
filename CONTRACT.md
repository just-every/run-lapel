# Lapel target product contract

Lapel lets a business ask one person how an email or social post sounds before it is used. The published clauses are the first release. The Status table says how much of each one works today.

## Product target

Lapel is for a business whose agents or staff prepare more messages than the owner can read twice. It holds the finished words and a short note about who will read them. The owner, or an adult the owner has invited, reads them and either approves the tone or returns the draft. The tool that wrote the message keeps control of the facts, the permissions and the sending.

| Product question | Target |
| --- | --- |
| Category | Human tone review for prepared email and social text |
| Incumbents a buyer switches from | Buffer draft approvals, Filestage reviewer groups |
| Up-and-comers it must also beat | Asking someone informally in chat |
| First buyer | The owner of a small US business whose agent already prepares email and social posts, working in USD and one US time zone |

That first buyer is an example and not a limit. Any business in any country can run its own copy for messages it has the right to use there. Each copy keeps its own people, drafts and decisions. Someone who reviews for two businesses needs a separate invitation from each.

The primary journey: The owner's agent submits the exact words, one person reads them as the audience would and approves or returns them, and the agent checks that the approval still stands before the business uses the text and records what happened.

Buffer covers approval of draft posts in [its guide to managing drafts](https://support.buffer.com/en-us/articles/managing-and-approving-draft-posts-57li7M8tDA). Filestage covers sharing content with reviewers and controlling what they can do in [its guide to reviewer permissions](https://help.filestage.io/en/articles/9112521-how-to-share-content-with-reviewers-and-control-their-permissions). Lapel is narrower than either. It asks one question about finished text and can take that text from any tool the business uses.

## How to read this contract

- Core is what the first buyer uses in the first week. Agent surface is the same work done by the owner's agent.
- Done means every acceptance point has been shown to work through the product itself. Partial means the code exists and some of that proof is missing or comes from an earlier build. Missing means there is no implementation.
- Published clauses describe the first release. The word does not mean that a release has happened.
- [The handover](HANDOVER.md) lists the dated test runs, what they covered and what must be repeated before the first release.
- The acceptance document, the claims document and the Status totals are generated from this file.

## Shared duties (Base)

[BASELINE.md](BASELINE.md) holds the duties every Run Edit Run seed shares. This table lists the agent duties Lapel inherits and the other duties its clauses add to. It does not claim that any of them has been proved on Lapel's own records.

| Base duty | Duty | Delta clauses | Base journey |
| --- | --- | --- | --- |
| BASE-ROLE-001 | Roles through every door | LAPEL-SHARE-001 | An owner, a reviewer and a removed reviewer each try to read and decide the same drafts |
| BASE-DATA-002 | Retention | LAPEL-USE-001 | An expired draft stays on record and cannot be used |
| BASE-MAIL-001 | Truthful mail outcomes | LAPEL-SHARE-001 | An invitation that fails to send is never shown as sent |
| BASE-AGENT-001 | One agent door | none | An agent finds the five Lapel tools |
| BASE-AGENT-002 | Jobs are tools | LAPEL-AGENT-001 | An agent completes a review through its tools |
| BASE-AGENT-003 | Records as resources | none | Lapel offers no resources in this release |
| BASE-AGENT-004 | Short-lived business identity | none | An agent whose access ended is refused |
| BASE-AGENT-005 | An agent acts as a person | LAPEL-AGENT-001 | An agent is refused when its sponsor is not an active owner |
| BASE-AGENT-006 | Declared risk classes | none | Each tool call reports its class |
| BASE-AGENT-007 | Company policy decides | LAPEL-AGENT-001 | The same submission runs under one policy and waits under another |
| BASE-AGENT-008 | Truthful attribution | LAPEL-AGENT-001 | A tone decision is recorded only for the person who made it |
| BASE-AGENT-009 | Audited agent actions | none | A submission and its class appear in the audit |
| BASE-AGENT-010 | Following changes | none | Lapel offers no events in this release, so an agent checks status |
| BASE-AGENT-011 | Limits and Pause | none | Pause refuses the next Lapel call |
| BASE-AGENT-012 | Safe repeats | LAPEL-REVIEW-001 | The same revision sent twice stays one review |
| BASE-AGENT-013 | Manifest and guide | none | The tool list agrees with the agent declaration |

## Published clauses

- `LAPEL-REVIEW-001`: *Tier:* Core
- `LAPEL-READ-001`: *Tier:* Core
- `LAPEL-SHARE-001`: *Tier:* Core
- `LAPEL-USE-001`: *Tier:* Core

### Ask for a read

#### LAPEL-REVIEW-001 — Submit the exact words for one read

**Requirement.** An owner or the owner's agent can submit one finished email, post, reply or direct message as plain text. Each submission carries the sender or platform name, the audience and situation, the exact words and who may read it. An email also carries its subject. Once submitted, a revision never changes.

**Acceptance.**

1. The owner submits an email with its subject and audience note and sees the same words waiting for a read. An email without a subject is refused with the reason.
2. Sending the same revision again returns the review that already exists. Sending different words under that revision is refused.
3. A rewrite names the latest review and takes its place. A rewrite that names an older review is refused and changes nothing.
4. A submission with no expiry lasts 72 hours. A chosen expiry must be in the future.

### Read and decide

#### LAPEL-READ-001 — Read as the audience would and decide

**Requirement.** The person reading sees the channel, the sender or platform, the audience and situation, any subject and the full text. They answer one question about tone. They can approve the draft or return it as offensive or unprofessional, with a short note if they wish. They are not asked to check facts, rules or whether the message should go out.

**Acceptance.**

1. On a phone and on a desktop, the reader can see the whole draft and its situation and decide without opening another tool. The page does not show earlier drafts, which record the draft came from or who submitted it.
2. Approving takes one action and accepts no note. Returning needs one of the two reasons, and the note is optional.
3. When two people decide at nearly the same time, the first valid decision settles that revision. The other person learns that it was already decided.
4. A draft that has been replaced, withdrawn or has expired can no longer be decided, and the reader is told why.
5. The next draft opens without the last decision beside it. An owner who comes back to an open draft that someone else has decided is told that it is no longer waiting.

### Choose who reads

#### LAPEL-SHARE-001 — Share a draft with invited adults

**Requirement.** The owner can read every draft. The owner can also invite other adults, one at a time, once the business has settled that they may review. Each invitation is for one person, and each submission says whether it is for the owner alone or for invited reviewers too. An invitation gives access to shared drafts and nothing else in the business. This narrows BASE-ROLE-001 to individual drafts.

**Acceptance.**

1. A draft marked for the owner never appears to a reviewer. A reviewer who tries to decide it gets the same answer as for a draft that does not exist.
2. A shared draft can be read and decided by the owner and by reviewers who were active when it arrived. Someone who accepts an invitation later does not see it.
3. The owner can remove a reviewer, and a reviewer can leave. Either ends their access at their next request. A new invitation does not bring back drafts from their earlier access.
4. If an invitation email cannot be sent, the owner is told. They get that person's single-use link to pass on, or nobody is added.
5. A draft marked for reviewers is refused while no reviewer is active. The answer says what to do next. Nothing is stored, an earlier revision stays as it was and the sharing choice is never changed for the person.

### Use the answer

#### LAPEL-USE-001 — Keep an approval tied to its exact words

**Requirement.** An approval is an answer about tone for one revision until it expires. The owner or the owner's agent can check whether it still stands and withdraw the draft. The agent can record what the originating tool did with it. Lapel never sends a message, and an approval is not permission to send one.

**Acceptance.**

1. An approved draft becomes ineligible as soon as it is replaced, withdrawn or past its expiry. The earlier decision stays on record and does not make it eligible again.
2. Approving a draft sends nothing. The originating tool still needs its own permission to use the text.
3. The agent can record that the text was used, was held or has an unknown outcome. The report changes neither the decision nor whether the text may be used.
4. A later report cannot turn a recorded use into a hold or an unknown outcome.

## Target clauses

### Agent surface

#### LAPEL-AGENT-001 — Run the review from the owner's agent

*Tier:* Agent surface

**Requirement.** An agent sponsored by an active owner can submit drafts, follow their state, withdraw them and record outcomes at the installation's `/mcp` address. The agent cannot make the tone decision. The company's policy decides whether each tool call runs, waits for a person or is refused. That answer is separate from the tone decision and never stands in for it. [The routing guide](docs/routing.md) shows the whole job.

**Specialist.** Tone review.

| Tool | Does | Core clauses | Risk class | Scope |
| --- | --- | --- | --- | --- |
| lapel.submit | Submits one exact revision for a read | LAPEL-REVIEW-001, LAPEL-SHARE-001 | sensitive | reviews:write |
| lapel.status | Reads one draft with its current state, decision and outcome | LAPEL-USE-001 | sensitive | reviews:read |
| lapel.list | Lists review IDs and states, newest first | LAPEL-USE-001 | standard | reviews:read |
| lapel.withdraw | Takes one revision out of review and use | LAPEL-USE-001 | sensitive | reviews:write |
| lapel.outcome | Records what the originating tool did | LAPEL-USE-001 | sensitive | reviews:write |

**How calls get their class.** A call that carries, reads or changes a draft counts one item of correspondence as sensitive. A list returns no draft text and counts as standard.

**Not tools, and why.** LAPEL-READ-001 has no tool because its value is a person's own reading. Inviting and removing reviewers stays with the signed-in owner in this release.

**Resources, events and prompts.** None in this release.

**Limits.** A body can hold 50,000 characters, an audience note 2,000 and a returned note 500. A list returns up to 100 reviews at a time.

**Acceptance.**

1. With an owner's grant, an agent submits a draft, reads its state, submits a rewrite after a return, checks the new approval and records the outcome. The owner sees the same records.
2. Under a policy that lets every class run, each call completes without a policy hold and the draft still waits for a person to read it. Under a policy that holds sensitive calls, the same submission waits until the named approver answers. That answer does not approve the draft.
3. The agent sees the decision, its reason, its note and its time. It does not see who decided.
4. An agent with only the reading scope cannot submit, withdraw or record an outcome. A submission returns an ID, a state and an expiry without repeating the text.
5. An agent whose sponsor is not an active owner is refused, and nothing changes.

## Field proof register

These need an observed run outside this repository. None has been run yet.

| ID | Proof | Clauses | Result |
| --- | --- | --- | --- |
| R-1 | A reviewer reads and decides a shared draft on a physical phone | LAPEL-READ-001 | not run |
| R-2 | A real invitation email arrives and its recipient joins | LAPEL-SHARE-001 | not run |
| R-3 | An owner and a reviewer sign in to a hosted copy at a public address | LAPEL-READ-001, LAPEL-SHARE-001 | not run |
| R-4 | A business's own tool checks an approval just before a real message goes out and records the outcome | LAPEL-USE-001, LAPEL-AGENT-001 | not run |

## Boundaries

- A tone answer does not cover facts, privacy, law, platform rules or whether the message should be sent. A polite message can still be ineligible.
- The business decides whether another person may see a draft. Lapel records the sharing choice and does not check whether a channel allows it.
- The business checks that each person is eligible to review under the rules that apply to it and to them. This includes age, the right to do the work, pay and terms. Lapel does not check or record any of it.
- Being a relative, a friend or an employee does not make someone eligible and gives them no access. Every reviewer needs the owner's own invitation.
- Nothing here is legal advice, and Lapel does not claim that a message or an arrangement is lawful.
- Lapel does not suggest wording, change a draft, open links or recall a message.
- This release takes plain text. It has no images, attachments, native phone apps or import from another review tool. Its screens are in English.
- Withdrawal and expiry keep the record. This release has no control for deleting a stored draft or decision, so it does not meet BASE-DATA-003 for them.
- Backup and restore through `rer` cover a local copy. [Operations](OPERATIONS.md#hosted-data) explains the limits for a hosted one.

## Homepage claims

| # | Claim | Clauses |
| --- | --- | --- |
| 1 | Get a second opinion on the tone of an email or social post before it goes out. | LAPEL-REVIEW-001, LAPEL-READ-001 |
| 2 | The reader sees the words, who they’re for and what’s happening. Earlier drafts stay with your business. | LAPEL-READ-001, LAPEL-SHARE-001 |
| 3 | Review messages yourself or invite an adult you trust. You choose what to share. | LAPEL-SHARE-001 |
| 4 | The reader can approve the tone or ask for a rewrite. Your business still decides whether to send or publish. | LAPEL-READ-001, LAPEL-USE-001 |

## Status

Judged from the code and tests at commit `a4492b073125` (27 December 2026). That is the public Run Edit Run Base commit this edition is built on, read together with the Lapel 0.1.0 source in this repository. Local runs that day covered most acceptance points on pre-release builds with made-up messages and people. Parts of the product changed afterwards, so every clause stays partial until the runs are repeated on the release build.

| Clauses | Done | Partial | Missing | Total |
| --- | ---: | ---: | ---: | ---: |
| Published | 0 | 4 | 0 | 4 |
| Target and push further | 0 | 1 | 0 | 1 |
| All | 0 | 5 | 0 | 5 |

| Clause | Title | Kind | Status | Evidence | Gap |
| --- | --- | --- | --- | --- | --- |
| `LAPEL-REVIEW-001` | Submit the exact words for one read | published | partial | `tests/door/agent.test.mjs` and `src/lapel/queue/submit.ts` | A pre-release run covered all four points. The public test covers the exact retry and the accepted rewrite. It does not cover the refusals, the 72 hours or a past expiry. The release build has not been run. |
| `LAPEL-READ-001` | Read as the audience would and decide | published | partial | `tests/door/people.test.mjs` and `src/lapel/app/Reader.tsx` | Pre-release runs covered points 1 to 3, using a desktop screen and an emulated phone. For point 4 they covered withdrawn and expired drafts but recorded no attempt on a replaced one. A first-use run found the last decision shown beside the next draft and a decided draft still open for the owner. Both have been changed, and point 5 has not been run. |
| `LAPEL-SHARE-001` | Share a draft with invited adults | published | partial | `tests/door/people.test.mjs`, `src/lapel/people/index.ts` and `src/lapel/queue/submit.ts` | Pre-release runs in the product covered an invitation passed on by link, an owner-only draft and a late joiner. Removal, leaving and failed email were tested on Lapel's people code with local accounts, and not yet in the assembled product. A first-use run found that sharing with nobody active was accepted and left the draft unreadable to later reviewers. The refusal in point 5 now exists and has not been run in the assembled product. No real email has been sent. |
| `LAPEL-USE-001` | Keep an approval tied to its exact words | published | partial | `tests/door/agent.test.mjs` and `src/lapel/queue/change.ts` | A pre-release run covered all four points, including a live expiry. The public test does not cover expiry or a later report that tries to undo a recorded use. The release build has not been run. |
| `LAPEL-AGENT-001` | Run the review from the owner's agent | target | partial | `tests/door/agent.test.mjs` and `agent-surface.json` | Pre-release runs covered points 1 to 3 and a submission refused to a reading grant. Withdrawal and outcomes with only that grant, and an owner sponsor who is no longer active, have no recorded Lapel run. The release build has not been run. |
