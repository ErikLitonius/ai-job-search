---
name: varbi-search
version: 1.0.0
description: >
  Use this skill to search open positions at Swedish healthcare regions and
  Swedish/Finnish universities that recruit through the Varbi ATS (Region
  Stockholm, Västra Götalandsregionen, Karolinska Institutet, Uppsala, Lund;
  Oulun yliopisto, Itä-Suomen yliopisto) — including combined clinical-academic
  posts (professor förenad med överläkare). Trigger phrases: Varbi, university
  jobs Sweden, professor positions, lediga jobb region, lediga anställningar
  universitet, professor anestesiologi, överläkare region, avoimet työpaikat
  yliopisto, professori, yliopiston työpaikat.
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/varbi-search/cli/src/cli.ts *)
---

# Varbi Search Skill (Sweden + Finland, multi-tenant)

Search live openings across **Varbi** tenants — the recruitment ATS used by
Swedish healthcare regions and Nordic universities. One skill covers seven
tenants: `regionstockholm`, `vgregion`, `ki`, `uu`, `lu` (SE) and
`oulunyliopisto`, `uef` (FI). This is where combined clinical-academic posts
(professor förenad med överläkare) appear at the source. Public per-tenant
RSS feeds, **zero runtime dependencies**.

> Varbi feeds are public and their robots.txt only blocks named SEO crawlers.
> Feeds are server-cached ~1 hour — there is no point polling more often, and
> `/scrape`-level volume (one fetch per tenant per run) is well within polite
> use.

## When to use this skill

- Search SE region / SE+FI university openings by free text
- Watch for professorships and clinical-academic combination posts
- Get the full description, deadline, and location of a specific ad

## Commands

### Search job listings

```bash
bun run .agents/skills/varbi-search/cli/src/cli.ts search --query "<text>" [flags]
```

Key flags:
- `--query <text>` / `-q <text>` — **required.** Client-side keyword filter:
  every word must appear (case-insensitive) in the ad title or full ad text.
  The feeds have no server-side search.
- `--tenant <slugs>` / `-t` — comma-separated tenant subset
  (e.g. `-t regionstockholm,vgregion`). Default: all seven.
- `--jobage <days>` — published within N days.
- `--page <n>` — 1-indexed page, 20 results per page (merged across tenants,
  newest first).
- `--limit <n>` / `-n <n>` — cap results emitted.
- `--format json|table|plain` — default `json`.

### Fetch full job detail

```bash
bun run .agents/skills/varbi-search/cli/src/cli.ts detail <tenant:jobID|url> [--format json|plain]
```

`id` is the `tenant:jobID` pair from `search` results (e.g. `ki:953001`); a
full `<tenant>.varbi.com/...jobID:<n>/` URL also works. Returns description,
deadline (sista ansökningsdag), town/county, employment type, and apply URL.

## Usage examples

```bash
# Combined clinical-academic professorships, all tenants
bun run .agents/skills/varbi-search/cli/src/cli.ts search -q "professor anestesiologi" --format table

# Senior physician roles in the two big healthcare regions, last 14 days
bun run .agents/skills/varbi-search/cli/src/cli.ts search -q "överläkare" -t regionstockholm,vgregion --jobage 14 --format table

# Finnish university professorships
bun run .agents/skills/varbi-search/cli/src/cli.ts search -q "professori" -t oulunyliopisto,uef --format table

# Verksamhetschef roles at Region Stockholm
bun run .agents/skills/varbi-search/cli/src/cli.ts search -q "verksamhetschef" -t regionstockholm --format table

# Full details for a specific ad
bun run .agents/skills/varbi-search/cli/src/cli.ts detail ki:953001 --format plain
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

- **Search results carry `location: null`** — Varbi feeds don't include
  location; run `detail` to get town/county from the ad page.
- Result `id` is `tenant:jobID` (job IDs share one global sequence across
  tenants, but the tenant is needed to fetch the ad).
- Employer comes from the feed's channel title (e.g. "Karolinska Institutet
  (KI)"), not per-item data.
- Feeds list **all currently-open ads** (no cap): from ~20 (uef) to ~350
  (regionstockholm) items. Closed ads leave the feed — `detail` then returns
  the quick-info fields but `(no description)`.
- The `/en/` URL segment does not translate ad content; ads appear in their
  authored language (Swedish tenants are Swedish-only, Finnish tenants mix
  Finnish and English — query accordingly).
- Deadline/dates on detail pages are ISO `YYYY-MM-DD`.
- Extra fields beyond the shared contract: `tenant`, `market` (SE/FI) on every
  result; `county`, `employmentType`, `applyUrl` on detail.
