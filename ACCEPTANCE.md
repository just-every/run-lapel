<!-- Generated from CONTRACT.md by contract-docs. Edit CONTRACT.md, then regenerate. -->

# Accept a Lapel installation

The primary journey: The owner's agent submits the exact words, one person reads them as the audience would and approves or returns them, and the agent checks that the approval still stands before the business uses the text and records what happened.

## Progress

| Tier | Done | Partial | Missing | Total |
| --- | ---: | ---: | ---: | ---: |
| Core | 0 | 4 | 0 | 4 |
| Agent surface | 0 | 1 | 0 | 1 |
| Later | 0 | 0 | 0 | 0 |
| Full target | 0 | 5 | 0 | 5 |

Judged from the code and tests at commit `a4492b073125` (27 December 2026). That is the public Run Edit Run Base commit this edition is built on, read together with the Lapel 0.1.0 source in this repository. Local runs that day covered most acceptance points on pre-release builds with made-up messages and people. Parts of the product changed afterwards, so every clause stays partial until the runs are repeated on the release build. Field proof register: 4 rows; 0 passed, 0 failed, 4 not run.

## Core

### Ask for a read

#### LAPEL-REVIEW-001 — Submit the exact words for one read

Core · published · **partial**

**Requirement.** An owner or the owner's agent can submit one finished email, post, reply or direct message as plain text. Each submission carries the sender or platform name, the audience and situation, the exact words and who may read it. An email also carries its subject. Once submitted, a revision never changes.

**Acceptance.**

1. The owner submits an email with its subject and audience note and sees the same words waiting for a read. An email without a subject is refused with the reason.
2. Sending the same revision again returns the review that already exists. Sending different words under that revision is refused.
3. A rewrite names the latest review and takes its place. A rewrite that names an older review is refused and changes nothing.
4. A submission with no expiry lasts 72 hours. A chosen expiry must be in the future.

**Evidence.** `tests/door/agent.test.mjs` and `src/lapel/queue/submit.ts`
**Gap.** A pre-release run covered all four points. The public test covers the exact retry and the accepted rewrite. It does not cover the refusals, the 72 hours or a past expiry. The release build has not been run.

### Read and decide

#### LAPEL-READ-001 — Read as the audience would and decide

Core · published · **partial**

**Requirement.** The person reading sees the channel, the sender or platform, the audience and situation, any subject and the full text. They answer one question about tone. They can approve the draft or return it as offensive or unprofessional, with a short note if they wish. They are not asked to check facts, rules or whether the message should go out.

**Acceptance.**

1. On a phone and on a desktop, the reader can see the whole draft and its situation and decide without opening another tool. The page does not show earlier drafts, which record the draft came from or who submitted it.
2. Approving takes one action and accepts no note. Returning needs one of the two reasons, and the note is optional.
3. When two people decide at nearly the same time, the first valid decision settles that revision. The other person learns that it was already decided.
4. A draft that has been replaced, withdrawn or has expired can no longer be decided, and the reader is told why.
5. The next draft opens without the last decision beside it. An owner who comes back to an open draft that someone else has decided is told that it is no longer waiting.

**Evidence.** `tests/door/people.test.mjs` and `src/lapel/app/Reader.tsx`
**Gap.** Pre-release runs covered points 1 to 3, using a desktop screen and an emulated phone. For point 4 they covered withdrawn and expired drafts but recorded no attempt on a replaced one. A first-use run found the last decision shown beside the next draft and a decided draft still open for the owner. Both have been changed, and point 5 has not been run.

### Choose who reads

#### LAPEL-SHARE-001 — Share a draft with invited adults

Core · published · **partial**

**Requirement.** The owner can read every draft. The owner can also invite other adults, one at a time, once the business has settled that they may review. Each invitation is for one person, and each submission says whether it is for the owner alone or for invited reviewers too. An invitation gives access to shared drafts and nothing else in the business. This narrows BASE-ROLE-001 to individual drafts.

**Acceptance.**

1. A draft marked for the owner never appears to a reviewer. A reviewer who tries to decide it gets the same answer as for a draft that does not exist.
2. A shared draft can be read and decided by the owner and by reviewers who were active when it arrived. Someone who accepts an invitation later does not see it.
3. The owner can remove a reviewer, and a reviewer can leave. Either ends their access at their next request. A new invitation does not bring back drafts from their earlier access.
4. If an invitation email cannot be sent, the owner is told. They get that person's single-use link to pass on, or nobody is added.
5. A draft marked for reviewers is refused while no reviewer is active. The answer says what to do next. Nothing is stored, an earlier revision stays as it was and the sharing choice is never changed for the person.

**Evidence.** `tests/door/people.test.mjs`, `src/lapel/people/index.ts` and `src/lapel/queue/submit.ts`
**Gap.** Pre-release runs in the product covered an invitation passed on by link, an owner-only draft and a late joiner. Removal, leaving and failed email were tested on Lapel's people code with local accounts, and not yet in the assembled product. A first-use run found that sharing with nobody active was accepted and left the draft unreadable to later reviewers. The refusal in point 5 now exists and has not been run in the assembled product. No real email has been sent.

### Use the answer

#### LAPEL-USE-001 — Keep an approval tied to its exact words

Core · published · **partial**

**Requirement.** An approval is an answer about tone for one revision until it expires. The owner or the owner's agent can check whether it still stands and withdraw the draft. The agent can record what the originating tool did with it. Lapel never sends a message, and an approval is not permission to send one.

**Acceptance.**

1. An approved draft becomes ineligible as soon as it is replaced, withdrawn or past its expiry. The earlier decision stays on record and does not make it eligible again.
2. Approving a draft sends nothing. The originating tool still needs its own permission to use the text.
3. The agent can record that the text was used, was held or has an unknown outcome. The report changes neither the decision nor whether the text may be used.
4. A later report cannot turn a recorded use into a hold or an unknown outcome.

**Evidence.** `tests/door/agent.test.mjs` and `src/lapel/queue/change.ts`
**Gap.** A pre-release run covered all four points, including a live expiry. The public test does not cover expiry or a later report that tries to undo a recorded use. The release build has not been run.

## Agent surface

### Agent surface

#### LAPEL-AGENT-001 — Run the review from the owner's agent

Agent surface · target · **partial**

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

**Evidence.** `tests/door/agent.test.mjs` and `agent-surface.json`
**Gap.** Pre-release runs covered points 1 to 3 and a submission refused to a reading grant. Withdrawal and outcomes with only that grant, and an owner sponsor who is no longer active, have no recorded Lapel run. The release build has not been run.

## Later

None.

## Field proof register

These need an observed run outside this repository. None has been run yet.

| ID | Proof | Clauses | Result |
| --- | --- | --- | --- |
| R-1 | A reviewer reads and decides a shared draft on a physical phone | LAPEL-READ-001 | not run |
| R-2 | A real invitation email arrives and its recipient joins | LAPEL-SHARE-001 | not run |
| R-3 | An owner and a reviewer sign in to a hosted copy at a public address | LAPEL-READ-001, LAPEL-SHARE-001 | not run |
| R-4 | A business's own tool checks an approval just before a real message goes out and records the outcome | LAPEL-USE-001, LAPEL-AGENT-001 | not run |
