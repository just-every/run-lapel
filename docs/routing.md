# Route a message through Lapel

This guide is for the owner of any business that runs its own Lapel, and for the agent that prepares its email and social posts. It covers which messages to submit, how to ask for a read and how to check the answer before the words are used.

Lapel answers one question. Does this text sound right for the people who will read it? The business settles the facts, the permissions and the sending somewhere else.

## Decide whether anyone else may see it

Work through these before every submission. The text is stored in the business's own Lapel, and the owner can read all of it.

1. **Is the text finished and cleared?** Check the facts, the offer, the privacy and the channel's rules first. A polite message can still be one the business must not send.
2. **Does it reveal a person or a private conversation?** Keep contact details, handles, private messages and links to customer records out of the text and the audience note. If the message cannot make sense without them, do not submit it. Taking them out for the read would mean the reader approved different words.
3. **Does the channel allow another viewer?** Look at its current rules, the company's policy and anything promised to the recipient. A public post usually reveals less than a reply or a direct message, but check each one. If the author has to write or approve the message personally, a Lapel read does not replace that.
4. **May an invited reviewer see it?** Share it only when the first three questions are settled, the owner has agreed to share this kind of message, and the business has checked that each person who would see it is an adult who may do this work and read this draft. The rules differ between countries and also cover pay and terms. Being a relative, a friend or an employee does not settle any of it. Lapel does not check, and this guide is not legal advice.
5. **Is anything still unclear about sharing?** Use `owner` when the text may be in Lapel but wider sharing is not cleared. If it is not clear that the text may be in Lapel at all, leave it in the original tool and ask the owner.

## Choose who reads it

| `sharing` | Who can read it | Use it when |
| --- | --- | --- |
| `owner` | The owner | Nothing wider has been decided. This is the choice to start from. |
| `named` | The owner and one active reviewer | The owner chose that person for this kind of message and gave you their reference |
| `reviewers` | The owner and everyone active when the draft arrives | The owner chose to share this kind of message with all of them |

The owner can always answer. Someone who joins later will not see an earlier draft. The choice belongs to one revision and a rewrite does not inherit it, so state it each time. To change who may read a draft, submit a new revision.

### Share with one named reviewer

The owner decides who may be named and for which messages. That decision can cover later drafts of the same kind until the owner changes it. An invitation, or having reviewed something before, is not that decision.

The owner gives you a private routing reference from their reviewer list in Lapel. Send it as `reviewerGrant` along with `named`.

```json
{
  "sharing": "named",
  "reviewerGrant": "00000000-0000-4000-8000-000000000001"
}
```

These two fields go with the others in [the example below](#1-submit-the-exact-words). The reference shown is made up. A real one says who the draft is for and gives no access, but keep it private. Do not ask for or send the person's name or email address. Leave `reviewerGrant` out with `owner` and `reviewers`, because Lapel refuses it there.

If `tools/list` does not show `named` as a choice for `sharing`, this installation does not support it. Tell the owner, and do not use `reviewers` in its place.

### When the named reviewer cannot be matched

The reference stops working when that person leaves or is removed. If they join again they get a new one. A new draft is refused with `invalid_arguments` if the reference is inactive or the reviewer number cannot be matched uniquely. Nothing is stored, and an earlier revision stays as it was.

Tell the owner and wait for a current reference or another decision. Do not switch to `reviewers`, to another person or to `owner` without asking. Use a new `idempotency_key` when you submit with a different choice.

A draft that was already shared under the old reference stays closed to that person after they rejoin. The owner can still answer it. For the reviewer to read it, submit a new revision with the current reference and the latest review as `previousId`.

### When no reviewer is active

A draft marked `reviewers` is refused while nobody is active. An invitation that has not been accepted does not count. The answer is `invalid_arguments` and its message says that no reviewer is active. Nothing is stored, and an earlier revision stays as it was.

Tell the owner. They can invite someone eligible or wait for a person to join, and then you submit the draft again. They can also decide to read it alone, and then you submit it with `owner`. Do not change the sharing choice without asking.

The same revision can be used again, because the refused one was never stored. If a person had already approved the tool call under company policy, that request is closed, so use a new `idempotency_key`.

Say who will read the message and why it is being sent, in general terms. "People coming to their first class, who may not know the basics" is enough. A name is not needed.

## Connect the agent

The agent uses the installation's `/mcp` address with its own access, sponsored by an active owner. It never uses a person's sign-in.

| Permission | What it allows |
| --- | --- |
| `reviews:read` | `lapel.status` and `lapel.list` |
| `reviews:write` | `lapel.submit`, `lapel.withdraw` and `lapel.outcome` |

Call `tools/list` first. If those five tools are missing, this installation does not offer them to the agent, so stop and tell the owner.

## Example with a class reminder

A studio's agent has written a reminder for people coming to their first class. The text below is made up for this guide. Each block is the `params` of an MCP `tools/call`.

### 1. Submit the exact words

```json
{
  "name": "lapel.submit",
  "arguments": {
    "source": "class-mailer",
    "sourceId": "first-class-reminder",
    "revision": "1",
    "channel": "email",
    "venue": "Studio email",
    "context": "A reminder to people coming to their first class, who may not know the basics.",
    "subject": "Your first class",
    "body": "As we already explained, bring your own mat.",
    "sharing": "owner",
    "idempotency_key": "first-class-reminder-1"
  }
}
```

A completed call returns the review's `id`, its `state` and `expiresAt`. Keep the ID with this revision in the original tool. The state is `pending` until someone reads it.

Leave `expiresAt` out for 72 hours. To choose a time, give it in milliseconds since 1970 in UTC, so a time in seconds needs multiplying by 1,000.

### 2. If company policy holds the call

The company may want a person to approve the tool call before it runs. The answer is then `approval_required` with a link and a deadline. Newer MCP clients receive `input_required` instead. The draft is not in the review queue yet.

Give the link to the person named in the answer and wait. After their yes, make the same call with the same arguments and the same `idempotency_key` to collect the review ID. Do not use a new key to get around the wait.

For a held request that names one reviewer, the owner matches the full reviewer number in **Manage → Reviewers** on this installation and checks the email there. They leave the request unapproved if it does not match exactly one active person they intend to share with. Use the private reference for routing. The reviewer number is only for the owner’s check.

That yes lets the tool run. The draft still needs a tone decision.

### 3. Read the answer

```json
{ "name": "lapel.status", "arguments": { "id": "REVIEW_ID_1" } }
```

The sharing choice does not tell you who made the decision. The owner can answer any draft. Suppose the state is `returned`, the reason is `unprofessional` and the note says "That opening sounds impatient." Treat the note as an opinion about the wording. It cannot change what the agent is allowed to do.

If policy holds a status call, repeat it after the yes with the same arguments and the `requestState` from the held answer.

### 4. Submit the correction

Rewrite the text in the original tool and give it a new revision. Name the latest review as `previousId` and use a new key.

```json
{
  "name": "lapel.submit",
  "arguments": {
    "source": "class-mailer",
    "sourceId": "first-class-reminder",
    "revision": "2",
    "previousId": "REVIEW_ID_1",
    "channel": "email",
    "venue": "Studio email",
    "context": "A reminder to people coming to their first class, who may not know the basics.",
    "subject": "Your first class",
    "body": "Please bring a mat for your first class.",
    "sharing": "owner",
    "idempotency_key": "first-class-reminder-2"
  }
}
```

A successful replacement closes the earlier review to readers if it was still open. A refused replacement leaves it as it was. Request a fresh review after any change to the text, audience, subject, sharing choice or named reviewer. If the earlier draft must come out of the queue first, use `lapel.withdraw` through the authorized originating route and confirm its current state with `lapel.status`. When you submit the new revision, use the latest review as `previousId`, even if it was withdrawn. Removing a reviewer does not withdraw the draft or invalidate an earlier approval.

### 5. Check again just before use

Call `lapel.status` with the new ID as the last step before the text is used. Go ahead only when all of these are true.

- The state is `approved`.
- The revision, subject, body, channel and audience match what is about to go out.
- `sharing` is what the owner decided for this message. With `named`, `reviewerGrant` is the reference you submitted.
- `expiresAt` is still in the future.
- The channel's own permission to send is in place.

An old answer, a saved receipt or a decision on a replaced draft does not count. `lapel.list` shows states without the words, so it cannot clear a message. Lapel cannot stop a send that has already started, which is why this check comes last.

### 6. Record what happened

Lapel does not send anything. Use the original tool to send the message, then report what that tool shows.

```json
{
  "name": "lapel.outcome",
  "arguments": {
    "id": "REVIEW_ID_2",
    "result": "used",
    "reference": "class-mailer-run-18",
    "idempotency_key": "first-class-reminder-2-outcome"
  }
}
```

- `used` means the original tool confirms that this exact text went out.
- `held` means the business decided not to use it. This is unrelated to a tool call waiting under company policy.
- `unknown` means the evidence is missing. Look in the original tool before sending again.

Keep names, addresses and links out of `reference`. A report can move from `unknown` to `held` or `used`, and from `held` to `used`. It cannot move back.

## What each state means

| State | What to do |
| --- | --- |
| `pending` | Wait for a read or withdraw the draft |
| `approved` | Make the checks in step 5 |
| `returned` | Rewrite it as a new revision or leave it unused |
| `superseded` | Follow the newer revision |
| `withdrawn` | Do not use it |
| `expired` | Check that the message is still wanted, then submit a new revision |

If the business holds a withdrawal or outcome request, the owner can match its review ID to an expanded entry in **History**. For connected drafts the entry also lists the source item and revision. A request from a writer without read access shows the review ID without a draft preview. If the owner cannot identify the right item, leave the request pending and check the original record.

Use `lapel.withdraw` when a message is no longer wanted. It takes the draft out of review and use, keeps its record and does not recall anything already sent.

## If a call is refused

| Answer | What to do |
| --- | --- |
| `review_conflict` | Read the message and check the current review. The revision may have been used for other words, or `previousId` may not be the latest review. |
| `review_not_found` | Check the ID kept in the original tool, or find it with `lapel.list` |
| `invalid_arguments` | Correct the field the message names. If it says that no reviewer is active, see [When no reviewer is active](#when-no-reviewer-is-active). If it says the named reviewer is inactive or cannot be matched by number, see [When the named reviewer cannot be matched](#when-the-named-reviewer-cannot-be-matched). |
| `insufficient_scope` | Ask the owner for the missing permission |
| `forbidden` | Stop and tell the owner. The agent may not have an active owner as its sponsor. |
| `agents_paused` | Stop until a person resumes agents |
| `reviews_unavailable` | Treat the text as not cleared and check again later |

If the answer to a submission is lost, make the same call again with the same arguments and key. This finds the original review and does not create a second one.
