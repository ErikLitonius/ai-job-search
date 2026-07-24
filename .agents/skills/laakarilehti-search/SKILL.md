---
name: laakarilehti-search
version: 1.0.0
description: >
  Use this skill to search Lääkärilehti työpaikat (tyopaikat.laakarilehti.fi)
  — the Finnish Medical Association journal's physician job board, where
  senior physician ads concentrate. Trigger phrases: Lääkärilehti, lääkärin
  työpaikat, lääkärintyöpaikat, ylilääkäri, osastonylilääkäri,
  erikoislääkäri, avoimet lääkärin virat, physician jobs Finland, Finnish
  doctor jobs, anestesiologia työpaikat.
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/laakarilehti-search/cli/src/cli.ts *)
---

# Lääkärilehti Search Skill (Finland)

Search **Lääkärilehti työpaikat** (`tyopaikat.laakarilehti.fi`) — the Finnish
Medical Association journal's board — through its anonymous JSON API (Django
REST backend behind the Vue frontend). **Zero runtime dependencies.**

> The API is anonymous and unprotected, and robots.txt carries no
> restrictions. One API request fetches the whole board. Keep the
> personal-use posture anyway: this is not an officially documented API.

**Small-board reality:** this is a premium-priced niche board — often fewer
than ten open ads (two at build time, 2026-07-24). **Empty results are
normal**, and a zero-hit run must not be read as breakage. Its value is that
the ads it does carry are exactly the senior ylilääkäri/osastonylilääkäri
class.

## When to use this skill

- Watch for senior Finnish physician postings (ylilääkäri, erikoislääkäri)
- Get a posting's full description, deadline, and apply link

## Commands

### Search job listings

```bash
bun run .agents/skills/laakarilehti-search/cli/src/cli.ts search --query "<text>" [flags]
```

Key flags:
- `--query <text>` / `-q <text>` — **required.** Client-side keyword filter
  over title, subtitle, employer, specialty, and the full ad text. (The
  server's speciality facet is usually empty on live ads, so text matching
  is the reliable path.)
- `--location <text>` / `-l <text>` — client-side filter over city and
  hyvinvointialue.
- `--jobage <days>` — published within N days.
- `--page <n>` — 1-indexed page, 20 results per page.
- `--limit <n>` / `-n <n>` — cap results emitted.
- `--format json|table|plain` — default `json`.

### Fetch full job detail

```bash
bun run .agents/skills/laakarilehti-search/cli/src/cli.ts detail <id|url> [--format json|plain]
```

`id` is the numeric position ID from `search` results (e.g. `1544`); a full
`tyopaikat.laakarilehti.fi/tyopaikat/...` URL also works.

## Usage examples

```bash
# Senior physician (chief) posts
bun run .agents/skills/laakarilehti-search/cli/src/cli.ts search -q "ylilääkäri" --format table

# Anesthesiology
bun run .agents/skills/laakarilehti-search/cli/src/cli.ts search -q "anestesiologia" --format table

# All physician ads in Turku, last 30 days
bun run .agents/skills/laakarilehti-search/cli/src/cli.ts search -q "lääkäri" -l "Turku" --jobage 30

# Full details for one posting
bun run .agents/skills/laakarilehti-search/cli/src/cli.ts detail 1544 --format plain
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

- Employer comes from `company.parent.name` (the direct `company.name` is
  usually empty in the API).
- `deadline` is the ad-window end (`endDate` = hakuaika päättyy); `date` is
  the true insertion timestamp (`createdAt`). Dates are ISO already.
- Extra fields beyond the shared contract: `deadline`, `employmentType`,
  `remote` on results; `subtitle`, `specialties`, `wellbeingArea`, `salary`,
  `applyUrl` on detail.
- The API payload includes named contact persons (email/phone) — the CLI
  deliberately does not surface them.
- Non-Finnish ads appear occasionally (the board briefly carried a Linköping
  ad in English) — don't assume FI locale or geography.
- The web frontend is an SPA whose catch-all answers HTTP 200 with an HTML
  shell on ANY path — the CLI treats non-JSON responses as not-found rather
  than trusting status codes.
