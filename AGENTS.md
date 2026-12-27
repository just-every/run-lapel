# Lapel: agent instructions

Lapel is a Run Edit Run seed at just-every/run-lapel: a product its company runs or
changes to fit. `rer VERB` means
`npx -y --cache .rer-home/npm @runeditrun/rer@PIN VERB`, `PIN` being the version in `package.json`.

## Launch for review

`rer dev` gives a local look and sets up a fresh checkout itself: allow ten minutes, rerun if it times out.
Give the owner `RER_READY`'s address; `RER_OPEN` is a credential for the owner alone. Stop it with
`rer dev --stop`.

## Set up for a company

Follow [bring-it-up](https://github.com/runeditrun/agent-harness/blob/main/skills/bring-it-up/SKILL.md) with the
company's records: `rer install`, `rer setup --answers PATH --non-interactive` (private mode-0600 JSON keyed by
`rer-setup.json`), `rer deploy`, `rer smoke`. `rer signin` prints the owner's one-time link, `--as operator` a
member link for checking a deploy, `--mail` sends the owner's sign-in mail. An agent's regular work never uses a
person's session: it calls `/mcp` with its Business token or its own grant from `rer agent-grant issue` (up to 90
days). If the door lacks the tool or the grant answers 404, add the tool or
[wire the grant](https://github.com/runeditrun/base/blob/main/modules/agent-door/ADOPTING.md#installer-issued-agent-grants).
Secrets go in a mode-0600 `--env-file`, never `deploy.json`, a command line or Git. The owner's alone: a provider
sign-in or approval click, a payment, a legal commitment.

## Change it

Read `CONTRACT.md`, then change anything to fit. Every private route and server function checks the session and role
itself. Applied migrations never change; schema changes go in new numbered files. CI runs `rer verify`. Keep the
[agent door](https://github.com/runeditrun/base/blob/main/modules/agent-door/ADOPTING.md) current.

## Update and data

[take-update](https://github.com/runeditrun/agent-harness/blob/main/skills/take-update/SKILL.md) merges a release;
a pin move is `node /path/to/base/foundation/pin-move.mjs --to VERSION`, then regenerate the source lock last.
Lapel has no import screen. Follow the [operations guide](OPERATIONS.md#back-up-a-local-copy) for local archives
and the limits of hosted data.

<!-- The sections above are Base's, regenerated from Base's foundation/template/AGENTS.md. Everything below is this seed's own and is kept as it is. -->

## Work on Lapel

Lapel records one person's opinion on the tone of one exact revision. Start with `README.md`. Setup is in `ONBOARDING.md`,
and `docs/routing.md` shows an agent's whole job.

- `src/lapel/queue/` owns revisions, decisions and expiry. `src/lapel/people/` owns reviewer access.
- `src/lapel/door/` holds the agent tools. `src/lapel/http.ts` serves the app in `src/lapel/app/`.
- Keep the tone decision with a person. Agent tools never approve, return, invite or remove.
- Reviewers see the words and their situation. Never show them the source, the submitter, other people or the history.
- Lapel gets no way to send a message. An outcome is a report from the source and grants nothing.
- A changed word, audience or sharing choice is a new revision. Stored text and recorded decisions never change.
- Access ends in the same transaction that removes a person. A new invitation never reopens older drafts.
- Use invented messages in tests. Never copy real drafts, names or addresses into the repository.

Run `pnpm run typecheck` after a code change. `pnpm run test:reviews` needs a current `pnpm run build`.

Pinned reference: https://github.com/runeditrun/base/blob/a4492b07312521036c1ae6f57fa4bc959d7721fc/TANSTACK-START-MIGRATION.md
Native-session/runtime evidence: https://github.com/runeditrun/base/tree/a4492b07312521036c1ae6f57fa4bc959d7721fc/default-seed
