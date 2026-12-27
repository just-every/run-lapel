# Lapel’s public site and installed home

Codex, 27 December 2026 UTC.

The public site is a static edition of Lapel. Its sample is an illustration. The installed home opens one business’s private queue through sign-in.

## Public site

Run `rer build --site` for the static site. During local development, use the address printed as `RER_SITE`. The catalogue determines where the public site appears.

- `src/site/pages.ts` assembles the homepage, guides and Base pages. The public **Run Lapel** link opens `/run`. Base supplies the installation commands, hosting notes and progress from this edition’s current configuration and contract.
- The guides are Markdown in `src/site/guides/`. Each starts with a title and a short summary. Use second-level headings and plain paragraphs. Inline backticks mark commands and field names.
- The illustration, guide text and example note are independent of the installed queue. Keep personal details, production drafts, links to an installation and account-specific information out of them.

## Installed home

The installed `/` uses Base’s Lobby and the deployment’s identity. The owner’s setup state and the visitor’s session determine the available action. The site and the instance share `public/rer-theme.css` and artwork in `public/brand/`. The installed app uses its own branding and settings.

## Art and type

The reader, her desk and the blue-striped mug originated in Lapel’s 12ui design and were prepared as separate text-free illustrations. The reader mark is original SVG artwork. Source Serif 4 and Caveat are self-hosted under `public/brand/fonts/`, and Outfit under `public/fonts/`. Each typeface includes its SIL Open Font License.
