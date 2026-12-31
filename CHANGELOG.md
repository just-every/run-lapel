# Changes

## 0.1.8

- When you come back to the tab, **History** hides the approval while it checks whether it still stands. On a slow connection you’ll see “Checking…” until the answer arrives.
- If you submit a revision while Lapel is checking for feedback, it waits. If the message came back, you see the reason and any note first. Your revision stays unsent. If there’s no feedback, Lapel submits it for review automatically.
- If the feedback check fails or takes too long, Lapel tells you. Choose **Check again** or submit again without the check.
- A note that arrives while you’re writing keeps your cursor in view on a phone. Choose **Show all** to read a folded note.
- **Approve tone** still takes one tap and covers only the tone of that revision. Keep owner holds on approvals and sending. Lapel can’t see edits in the source app. Match the wording, audience and review ID there before relying on a decision.
- Pause changes, copy unfinished text and back up before updating or going back. See **Update** in OPERATIONS.md. No new migrations. To go back, serve signed 0.1.7 on the same current store with the same bindings and settings. Every review, decision and note stays. Never replay work. On 0.1.7 a slow check can leave an old approval visible or let a revision through before a note appears. Choose **Refresh** in History before trusting an approval and wait for feedback to load before submitting a revision.

## 0.1.7

- The business name stays beside **Approve tone** and **Return**, above the return note, beside the message you’re rewriting and in the browser tab. If you review for two businesses, check it before you decide.
- If a message comes back while you’re rewriting it, switch back to Lapel to see the reason and note above your message. Your draft and your place in it stay put.
- **History** checks an entry again when you open it. If that version has been replaced, it says so and marks the earlier decision as past. If the check fails, no decision is shown until you refresh.
- At the end of the queue, Lapel says how many messages you skipped. A skip never records a decision.
- Lapel can’t see an audience or wording changed in the source app. Check the source before relying on a decision. Approval still covers tone only, and all other permissions and holds stay in place.
- Pause changes and back up before updating or going back. See **Update** in OPERATIONS.md. No new migrations. To go back, serve signed 0.1.6 on the same current store with the same bindings and settings. Every review, decision and note stays. You lose the changes above, so choose **Refresh** in History before trusting an approval.

## 0.1.6

- When two drafts read alike, check the message number and who the words are for. Skipped messages keep their numbers during the visit. Reloading starts the count again.
- You can start typing a return note immediately and pick up at the same spot after switching tabs. Copy unfinished text before reloading.
- Writers can see the audience beside a single return. Expand **Audience and situation** for the full description. Use the review ID in **History** to match the decision to the exact revision. A tone decision leaves all other permissions and holds in place.
- Pause changes and back up before updating or going back. See **Update** in OPERATIONS.md. No new migrations. To go back, serve signed 0.1.5 on the same current store with the same bindings and settings. Keep later decisions and check the whole note before submitting on 0.1.5.

## 0.1.5

- At the end of a long message, you can see who it’s for while you decide or write a return note. If the description is long, open **Audience and situation** to read it all.
- A tone decision still covers one revision for one audience. The business checks the facts, decides who may see the draft and controls sending.
- Copy unfinished notes and edits before reloading. Pause changes and back up before updating or going back. See **Update** in OPERATIONS.md. There are no new migrations. To return, serve signed 0.1.4 with the same current store, bindings and settings. Keep later reviews and their IDs.

## 0.1.4

- When several drafts come back, the owner can compare up to three at once, newest submission first. Choose **View all returned messages** for the rest.
- The list and History show the audience and the beginning and end of each message. If two previews still look alike, expand the History entries to check the full text, feedback and review IDs.
- When a message spans screens, readers can open **Audience and situation** beside the decision. Each return button names the reason it will record.
- A tone decision covers only the revision and audience the reader saw. The business still checks the facts and decides whether to send.
- No database changes from 0.1.3. Back up before updating. To go back, serve 0.1.3 with the same store and settings so later reviews and their IDs stay intact.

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
