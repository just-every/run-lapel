# Lapel · A second opinion on tone

Lapel holds a finished email or social post until one person has read it as its audience would. They approve the tone, or return the draft as offensive or unprofessional. Your business still decides whether to use it.

It is free, open-source software that any business can run and change. Each installation has its own database, people and queue.

## Start on your computer

```sh
curl -fsSL https://runeditrun.com/install.sh | sh -s -- dev just-every/run-lapel
```

You need Git on macOS, Linux or Windows with WSL2. The installer brings Node.js and pnpm. When Lapel is ready, open the link beside `RER_OPEN` on the same computer. That link signs in the owner, so keep it private.

[Run Lapel locally](RUN-LOCALLY.md) covers an existing checkout, stopping, starting again and reviewing as someone else.

## Review your first message

1. Open **Manage**, then **Add message**.
2. Choose the channel and name the sender or platform. Describe the audience and situation, and enter the exact words. An email also needs its subject.
3. Keep the message to yourself, which is how each one starts, and select **Add for review**.
4. Select **Back to reviews**. Choose **Approve tone**, or **Return** with an optional note.

## Come back to a review

Each message has a number while the queue is open. If the words look familiar, check the number and read who they’re for. A skipped message keeps its number when you come back to it. Reloading the page starts the numbering again.

Switch back to Lapel after a break. The queue checks for new work, even if you had reached the end or skipped the last message. **Show skipped messages** takes you back to the ones you passed over. When you reach the end, Lapel says how many you skipped. A skip never records a decision.

As an invited reader, choose **Account**, then **Sign out** to finish for now. **Leave queue** ends your access and you’ll need a new invitation to come back.

If someone else decided while you were writing, copy any unfinished note you want to keep before choosing **Next message**. The owner can check the exact draft and decision in **History**. Look at the wording and review ID when two subjects match.

## Find a returned message

As the owner, open the feedback above the next draft. If the queue is empty, the feedback is already visible. For a single return, check the audience, the reason and any note from the reader. Open **Audience and situation** if the description is shortened.

With several returns, **Feedback on returned messages** shows up to three, newest submission first. Compare the audiences, openings and endings, then expand one to read the full message and its note without leaving your review.

If you follow a link while writing a return note or editing a message, Lapel asks before discarding your work. Choose Cancel to keep writing. Finish before closing the tab or switching apps. Browsers can suppress warnings, especially on phones. Lapel does not save unfinished text.

Choose **View all returned messages** for the full list. For a connected draft, match its item ID and revision in the source app and make the change there. For a draft written in Lapel, choose **Revise message**. Each rewrite needs its own review. If the return arrives while you’re rewriting, switch away and back. The note appears above your message and your draft stays as you left it.

**History** shows each revision and its decision. Lapel checks an entry again when you open it, and marks a decision as past once that version is replaced, withdrawn or expired. You can withdraw a message there.

## What an approval means

An approval is one person's opinion of the tone of one revision for the audience described. It stops applying when that revision is replaced, withdrawn or expired. Reviews expire after 72 hours unless you choose another time. For a connected draft, Lapel can’t see a later change to the words or audience in the source app. Check the source before relying on a decision.

| Lapel | Your business and its tools |
| --- | --- |
| Shows the words and their situation to a reader | Check facts, privacy, law, permissions and channel rules |
| Records one decision for each revision | Decide who may see a draft |
| Keeps the history of revisions, decisions and reported outcomes | Decide whether to use the message, then send or publish it |

Reviewers are never asked to check anything except tone, and they cannot release a message.

## Invite a reviewer

The owner can review everything alone. To share the reading, the owner invites other adults one at a time under **Manage**, then **Reviewers**. Being in the business's other tools gives nobody access.

Before inviting someone, settle their agreement to review, any pay and terms, and whether they may see the drafts. Employment, privacy and channel rules that apply to the business still apply here. Do not assume that reviewing may be unpaid. Lapel does not check or record these arrangements.

Every message and every rewrite starts private to the owner. For each one, the owner can keep it that way, share it with one reviewer by name, or choose to share it with everyone who is active. The owner can always answer, whoever else can read it.

A reviewer sees the exact words and their situation, and only for drafts shared with them while they had access. They need no password or access to the business's mail or social accounts. They may skip a draft, and they can leave at any time under **Account**, then **Leave queue**. [Set up Lapel for a business](ONBOARDING.md#invite-reviewers) has the steps.

## Connect an agent

An agent sponsored by an active owner can submit drafts, check decisions, withdraw drafts and record outcomes at `/mcp`. It cannot make the tone decision. [Route a message through Lapel](docs/routing.md) has a worked example. [Operations](OPERATIONS.md#connect-an-agent) explains how to give it access.

## Limits of this release

- Lapel takes plain text. It has no images, attachments or import from another review tool.
- It does not suggest wording, send messages or recall them.
- Stored drafts stay until the whole installation is removed. There is no control to delete one draft, so keep contact details, private conversations and links to customer records out of them.
- Backup and restore with `rer` work for a local copy. A hosted copy has no restore through `rer` yet. See [Hosted data](OPERATIONS.md#hosted-data).

## More

- [Set up Lapel for a business](ONBOARDING.md)
- [Host, back up, update or remove it](OPERATIONS.md)
- [What each part must do and how far it is](CONTRACT.md)
- [Changes](CHANGELOG.md)
- [Instructions for coding agents](AGENTS.md)

Lapel uses the [MIT license](LICENSE).
