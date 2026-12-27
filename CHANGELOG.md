# Changes

## 0.1.3

- Return to an open window to see new messages and recent decisions in the queue and History.
- If someone else has already decided, the owner can see the outcome for that exact message. You can copy your unfinished note before moving on.
- History shows the subject and a preview of the message so you can distinguish drafts with the same subject.
- No database changes from 0.1.2.

## 0.1.2

- Lapel asks before a link takes you away from an unfinished return note or message.
- When you choose one reader, the confirmation explains that either of you can decide.
- Owners can read feedback while another message is waiting. The note stays separate from the open review.
- Connected drafts show their source item and revision next to the feedback. Two emails with the same subject can be told apart.
- No database changes from 0.1.1.

## 0.1.1

- Choose one invited adult to review a particular message. The owner can always read it and answer. Rewrites start private.
- An owner can give an agent a reference to the chosen reviewer without sharing the list of names and addresses. If the person leaves and comes back, the new invitation has a different reference.
- See the original item and revision for a connected draft in History. Match the review ID there before agreeing to an agent’s request to withdraw a draft or record an outcome.
- Skip beyond the first page of a busy queue without making a decision.
- Migration 0050 keeps previous drafts and who could read them. See [Update](OPERATIONS.md#update) before upgrading.

## 0.1.0

The first release of Lapel, a private queue for checking the tone of prepared email and social text.

- An owner, or an agent the owner sponsors, submits the exact words with their audience and situation. Each submission is for the owner alone or shared with the reviewers who are active when it arrives.
- One person approves the tone, or returns the draft as offensive or unprofessional with an optional note. The first decision settles that revision.
- An approval ends when its revision is replaced, withdrawn or expired. A change to the words, audience or sharing choice needs a new review.
- The owner invites and removes reviewers one at a time. A reviewer can leave.
- Agents use five tools at `/mcp` to submit, check, list and withdraw drafts and to record outcomes. They cannot make the tone decision.

Lapel does not check facts or rules, and it never sends a message. The business keeps those decisions.

This release takes plain text only. It cannot delete a single stored draft, and `rer` backup and restore cover local copies only. [Operations](OPERATIONS.md) has the details.

There is no earlier version to upgrade from. A fresh setup applies every migration.
