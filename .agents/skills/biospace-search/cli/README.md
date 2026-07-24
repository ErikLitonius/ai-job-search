# biospace-cli

Zero-dependency bun CLI for searching BioSpace jobs (jobs.biospace.com, US
pharma/biotech — Madgex board) for physician-relevant industry roles.

```bash
bun install          # dev types only (typescript, @types/bun)
bun run typecheck
bun run test         # contract tests offline; live-smoke does 1 fetch
bun run src/cli.ts search -q "medical director" --facet doctorate-phd-md --format table
bun run src/cli.ts detail 3058007 --format plain
```

Architecture mirrors the other portal skills: `src/cli.ts` (flags/dispatch),
`src/helpers.ts` (fetch with backoff, lister-card parser, JSON-LD + dataLayer
detail join), `src/commands/{search,detail}.ts`. The board has no date filter
and no dates in search HTML (`--jobage` is a documented no-op; `date: null`
on results) — dates and the direct apply URL come from `detail`. See
`../url-reference.md`.
