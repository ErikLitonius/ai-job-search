# lakarkarriar-cli

Zero-dependency bun CLI for searching Läkarkarriär (lakarkarriar.se) —
Läkartidningen's physician job board.

```bash
bun install          # dev types only (typescript, @types/bun)
bun run typecheck
bun run test         # contract tests offline; live-smoke = 2 fetches (~12s,
                     # robots Crawl-delay honored between them)
bun run src/cli.ts search -q "anestesi" --format table
```

Architecture mirrors the other portal skills: `src/cli.ts` (flags/dispatch),
`src/helpers.ts` (fetch with backoff, card/RSS parsers, hostname→employer
map), `src/commands/{search,detail}.ts`. The whole board is one page + one
feed; search fetches both (10 s apart per robots.txt Crawl-delay), joins on
the apply/detail URL, and filters client-side. See `../url-reference.md`.
