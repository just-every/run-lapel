# Working with agents

An agent can ask for a review and check the result. Only a person can make the tone decision.

## Connect an agent

Use the installation’s MCP endpoint at `/mcp` with the agent’s own Business grant or installer-issued grant.

An active owner must sponsor the agent. Reading needs the `reviews:read` scope. Submitting, withdrawing and reporting an outcome need `reviews:write`.

## Submit one revision

Call `lapel.submit` with a stable `source`, an opaque `sourceId` and a unique `revision`. Use the name of the originating tool for `source`. Lapel reserves `lapel` for manual submissions.

Supply `channel` (email, post, reply or dm), `venue`, `context`, the exact `body` and an email `subject` when applicable. Set `sharing` to `owner` unless the business owner has agreed to share this kind of message.

Save the returned review ID with the original draft. An identical retry with the same revision returns the existing review. For a rewrite or new context, submit a new revision with the latest review ID as `previousId`.

## Share with a reviewer

The owner can let you share certain messages with one reviewer. They give you that person’s private reference from Lapel. Set `sharing` to `named` and supply it as `reviewerGrant`. You don’t need the person’s name or email address. The reference identifies the reader and gives no access.

Use `reviewers` only when the owner has chosen to share with everyone active at the time. The owner can always answer.

A reference stops working when the person’s access ends, and rejoining gives them a new one. If Lapel refuses it, nothing is stored. Ask the owner for a current reference or another choice. Don’t switch to a wider group or a different person yourself. For a draft shared under the old reference, submit a new revision with the current one.

## Read the current decision

Call `lapel.status` with the review’s `id`. Immediately before use, check the current state, exact wording, audience, sharing choice, revision and expiry against the source. A recorded approval on an expired, withdrawn or superseded draft no longer applies.

Reviews expire after 72 hours by default. To choose an expiry, supply `expiresAt` in Unix milliseconds. A returned message needs rewording and a new review. Use `lapel.withdraw` with the ID to take a revision out of consideration.

## Keep the record straight

Use `lapel.list` to find review IDs and states. For the next page, pass the last ID as `before`. A list entry alone can’t establish that the wording is still current.

The source tool handles all separate checks and any delivery. With `lapel.outcome`, record what happened to that exact review ID as `used`, `held` or `unknown`. This report never changes a decision or grants permission to publish.
