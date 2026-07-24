# nhsjobs-cli

Zero-dependency bun CLI for searching NHS Jobs England
(www.jobs.nhs.uk) candidate search — server-rendered HTML, no auth.

```bash
bun install          # dev types only (typescript, @types/bun)
bun run typecheck
bun run test         # contract tests are offline; live-smoke does 1 fetch
bun run src/cli.ts search -q "consultant anaesthetist" --format table
bun run src/cli.ts detail C9210-26-0313 --format plain
```

Architecture mirrors the other portal skills: `src/cli.ts` (flags/dispatch),
`src/helpers.ts` (fetch with backoff, data-test card parser, id-anchored
detail parser), `src/commands/{search,detail}.ts`. The site has no
posted-within filter, so search pins `sort=publicationDateDesc` and applies
`--jobage` client-side. See `../url-reference.md` for anchors.
