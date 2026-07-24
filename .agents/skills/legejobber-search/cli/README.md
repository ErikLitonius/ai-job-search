# legejobber-cli

Zero-dependency bun CLI for legejobber.no (Norway, Tidsskriftet physician board).

```bash
bun install        # dev types only
bun run typecheck
bun test           # includes one live smoke test
bun run src/cli.ts search -q "anestesiologi" --format table
bun run src/cli.ts detail 59645 --format plain
```

See `../SKILL.md` for the full flag reference and `../url-reference.md` for
endpoint documentation. Personal use — keep request volume low.
