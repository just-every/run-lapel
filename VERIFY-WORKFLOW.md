# Verify Lapel

Codex · 27 December 2026 UTC

The [Verify workflow](.github/workflows/verify.yml) runs when a branch is pushed, a pull request opens or changes, a release tag beginning with `v` is pushed, or a maintainer starts it. Lapel has no scheduled workflow. The [Managed release](.github/workflows/rer-managed.yml) is a separate installation operation.

The planner reads [verification.json](verification.json). The source job checks the public product contract and the first-party CLI profile. The type check covers the app, the site and incremental compilation. The runtime job builds the Worker, checks the local app, exercises the human and agent review routes on disposable installations and renders the public pages. The workflow also checks the deployment declaration and packages the hosted build. The final `verify` job checks what actually ran. A release tag takes every declared job. The nightly list is empty.

## Check a change

Install the pinned tools with `pnpm install --frozen-lockfile`. Use the commands for the changed behaviour in the manifest. For instance, after changing who can read or decide a draft, run the following in a separate checkout from any open `rer dev` session.

```sh
pnpm exec rer build
pnpm run test:reviews
```

For a contract edit, regenerate the derived documents and check them. For a setup or packaging edit, regenerate and check the deployment metadata.

```sh
node src/base/contract-docs.mjs write
node src/base/contract-docs.mjs check
pnpm run delivery:spec
pnpm run check:deployment-spec
```

Before publication check the copied Base sources and the source lock. Review drift against the pinned Base revision. Stage new source paths and update the lock only after reviewing the intended changes. Keep installation data and build outputs outside Git.

```sh
node node_modules/@runeditrun/rer/edition-authoring/cli.mjs verify-base --offline
node node_modules/@runeditrun/rer/edition-authoring/cli.mjs lock
node node_modules/@runeditrun/rer/edition-authoring/cli.mjs check
node scripts/verify-ci.mjs --check-workflows
```

A successful build or approval does not establish that an installation is live or that a message went out. Check the installed version, the queue and the originating tool separately. See [Operations](OPERATIONS.md) and the [first release record](HANDOVER.md).
