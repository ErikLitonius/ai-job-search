---
name: jobsacuk-search
version: 1.0.0
description: >
  Use this skill to search for UK academic and clinical-academic jobs on
  jobs.ac.uk — professorships, chairs, clinical lectureships, and research
  leadership across UK universities and medical schools. Trigger phrases:
  academic jobs UK, university jobs UK, jobs.ac.uk, clinical professor,
  clinical lecturer, chair of anaesthesia, professorship UK, clinical academic
  posts, lectureship, readership, higher education jobs UK, medical school
  jobs.
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/jobsacuk-search/cli/src/cli.ts *)
---

# jobs.ac.uk Search Skill (United Kingdom)

Search live listings from **jobs.ac.uk**, the UK's academic job board and the
main channel for clinical-academic posts (chairs, professorships, clinical
lectureships). Parses the server-rendered search page; ad details come from
the schema.org JSON-LD block each ad page embeds. No authentication,
**zero runtime dependencies**.

> The site's advertised public RSS feeds (e.g.
> `/feeds/subject-areas/health-and-medical`) were removed — they returned 404
> as of 2026-07-24 — so this skill scrapes the HTML search instead.

## ⚠️ Personal use only

This reads public pages of a private site. `robots.txt` allows these paths
(verified 2026-07-24; only `/job/feedback/` and `/enhanced/fp/` are
disallowed), but keep volume low — a handful of requests per run, no bulk
collection, no commercial use. Run it on your own responsibility.

## When to use this skill

- Search UK academic/clinical-academic openings by keyword
- Filter by posting age
- Get the full description and closing date of a specific ad

## Commands

### Search job listings

```bash
bun run .agents/skills/jobsacuk-search/cli/src/cli.ts search --query "<text>" [flags]
```

Key flags:
- `--query <text>` / `-q <text>` — **required.** Keyword search. Include the
  place in the query if needed (e.g. `"professor anaesthesia London"`) — no
  separate location flag.
- `--jobage <days>` — placed within N days. The site has no age parameter, so
  this filters client-side on the "Date Placed" value.
- `--page <n>` — 1-indexed page, 25 results per page.
- `--limit <n>` / `-n <n>` — cap results emitted (client-side).
- `--format json|table|plain` — default `json`.

### Fetch full job detail

```bash
bun run .agents/skills/jobsacuk-search/cli/src/cli.ts detail <code|url> [--format json|plain]
```

`code` is the job code from `search` results (e.g. `DSF922`); a full
`jobs.ac.uk/job/...` URL also works. Returns the full description, department,
employment type, and closing date.

## Usage examples

```bash
# Clinical professorships in anaesthesia
bun run .agents/skills/jobsacuk-search/cli/src/cli.ts search -q "clinical professor anaesthesia" --format table

# Chairs (any discipline keyword), last 30 days
bun run .agents/skills/jobsacuk-search/cli/src/cli.ts search -q "chair of anaesthesia" --jobage 30 --format table

# Clinical lectureships in London
bun run .agents/skills/jobsacuk-search/cli/src/cli.ts search -q "clinical lecturer London" --format table

# Full details for a specific job code
bun run .agents/skills/jobsacuk-search/cli/src/cli.ts detail DSF922 --format plain
```

## Output formats

| Format | Best for |
|--------|----------|
| `json` | Default — programmatic use, passing codes to `detail` |
| `table` | Quick human-readable scanning |
| `plain` | Reading a single job's full detail (`detail` command) |

All errors are written to **stderr** as `{ "error": "...", "code": "..." }` and
the process exits with code `1`.

## Notes

- **RSS feeds removed:** the site's historical public feeds returned 404 as of
  2026-07-24 (see `url-reference.md`), which is why this skill scrapes the
  HTML search page.
- `--jobage` keeps cards whose "Date Placed" failed to parse (permissive by
  design — a card is never dropped for a formatting quirk).
- Job codes are short alphanumerics (e.g. `DSF922`); `detail` accepts the code
  alone and follows the redirect to the canonical slug URL.
- Search results also carry `department`, `salary`, and `deadline` fields
  (extras on top of the standard contract shape).
- List-page dates are year-less ("13 Jul"); the CLI resolves them to ISO dates
  (postings resolve into the past, deadlines into the future).
- Detail pages embed schema.org `JobPosting` JSON-LD — parsing is
  markup-change-resistant. An expired ad has no JSON-LD → NOT_FOUND.
- Salaried NHS-linked posts (honorary consultant contracts etc.) appear here
  when tied to a university; pure NHS trust vacancies live on NHS Jobs / Trac
  instead (separate skill).
