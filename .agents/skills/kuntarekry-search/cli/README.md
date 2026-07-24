# kuntarekry-cli

Zero-dependency bun CLI for Kuntarekry.fi (Finland, municipal + wellbeing-county board).

```bash
bun install        # dev types only
bun run typecheck
bun test           # includes one live smoke test
bun run src/cli.ts search -q "ylilääkäri" --format table
bun run src/cli.ts detail 732401 --format plain
```

See `../SKILL.md` for the full flag reference and `../url-reference.md` for
endpoint documentation (including why no LAURA client-id is needed).
Personal use — keep request volume low.
