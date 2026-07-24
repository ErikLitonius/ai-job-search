# jobsacuk-cli

Zero-dependency bun CLI for jobs.ac.uk (UK academic / clinical-academic board).

```bash
bun install        # dev types only
bun run typecheck
bun test           # includes one live smoke test
bun run src/cli.ts search -q "clinical professor anaesthesia" --format table
bun run src/cli.ts detail DSF922 --format plain
```

See `../SKILL.md` for the full flag reference and `../url-reference.md` for
endpoint documentation (including why this scrapes HTML: the site's RSS feeds
were removed). Personal use — keep request volume low.
