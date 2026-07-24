# varbi-cli

Zero-dependency bun CLI for searching jobs across Varbi ATS tenants (Swedish
healthcare regions + Swedish/Finnish universities) via their public per-tenant
RSS feeds.

```bash
bun install          # dev types only (typescript, @types/bun)
bun run typecheck
bun run test         # contract tests are offline; live-smoke does 1 feed fetch
bun run src/cli.ts search -q "professor anestesiologi" --format table
bun run src/cli.ts detail ki:953001 --format plain
```

Architecture mirrors the other portal skills: `src/cli.ts` (flags/dispatch),
`src/helpers.ts` (fetch with backoff, RSS/detail parsers, tenant config),
`src/commands/{search,detail}.ts`. Search fetches each selected tenant's feed
(no server-side search exists) and filters client-side; detail joins the ad
page's `quick-info-*` table with the feed item's full text. See
`../url-reference.md` for endpoint docs.
