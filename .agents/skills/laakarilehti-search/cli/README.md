# laakarilehti-cli

Zero-dependency bun CLI for searching Lääkärilehti työpaikat
(tyopaikat.laakarilehti.fi) via its anonymous JSON API.

```bash
bun install          # dev types only (typescript, @types/bun)
bun run typecheck
bun run test         # contract tests offline; live-smoke does 1 API request
bun run src/cli.ts search -q "ylilääkäri" --format table
bun run src/cli.ts detail 1544 --format plain
```

Architecture mirrors the other portal skills: `src/cli.ts` (flags/dispatch),
`src/helpers.ts` (defensive jsonFetch — the SPA catch-all 200s on every
path, payload mappers, client-side matchers), `src/commands/{search,detail}.ts`.
One API request fetches the whole (tiny) board; filtering is client-side.
Empty results are normal — see `../url-reference.md`.
