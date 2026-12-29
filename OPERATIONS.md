# Run and look after Lapel

Run these commands from the Lapel folder. `pnpm exec rer` uses the version this source was made for. For a first start on your own computer, see [Run Lapel locally](RUN-LOCALLY.md).

## Host it

A hosted copy runs in the business's own Cloudflare account, as one Worker with one D1 database. Cloudflare and any mail provider set their own charges.

You need these from the owner.

- A Cloudflare account with a workers.dev subdomain
- An API token for that account with **Workers Scripts: Edit** and **D1: Edit**
- The owner's email address
- A mail provider and verified sender, if reviewers will sign in

Put the values in a file that only you can read, such as `.env.deploy`. Git ignores that name. Set its mode to 0600 and never put these values in `deploy.json` or on a command line.

```text
CLOUDFLARE_ACCOUNT_ID=your-account-id
CLOUDFLARE_API_TOKEN=your-token
OWNER_EMAIL=owner@example.com
MAIL_PROVIDER=none
```

Commit your source changes first. Deploy publishes the last commit and stops if a tracked file has changed since. A new name or colour from setup changes `src/branding.json`, so commit that too.

```sh
pnpm exec rer deploy --dry-run --env-file .env.deploy
pnpm exec rer deploy --env-file .env.deploy
pnpm exec rer signin --env-file .env.deploy
```

The dry run builds Lapel and prints the plan without changing the account. Deploy prints the address when it finishes. `rer signin` prints a one-time link for the owner that works without mail for up to 15 minutes. `pnpm exec rer smoke --env-file .env.deploy` then checks the deployed version.

Keep the `.rer/deploy` folder private and safe. It records what was created and holds the generated secrets that later deploys need.

### Mail

With `MAIL_PROVIDER=none` the owner signs in with `rer signin`. An invitation then gives the owner a single-use link to pass on. That link lets a reviewer in once, but they cannot sign back in by email after their session ends. Set up mail before relying on reviewers.

For a reviewer coming back to a copy without working mail, inviting an active account does not issue a new link. Use **Manage → Reviewers → Remove access** and invite them again. Wait until they accept before submitting new revisions of any drafts they still need. An agent that names them needs their new reviewer reference. Removing access permanently closes their earlier assignments to them.

Choose `resend` or `sendgrid` and supply `MAIL_FROM` and `MAIL_API_KEY`. With `cloudflare` also supply `MAIL_ACCOUNT_ID`. The `rer` option uses the connected Business relay and `MAIL_RELAY_URL`. Confirm that the service delivers both invitations and subsequent sign-in links to the reviewers you intend to use. A relay limited to the owner cannot provide ongoing sign-in for other people.

To change settings on a copy that is already hosted, put the new values in the private file and name them.

```sh
pnpm exec rer deploy --env-file .env.deploy --set-secret MAIL_PROVIDER,MAIL_FROM,MAIL_API_KEY
```

Send one invitation to an address you control and accept it before inviting anyone else.

## Connect an agent

Every agent uses its own access at `/mcp`, sponsored by an active owner. It never uses a person's sign-in. A connected Run Edit Run Business can supply that access. Without one, the person who deploys Lapel can issue a grant.

1. Make a key and keep the file outside the checkout. The command prints the public half.

   ```sh
   pnpm exec rer agent-grant key --out /private/path/lapel-key.json
   ```

2. In `.env.deploy`, write `RER_AGENT_INSTALLER_KEYS=` followed by the printed line, exactly as printed. Then set it.

   ```sh
   pnpm exec rer deploy --env-file .env.deploy --set-secret RER_AGENT_INSTALLER_KEYS
   ```

3. Issue the grant. It lasts 30 days unless `--expires-in` gives another number of seconds, up to 90 days.

   ```sh
   pnpm exec rer agent-grant issue --origin https://your-lapel-address --key /private/path/lapel-key.json --job tone-review --scope "reviews:read reviews:write" --agent-id publisher --agent-name "Publishing agent" --out /private/path/lapel-grant.json
   ```

4. The owner opens `/agents` to see the agent and check the policy. Without a connected Business, a new grant works straight away for every tool its scopes allow. To have a person approve calls first, change the policy there before issuing a grant. With a connected Business, its policy applies instead.

Use `reviews:read` alone for an agent that only checks results. The grant file holds a bearer token, so store it as a secret. [Route a message through Lapel](docs/routing.md) covers the calls.

### Pause or stop agents

The owner can choose **Pause agents** at `/agents`, or **Revoke** beside one agent. People can still sign in and decide while agents are paused. A sending tool that cannot read a current approval should treat the message as not cleared.

## Back up a local copy

Stop Lapel so nothing changes during the backup, then export it.

```sh
pnpm exec rer dev --stop
pnpm exec rer export --output exports/lapel.rer
```

Choose a new file name each time. The archive contains every draft, note and decision with people's names and addresses. Store a copy somewhere private, away from this computer.

| In the archive | Not in the archive |
| --- | --- |
| Drafts, revisions, sharing choices, decisions and outcomes | Reviewers' current access, including their current references |
| People's names, addresses and roles | Sessions, sign-in links and open invitation links |
| The record of agent activity | Grants issued with `rer agent-grant` |
| | Private settings and keys, and the source with its name and colour |

## Restore a local copy

Restore into an empty copy of the same Lapel version or a newer one. In a fresh checkout, install the packages first with `pnpm install --frozen-lockfile`. In a copy that already holds data, [back it up](#back-up-a-local-copy) and run `pnpm exec rer reset --yes`. Put the archive in `exports` with mode 0600.

```sh
pnpm exec rer import --input exports/lapel.rer
pnpm exec rer setup --owner-email you@example.com
pnpm exec rer dev
```

Use the same owner address as before. Then check these before anyone relies on the queue.

1. **Approvals.** Drafts return in the state they had when the backup was made. One that was withdrawn or replaced later can read Approved again. Compare each approved draft with the tool that wrote it, and withdraw any that no longer stands.
2. **Newer drafts.** Anything submitted after the backup is missing. Submit it again for a fresh review.
3. **Reviewers.** Nobody except the owner can sign in. Invite each reviewer again under **Manage**, then **Reviewers**. An invitation from another page does not open the queue. Drafts shared before the restore stay closed to them, so submit a new revision if they need to read one.
4. **Agents.** Open `/agents`, check the policy and issue new grants. References to named reviewers from before the restore no longer work. After each person has joined again, [give the agent the new one](ONBOARDING.md#let-an-agent-name-a-reviewer).

## Hosted data

In this release `rer export` and `rer import` cover the local copy only. For a hosted copy, `pnpm exec rer export --target remote --output exports/hosted.rer` refuses and prints the exact Cloudflare command to use for your database. It has this form, and needs the credentials that deployed it.

```sh
npx wrangler d1 export DATABASE --remote --output exports/DATABASE.sql
```

That file is a full copy of the database, including sign-in records, so protect it as you would a password. Lapel has no supported way to load it back into a hosted copy yet. Take this into account before keeping the only record of a decision there.

## Keep or remove drafts

Expiry, withdrawal and replacement end a draft's use and keep its record. Lapel deletes nothing by itself and has no control to delete one draft or one person's history. Keep personal details out of drafts, and plan for this if the business has retention or erasure duties.

## Update

Read [Changes](CHANGELOG.md). Before updating or going back, pause changes, copy unfinished notes and edits, and make a private [local backup](#back-up-a-local-copy) or [hosted export](#hosted-data). Record the serving version and bindings. Reloading can lose text left in a form, even after a backup.

From 0.1.6 to 0.1.7, keep the current store, bindings and settings. No migrations are needed. Merge the new tag, prepare the new version and reload open tabs.

Check that your business name appears beside the tone choices. Approve a fictional message, leave **History** open in one tab and submit a revision in another. Open the first version’s entry in the first tab and check it says Replaced. For a connected draft, compare the words and audience with the source app before relying on any decision.

To go back from 0.1.7, serve signed 0.1.6 against the same current store, bindings and settings. For a hosted copy with matching migrations, use the recorded 0.1.6 deployment ID. Never reset the store, restore an older snapshot or replay work. Every review, decision and note stays. On 0.1.6 the business name is only at the top of the page, a return that arrives during a rewrite is not shown there, and an open **History** page can show an approval that has been replaced. Reload tabs, choose **Refresh** in History and check review IDs, revisions, audiences, later decisions and all holds before resuming.

From 0.1.5 to 0.1.6, keep the current store, bindings and settings. No migrations are needed. Merge the new tag, prepare the new version and reload open tabs. Each visit starts a new count.

Try the same fictional message for two audiences. Skip the first, open **Return** on the second and start typing. Switch tabs and finish the note. Check the writer can see the right audience and the complete note. Choose **Show skipped messages** and check that the original number and audience are back and the message is still waiting.

To go back from 0.1.6, serve signed 0.1.5 against the same current store, bindings and settings. For a hosted copy with matching migrations, use the recorded 0.1.5 deployment ID. Never reset the store, restore an older snapshot or replay work. Reload tabs and refresh **History**. Check review IDs, revisions, audiences, notes, later decisions and all holds before resuming. On 0.1.5, check the audience in History, wait for the return form to open before typing and review the whole note before submitting.

From 0.1.4 to 0.1.5, keep the current store, bindings and settings. No migrations are needed. Merge the new tag, prepare the new version and reload open tabs.

Try a long fictional email. Scroll to the tone choices, switch tabs and return. Check who the email is for, then open **Return** and check again as you write. Expand a long description to read the whole situation.

As the owner, compare two fictional returns with identical words for different audiences. Open **History**, choose **Refresh** and expand each row. A preview can hide a difference in the middle. Check the full audience, words, review ID and feedback against each draft.

For a draft written in Lapel, choose **Revise message** on the matching record. For a connected draft, match the item ID and current revision in the original tool and edit it there. Keep the reader’s note with the old revision. Request a fresh review if the words, recipients, audience or sharing change.

To go back from 0.1.5, serve signed 0.1.4 with the same current store, bindings and settings. On a hosted copy with matching migrations, use the recorded 0.1.4 deployment ID for the put-back command below. Do not reset, import an earlier backup, reverse migrations or replay submissions. Reload the tabs and verify the IDs, notes, later revisions and outstanding holds before resuming. On 0.1.4, open **Audience and situation** under a long message or scroll to the top to check who it is for.

From 0.1.3 to 0.1.4, keep the same store, bindings and settings. There are no new migrations. Submitted reviews keep their IDs.

From 0.1.2 to 0.1.3, keep the existing store and settings. No migrations are needed. For a local check, open the same fictional draft in two windows. Return it with a note in the second window. Go back to the first window. Confirm the owner sees that note for the right message and that History agrees. Any unfinished note in the first window should stay separate.

From 0.1.1 to 0.1.2, keep the existing store and settings. There are no new migrations. To check the update, return a fictional message while a second one is waiting. Check that the owner can open its feedback above the second message and find it in History.

When updating from 0.1.0, migration 0050 adds the reference for a single reviewer. Existing drafts keep the audience originally selected. Keep the existing store and bindings. Wait for the update to finish before assigning a draft to one reviewer, and check the choice in History. An older agent should keep using owner-only review until it understands the new choice.

A hosted copy cannot use `rer deploy --put-back` to return to 0.1.0 after this update. Migration 0050 changes the migration history. If something goes wrong, pause new submissions and apply a corrected release on the same store.

```sh
pnpm install --frozen-lockfile
pnpm exec rer setup --non-interactive
```

Setup applies new migrations and keeps the records. A hosted copy takes the update with `pnpm exec rer deploy --env-file .env.deploy`. If a hosted update misbehaves and both versions have the same migrations, `pnpm exec rer deploy --put-back VERSION_ID` serves the earlier one again. Never edit or remove a migration that has been applied.

## Leave Lapel

The source is MIT licensed and the data is yours, so nothing has to be cancelled with Lapel's authors.

1. Stop the tools that submit drafts, and revoke their access at `/agents`.
2. Save the history if you need it, using the [local](#back-up-a-local-copy) or [hosted](#hosted-data) steps.
3. For a local copy, run `pnpm exec rer reset --yes`. Then delete the folder, and any backups you should not keep.
4. For a hosted copy, run the command below. It deletes the Worker and its database, and it cannot be undone.

```sh
pnpm exec rer deploy --environment production --remove --env-file .env.deploy
```

Revoke the Cloudflare token and mail key afterwards.

## If something is wrong

| What you see | What to do |
| --- | --- |
| A person has no access to the queue | Check that they are listed under **Reviewers**. A member account from another page is not enough. |
| A reviewer sees no message you shared | They see only drafts shared with them by name, or with all active reviewers, while they had access. Submit a new revision and choose them. |
| An agent's draft for a named reviewer is refused | That person may have left, or joined again since. Check that they are active, then [give the agent their current reference](ONBOARDING.md#let-an-agent-name-a-reviewer). |
| An agent call is refused | Use the table in [Route a message through Lapel](docs/routing.md#if-a-call-is-refused) |
| Deploy names changed files | Commit them, then run the same command again |
| The decision could not be confirmed | Select **Check again**. The message leaves the queue once a decision is recorded. |

`/health` answers when the Worker is running. `pnpm exec rer doctor` checks a local copy without changing it. The [command contract](SEED-COMMAND-CONTRACT.md) lists every flag and exit code.
