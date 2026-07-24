# jobbnorge-cli

Zero-dependency bun CLI for searching jobs on Jobbnorge (Norwegian
universities + public sector) via the free, no-auth Jobbnorge public API v3.

```bash
bun install          # dev types only (typescript, @types/bun)
bun run typecheck
bun run test         # contract tests are offline; live-smoke does 1 API call
bun run src/cli.ts search -q "professor" -e uio,uib,ntnu,uit --format table
bun run src/cli.ts detail 305695 --format plain
```

Architecture mirrors the other portal skills: `src/cli.ts` (flags/dispatch),
`src/helpers.ts` (fetch with backoff, payload mapping, employer aliases),
`src/commands/{search,detail}.ts`. Search pulls the open set in one request
(optionally employer/period-scoped) and filters client-side — the API's `term`
param only matches titles. There is no per-job endpoint: `detail` scans the
list; the full ad text only exists behind the ad URL. See
`../url-reference.md`.
