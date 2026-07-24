---
name: legejobber-search
version: 1.0.0
description: >
  Use this skill to search for physician jobs in Norway on legejobber.no — the
  Norwegian Medical Association journal's (Tidsskriftet) job board for doctors,
  including senior and leadership roles (overlege, avdelingsoverlege,
  seksjonsoverlege). Trigger phrases: physician jobs Norway, doctor jobs
  Norway, legejobber, ledige legestillinger, ledige stillinger lege, overlege,
  avdelingsoverlege, anestesiologi stilling, legejobb i Oslo/Bergen/Trondheim/
  Tromsø, stillinger for leger.
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/legejobber-search/cli/src/cli.ts *)
---

# Legejobber Search Skill (Norway)

Search live physician job listings from **legejobber.no**, the job board of the
Norwegian Medical Association's journal (Tidsskriftet) — the highest-signal
board for doctor and physician-leadership roles in Norway. Uses the site's own
public JSON search endpoint; ad details come from the schema.org JSON-LD block
each ad page embeds. No authentication, **zero runtime dependencies**.

## ⚠️ Personal use only

This reads public pages of a private organisation's site. `robots.txt` allows
these paths (verified 2026-07-24), but keep volume low — a handful of requests
per run, no bulk collection, no commercial use. Run it on your own responsibility.

## When to use this skill

- Search Norwegian physician openings by free text (specialty, title, employer, place)
- Filter by posting age
- Get the full description, deadline, and apply link of a specific ad

## Commands

### Search job listings

```bash
bun run .agents/skills/legejobber-search/cli/src/cli.ts search --query "<text>" [flags]
```

Key flags:
- `--query <text>` / `-q <text>` — **required.** Free-text search; matches
  titles, employers, places, and specialty names (e.g. `"anestesiologi"`).
  Location goes inside the query (e.g. `"overlege Tromsø"`) — no separate flag.
- `--jobage <days>` — published within N days. The portal has no age
  parameter, so this filters client-side on the posting date.
- `--page <n>` — 1-indexed page, 20 results per page.
- `--limit <n>` / `-n <n>` — cap results emitted (client-side).
- `--format json|table|plain` — default `json`.

### Fetch full job detail

```bash
bun run .agents/skills/legejobber-search/cli/src/cli.ts detail <id|url> [--format json|plain]
```

`id` is the numeric ad ID from `search` results (e.g. `59645`); a full
`legejobber.no/Annonse/?wid=...` URL also works. Returns the full description,
specialities, deadline, employment type, and the Webcruiter apply link.

## Usage examples

```bash
# All anesthesiology postings
bun run .agents/skills/legejobber-search/cli/src/cli.ts search -q "anestesiologi" --format table

# Department-chief roles, last 14 days
bun run .agents/skills/legejobber-search/cli/src/cli.ts search -q "avdelingsoverlege" --jobage 14 --format table

# Senior physician roles in Tromsø
bun run .agents/skills/legejobber-search/cli/src/cli.ts search -q "overlege Tromsø" --format table

# Medical-leadership roles (Track B adjacent)
bun run .agents/skills/legejobber-search/cli/src/cli.ts search -q "medisinsk direktør" --format table

# Full details for a specific ad
bun run .agents/skills/legejobber-search/cli/src/cli.ts detail 59645 --format plain
```

## Output formats

| Format | Best for |
|--------|----------|
| `json` | Default — programmatic use, passing IDs to `detail` |
| `table` | Quick human-readable scanning |
| `plain` | Reading a single job's full detail (`detail` command) |

All errors are written to **stderr** as `{ "error": "...", "code": "..." }` and
the process exits with code `1`.

## Notes

- Search endpoint: `POST /api/webadsearch` with a JSON search object
  (see `url-reference.md`). Results include speciality names and deadlines.
- Detail pages embed a schema.org `JobPosting` JSON-LD block — parsing is
  markup-change-resistant. An expired/removed ad has no JSON-LD → NOT_FOUND.
- Search results carry a tracking-redirect `url`; the CLI replaces it with the
  canonical `https://www.legejobber.no/Annonse/?wid=<id>` page (works without
  the tracking key).
- `location` in search results is the county (fylke); the detail page has the
  street-level address locality.
- Apply links go to the employer's ATS (usually Webcruiter).
