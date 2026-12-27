# Run Lapel locally

A local copy runs on one computer and sends no email. Use it to review your own messages or to try the whole flow before hosting Lapel.

Allow 500 MB to 1 GB of downloads and 1 to 3 GB of disk space the first time. Later starts reuse the downloads.

## Start

Without a checkout, run this line. It creates a folder named `run-lapel`.

```sh
curl -fsSL https://runeditrun.com/install.sh | sh -s -- dev just-every/run-lapel
```

In a checkout you already have, use Node 22.20.0 and pnpm 10.12.4.

```sh
pnpm install --frozen-lockfile
pnpm exec rer dev
```

The rest of these guides write `pnpm exec rer`. If you used the installer and have no pnpm, write `~/.local/bin/rer` in its place. Run commands from the Lapel folder.

A first start can take several minutes. If it is interrupted, run the same command again and it continues. When Lapel is ready it prints two addresses.

- `RER_READY` is the address of the app.
- `RER_OPEN` signs in the owner on this computer. Treat it as a password and keep it out of logs and messages.

## Choose the owner

A first `rer dev` creates a local owner with a placeholder address. To use a real address, run setup before the first start.

```sh
pnpm exec rer setup --owner-email you@example.com
pnpm exec rer dev
```

Setup does not mail that address. Running it again keeps the owner, the data and the private settings.

## Stop and start again

```sh
pnpm exec rer dev --stop
pnpm exec rer dev
```

In a terminal you can also press Control and C. The queue is still there when you return. A local copy stops by itself after 12 hours without activity, and nothing starts it again for you. Drafts expire on time whether or not it is running.

## Review as someone else

Invite a person under **Manage**, then **Reviewers**. The page says that no email was sent. While Lapel is running, print a link that opens it as that person.

```sh
pnpm exec rer dev --as reviewer@example.com
```

Open it in a separate browser profile to keep your own session. Once they are active, add a new message as the owner and share it with that person by name. Messages added earlier stay closed to them. This is a way to see what a reviewer sees. Someone on another device needs a [hosted copy](OPERATIONS.md#host-it).

## Where things are kept

| Place | Holds |
| --- | --- |
| `.wrangler/state` | The local database with drafts, decisions and people |
| `.dev.vars` | Private settings, readable only by you |
| `.rer/local` and `.seed/installer` | Bookkeeping for `rer` |
| `exports` | Backups you make |

Git ignores all of these. Anyone who can read the folder can open the queue as its owner.

## Start over

Reset deletes the local database, its people and the private settings. It keeps the source, the installed packages and anything in `exports`. [Make a backup](OPERATIONS.md#back-up-a-local-copy) first if you may want the history.

```sh
pnpm exec rer dev --stop
pnpm exec rer reset --yes
```

## If it does not start

| What you see | What to do |
| --- | --- |
| A port is busy | Choose a free one with `pnpm exec rer dev --port 8790` |
| The sign-in page appears instead of the queue | Open the `RER_OPEN` link again, or run `pnpm exec rer dev` to print it |
| A tool or setting is missing | Run `pnpm exec rer doctor`, which reports problems and changes nothing |
| The database is missing | Leave the folder as it is and [restore a backup](OPERATIONS.md#restore-a-local-copy) |

`pnpm exec rer dev --help` lists the flags. The [command contract](SEED-COMMAND-CONTRACT.md) has the full detail for every command.
