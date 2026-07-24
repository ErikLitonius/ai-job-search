---
name: platsbanken-search
version: 1.0.0
description: >
  Use this skill to search for jobs in Sweden on Platsbanken
  (Arbetsförmedlingen) via the official open JobTech JobSearch API — physician
  and healthcare-leadership roles included (överläkare, specialistläkare,
  verksamhetschef). Trigger phrases: jobs in Sweden, Swedish jobs, Platsbanken,
  Arbetsförmedlingen, lediga jobb, lediga tjänster, sök jobb, platsannonser,
  läkarjobb, överläkare, verksamhetschef, jobb i Stockholm/Göteborg/Malmö.
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/platsbanken-search/cli/src/cli.ts *)
---

# Platsbanken Search Skill (Sweden)

Search live job listings from **Platsbanken** — Sweden's official national job
board (Arbetsförmedlingen) — through the **JobTech JobSearch API**. Near-total
national coverage including all 21 regions' healthcare employers. Open data,
explicitly free for any purpose, no authentication, **zero runtime dependencies**.

> Unlike scraped portals, this is an official public API: no personal-use
> caveat needed. The API may return 429 on excessive volume; the CLI backs off
> automatically. An optional API key (being phased out by JobTech) is passed
> through from `JOBTECH_API_KEY` if set.

## When to use this skill

- Search Swedish job openings by free text (title, specialty, employer, city)
- Filter by posting age or by JobTech occupation concept-id
- Get the full description, deadline, and apply link of a specific ad

## Commands

### Search job listings

```bash
bun run .agents/skills/platsbanken-search/cli/src/cli.ts search --query "<text>" [flags]
```

Key flags:
- `--query <text>` / `-q <text>` — **required.** Free-text search. Location is
  part of the query (e.g. `"överläkare Stockholm"`) — there is no separate
  location flag.
- `--jobage <days>` — published within N days (maps to the API's `published-after`).
- `--occupation <concept_id>` — optional JobTech taxonomy filter,
  e.g. `oHyy_M2j_HUP` (Specialistläkare).
- `--page <n>` — 1-indexed page, 20 results per page.
- `--limit <n>` / `-n <n>` — cap results emitted (client-side).
- `--format json|table|plain` — default `json`.

### Fetch full job detail

```bash
bun run .agents/skills/platsbanken-search/cli/src/cli.ts detail <id|url> [--format json|plain]
```

`id` is the numeric ad ID from `search` results (e.g. `31207711`); a full
`arbetsformedlingen.se/platsbanken/annonser/...` URL also works. Returns the
full description, application deadline, employment type, and apply URL.

## Usage examples

```bash
# Senior physician (anesthesia & intensive care) roles nationally
bun run .agents/skills/platsbanken-search/cli/src/cli.ts search -q "överläkare anestesi" --format table

# Department-chief roles in Stockholm, last 14 days
bun run .agents/skills/platsbanken-search/cli/src/cli.ts search -q "verksamhetschef Stockholm" --jobage 14 --format table

# All specialist-physician ads matching anestesi via the taxonomy filter
bun run .agents/skills/platsbanken-search/cli/src/cli.ts search -q "anestesi" --occupation oHyy_M2j_HUP --format table

# Medical-director roles (Track B, industry)
bun run .agents/skills/platsbanken-search/cli/src/cli.ts search -q "medicinsk chef" --jobage 30 --format table

# Full details for a specific ad
bun run .agents/skills/platsbanken-search/cli/src/cli.ts detail 31207711 --format plain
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

- Data source: `jobsearch.api.jobtechdev.se` (JobTech, Arbetsförmedlingen).
  Open data — "free for everyone, regardless of purpose".
- Free-text `q` matches headline, body, employer, and location words; Swedish
  inflections are handled server-side.
- The ad `url` points at the public Platsbanken page
  (`arbetsformedlingen.se/platsbanken/annonser/<id>`).
- `detail` descriptions are plain text straight from the API (no HTML parsing).
- Page size is fixed at 20; `--page` maps to the API's `offset`.
