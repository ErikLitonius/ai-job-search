# platsbanken-cli

Zero-dependency bun CLI for the JobTech JobSearch API (Platsbanken, Sweden).

```bash
bun install        # dev types only
bun run typecheck
bun test           # includes one live smoke test against the open API
bun run src/cli.ts search -q "överläkare anestesi" --format table
bun run src/cli.ts detail 31207711 --format plain
```

See `../SKILL.md` for the full flag reference and `../url-reference.md` for
the API documentation. Open data — no key needed; `JOBTECH_API_KEY` is passed
through as the `api-key` header if set.
