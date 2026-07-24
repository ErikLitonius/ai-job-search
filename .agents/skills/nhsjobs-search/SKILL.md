---
name: nhsjobs-search
version: 1.0.0
description: >
  Use this skill to search NHS Jobs England (jobs.nhs.uk) — the canonical
  source for NHS vacancies including consultant anaesthetist, clinical
  director, and medical director posts. Trigger phrases: NHS jobs, NHS
  vacancies, consultant anaesthetist, clinical director anaesthesia, medical
  director NHS, NHS trust jobs, UK hospital jobs, jobs in London/Manchester
  NHS, anaesthetics consultant vacancy.
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/nhsjobs-search/cli/src/cli.ts *)
---

# NHS Jobs Search Skill (United Kingdom)

Search live vacancies on **NHS Jobs England** (`www.jobs.nhs.uk`) — the
canonical NHS board, including consultant and clinical-director posts.
Server-rendered candidate search, no authentication, **zero runtime
dependencies**.

> ⚠️ **Personal use only.** The site is publicly searchable with no
> robots.txt restrictions found (verified 2026-07-24), and the official
> partner API is organisation-gated (not used here). Keep volume low —
> one search page + occasional detail fetches per run, never a crawl.
> The healthjobsuk.com Trac network remains WebSearch-fallback-only
> (Cloudflare); this skill covers the NHS England side of that gap.

## When to use this skill

- Search NHS vacancies by keyword, optionally near a location
- Track consultant / clinical-director postings
- Get a posting's full description, closing date, salary, and apply link

## Commands

### Search job listings

```bash
bun run .agents/skills/nhsjobs-search/cli/src/cli.ts search --query "<text>" [flags]
```

Key flags:
- `--query <text>` / `-q <text>` — **required.** Keyword search.
- `--location <text>` / `-l <text>` — town/postcode/region (optional).
- `--distance <miles>` — radius, only meaningful with `--location`.
- `--jobage <days>` — the site has **no** posted-within filter; results are
  requested newest-first and cut off client-side, so this filters within the
  current page only.
- `--page <n>` — 1-indexed page, 10 results per page (the site's own size).
- `--limit <n>` / `-n <n>` — cap results emitted.
- `--format json|table|plain` — default `json`.

### Fetch full job detail

```bash
bun run .agents/skills/nhsjobs-search/cli/src/cli.ts detail <ref|url> [--format json|plain]
```

`ref` is the job reference from `search` results (e.g. `C9210-26-0313`); a
full `jobs.nhs.uk/candidate/jobadvert/...` URL also works. Returns the
overview/duties/about-employer sections, closing date, salary, contract type,
the employer's own Trac reference, and the apply link.

## Usage examples

```bash
# Consultant anaesthetist posts nationally, newest first
bun run .agents/skills/nhsjobs-search/cli/src/cli.ts search -q "consultant anaesthetist" --format table

# Clinical-director roles posted in the last 14 days
bun run .agents/skills/nhsjobs-search/cli/src/cli.ts search -q "clinical director anaesthesia" --jobage 14

# Anaesthetics within 20 miles of London
bun run .agents/skills/nhsjobs-search/cli/src/cli.ts search -q "anaesthetics" -l London --distance 20 --format table

# Medical-director track (Track B adjacent)
bun run .agents/skills/nhsjobs-search/cli/src/cli.ts search -q "medical director" --format table

# Full details for one posting
bun run .agents/skills/nhsjobs-search/cli/src/cli.ts detail C9210-26-0313 --format plain
```

## Output formats

| Format | Best for |
|--------|----------|
| `json` | Default — programmatic use, passing refs to `detail` |
| `table` | Quick human-readable scanning |
| `plain` | Reading a single job's full detail (`detail` command) |

All errors are written to **stderr** as `{ "error": "...", "code": "..." }` and
the process exits with code `1`.

## Notes

- Results are always requested with `sort=publicationDateDesc` and
  `language=en` pinned.
- Job references encode the source ATS (`C9…` = Trac trusts, `U…`/`E…` =
  other employers) — treat them as opaque `[A-Za-z0-9-]+` strings.
- Extra fields beyond the shared contract: `deadline`, `salary`,
  `contractType`, `workingPattern` on results; `employerReference`,
  `applyUrl` on detail.
- Detail pages have no schema.org JSON-LD; parsing rides the page's stable
  element ids (rendered twice — mobile + desktop — first occurrence wins).
- **Applying:** substantive NHS posts use Trac's structured form with a
  person-spec-mapped supporting-information statement, not a CV upload —
  see `06-cover-letter-templates.md` for the drafting rules.
