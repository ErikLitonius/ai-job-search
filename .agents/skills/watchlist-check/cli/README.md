# watchlist-cli

Zero-dependency bun CLI polling a curated YAML watchlist of career pages
that never hit job boards. Three modes: fetch-and-diff, calendar deadlines,
and manual-check reminders for bot-protected hosts.

```bash
bun install          # dev types only (typescript, @types/bun)
bun run typecheck
bun run test         # offline contract tests + a hermetic live smoke
                     # (temp watchlist + temp state, 1 fetch to example.com)
bun run src/cli.ts check --format table
bun run src/cli.ts list
```

Layout: `src/cli.ts` (flags/dispatch), `src/helpers.ts` (flat-YAML-subset
parser, normalize+hash, deadline/manual scheduling, state I/O),
`src/commands/{check,list}.ts`. Entries live in `../watchlist.yaml`; state
in `job_scraper/watchlist_state.json` at the repo root. `WATCHLIST_FILE` /
`WATCHLIST_STATE_FILE` env vars override both (used by the tests). See
`../url-reference.md` for the mechanism and per-source status.
