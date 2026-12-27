# Set up Lapel for a business

This guide is for the owner, or an agent setting Lapel up for them. It goes from an empty copy to a first decision, and then to reviewers and agents if the business wants them.

## Settle these first

1. **Who owns the queue?** The owner can read every draft, invite reviewers and sponsor agents. Use the address the business has on record.
2. **Which messages belong here?** Choose finished text that the business may store in its own Lapel. Facts, permissions and channel rules are settled before a draft arrives.
3. **Will anyone else review?** The owner can start alone and invite people later. Each draft stays with the owner unless they choose one reviewer by name or everyone who is active.
4. **Where will it run?** One person can use a [local copy](RUN-LOCALLY.md). Reviewers on other devices need a [hosted copy](OPERATIONS.md#host-it) with working mail.

## Prepare the installation

From a checkout, install the packages and run setup.

```sh
pnpm install --frozen-lockfile
pnpm exec rer setup --owner-email you@example.com
```

An agent can pass the answers in a private JSON file with mode 0600, keyed by the field names in [rer-setup.json](rer-setup.json).

```sh
pnpm exec rer setup --answers PATH --non-interactive
```

| Answer | Use |
| --- | --- |
| `APP_NAME` | The name people see. The default is Lapel. |
| `PRIMARY_COLOR` | The colour used on sign-in and the installed home page |
| `OWNER_EMAIL` | The owner's address |
| `MAIL_PROVIDER` | How sign-in links and invitations are sent. A local copy uses `development` and sends nothing. |
| `IDENTITY_PROVIDER` | Optional. Leave it empty to use email links. |

Setup creates the session secret, installation key and setup token itself. A repeated setup keeps the owner, the data and those secrets. The name and colour are saved in `src/branding.json`, which is part of the source.

## Check the first decision

Sign in as the owner and use a message the business is allowed to store.

1. Add it under **Manage**, then **Add message**, and keep it to yourself.
2. Read it and choose **Return**. Add a note and give a reason.
3. Open **History**, choose **Revise message** and submit new words.
4. Approve the revision. **History** should show the first version as Replaced and the second as Approved.
5. Withdraw the approved version. It should now read Withdrawn, and its earlier decision stays on record.

## Invite reviewers

Do this only when the owner wants help with the reading. Before each invitation, the owner confirms these points.

- The person is an adult who has agreed to review.
- Pay and terms are settled under the employment rules that apply. Do not assume that unpaid reviewing is allowed.
- Privacy duties, promises to customers and each channel's rules allow this person to see the drafts that will be shared.

Then open **Manage**, choose **Reviewers**, enter the name and address and select **Invite reviewer**. Lapel reports one of these results.

| Result | What to do |
| --- | --- |
| Invitation submitted for delivery | Ask the person to look for it. Submitted does not mean that it arrived. |
| Already active | They have access. No new sign-in link or email was sent. |
| The email failed and a link is shown | Give that single-use link privately to that person alone, or cancel the invitation. The page shows it once. |
| This installation didn't send an email | This is a local copy. Use `rer dev --as` to [open it as that person](RUN-LOCALLY.md#review-as-someone-else). |

An invitation lasts seven days. An invitation alone shares no drafts.

### Choose who reads each draft

Every draft and every rewrite starts with the owner alone. The owner can widen it when submitting, once the person has joined.

| Choice | Who can read it |
| --- | --- |
| Just me | The owner |
| Me and one reviewer | The owner and that one person |
| Me and all active reviewers | The owner and everyone who is active when the draft arrives |

Name one person when the draft suits them or when others should not see it. Check the email address if two reviewers have the same name. Share with everyone only if each of them may read that draft. The owner can answer in every case, and the first decision settles it.

The choice belongs to one revision. To change it, submit a new revision. If the earlier draft must come out of the queue first, withdraw it through the route that submitted it and check its current status. Removing a reviewer ends their access but can leave the earlier decision in effect.

### Tell reviewers what to expect

Tell each reviewer what is asked of them. They see the exact message and its situation, and give an opinion on whether the words would sound offensive or unprofessional to the audience described. They can leave a draft for the owner or another reader. They are not responsible for facts, rules or the decision to send. They never need a password or access to the account that sends the message.

If a reviewer cannot sign back in, check whether sign-in mail reaches their address. On a hosted copy without mail, **Remove access** and invite them again to get a fresh single-use link. After they join, submit new revisions of any drafts they still need to read and choose them again. Old assignments stay closed to them. If an agent names this person, [give it their new reference](#let-an-agent-name-a-reviewer).

## When someone leaves

The owner chooses **Remove access** beside the person. A reviewer can choose **Account**, then **Leave queue**. Access ends at their next request. Their past decisions stay in the history. If they are invited again, drafts from their earlier access stay closed to them.

A draft shared with that person alone does not pass to anyone else. The owner can still answer it, or submit a new revision for another reviewer. Tell any agent that names this person to stop.

## Bring in an agent

Give the agent its own access as described in [Operations](OPERATIONS.md#connect-an-agent), then follow [Route a message through Lapel](docs/routing.md). Start with `sharing` set to `owner` until the owner has decided what may be shared.

### Let an agent name a reviewer

The owner decides whether an agent may share with one reviewer, which person and for which messages. That decision can stand for later drafts of the same kind until the owner changes it. Accepting an invitation does not by itself let an agent share with that person.

1. Check that the person is active and may read those messages.
2. In **Manage → Reviewers**, find the right name and address. Open **Reference for your agent** and choose **Copy reference**. Do not give the agent their name, email address or invitation link.
3. Tell the agent the reference and which messages it covers. It submits those with `sharing` set to `named`. Everything else stays with `owner`.

The private reference routes a draft and gives no access. It stops working when that person's access ends. If they rejoin, give the agent the new reference before it submits new work.

If company policy holds a named request, match its full reviewer number to exactly one active person in **Manage → Reviewers** on this installation. Check the email there before approving. Leave a request unapproved if you cannot confirm the match. The number is for your check. Give the agent only the private reference to name the reader. You can still answer the draft yourself.

## Before relying on it

- The owner can sign in without help from whoever set it up.
- A reviewer who was removed can no longer open the queue.
- The tool that sends messages checks the review again just before use. An approval does not send anything, and Lapel cannot stop a tool that ignores the answer.
- Someone knows [how to back it up](OPERATIONS.md#back-up-a-local-copy), or has read the [limits for hosted data](OPERATIONS.md#hosted-data).
