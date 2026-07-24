---
name: biospace-search
version: 1.0.0
description: >
  Use this skill to search BioSpace (jobs.biospace.com) — the US
  pharma/biotech job board — for physician-relevant industry roles (Track B):
  Medical Director, Senior/Executive Medical Director, Chief Medical Officer,
  medical affairs, medical monitor, pharmacovigilance. Trigger phrases:
  BioSpace, pharma jobs, biotech jobs, medical director pharma, CMO biotech,
  medical affairs jobs, industry physician jobs, drug safety physician,
  clinical development physician.
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/biospace-search/cli/src/cli.ts *)
---

# BioSpace Search Skill (US pharma/biotech, Track B)

Search **BioSpace** (`jobs.biospace.com`) — the US pharma/biotech board that
carries the senior industry-physician ads (Medical Director and up at
BioMarin/Regeneron/Amgen-class employers). Madgex platform, server-rendered,
**zero runtime dependencies**.

> ⚠️ **Personal use only.** The board sits behind a passive CloudFront CDN
> with no bot challenge, and robots.txt allows the search/detail/RSS paths
> (only email/preview paths are disallowed). Keep volume low — one search
> page + occasional detail fetches per run.

## When to use this skill

- Search US pharma/biotech physician-executive roles (Track B taxonomy)
- Filter to doctorate-required or North-America-located postings via facets
- Get a posting's full description, dates, and the direct apply URL

## Commands

### Search job listings

```bash
bun run .agents/skills/biospace-search/cli/src/cli.ts search --query "<text>" [flags]
```

Key flags:
- `--query <text>` / `-q <text>` — **required.** Keyword search.
- `--facet <slug>` — optional Madgex facet path slug. Useful values:
  `doctorate-phd-md` (required education — the physician filter),
  `north-america`, `working-from-home`, `clinical`, `medical-affairs`,
  `pharmaceutical`, `biotechnology`, `full-time`, or a US state slug
  (`california`, `massachusetts`, …).
- `--jobage <days>` — **not supported by this board** (no date filter, no
  dates in search results, relevance-only sort with no sort control). The
  flag is accepted for contract parity but has no effect; use `detail` for
  dates, and rely on `/scrape`'s dedup for novelty detection.
- `--page <n>` — 1-indexed page, 20 results per page.
- `--limit <n>` / `-n <n>` — cap results emitted.
- `--format json|table|plain` / `-f` — default `json`.

### Fetch full job detail

```bash
bun run .agents/skills/biospace-search/cli/src/cli.ts detail <id|url> [--format json|plain]
```

`id` is the numeric job ID from `search` results (e.g. `3058007`); a full
`jobs.biospace.com/job/...` URL also works. Detail joins the page's
schema.org JSON-LD JobPosting (title, dates, org, description) with its
dataLayer (real city/state, salary text, **direct apply URL** — which never
exists as an on-page link).

## Usage examples

```bash
# Physician-gated medical-director roles
bun run .agents/skills/biospace-search/cli/src/cli.ts search -q "medical director" --facet doctorate-phd-md --format table

# CMO roles
bun run .agents/skills/biospace-search/cli/src/cli.ts search -q "chief medical officer" --format table

# Remote-friendly medical monitor roles
bun run .agents/skills/biospace-search/cli/src/cli.ts search -q "medical monitor" --facet working-from-home

# Pharmacovigilance physician roles in North America
bun run .agents/skills/biospace-search/cli/src/cli.ts search -q "pharmacovigilance physician" --facet north-america

# Full details (incl. dates + apply URL) for one posting
bun run .agents/skills/biospace-search/cli/src/cli.ts detail 3058007 --format plain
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

- **Search results carry `date: null`** — the listing HTML has no posting
  date; `detail` returns `date` (datePosted) and `deadline` (validThrough,
  ~30 days after posting).
- Geography params are a trap: the site's own `countrycode=US` link param is
  a no-op — use facet slugs (or filter client-side downstream).
- Despite the US focus, EU postings appear (a Munich ad ranked #1 for
  "medical director" at build time) — `/rank` should read `location`.
- Extra fields beyond the shared contract: `salary`, `snippet` on results;
  `deadline`, `employmentType`, `salary`, `applyUrl` on detail.
- One quality signal for `/rank`: `--facet doctorate-phd-md` pre-filters to
  the physician-credential tier of the board.
