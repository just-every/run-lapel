# Changes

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
