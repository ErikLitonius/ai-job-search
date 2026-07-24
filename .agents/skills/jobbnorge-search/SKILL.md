---
name: jobbnorge-search
version: 1.0.0
description: >
  Use this skill to search for jobs in Norway on Jobbnorge — the public-sector
  and university job board where UiO, UiB, NTNU and UiT post (combined
  professor + overlege posts included) — via the free, no-auth Jobbnorge
  public API. Trigger phrases: jobs in Norway, Norwegian university jobs,
  Jobbnorge, ledige stillinger, ledige stillinger universitet, professor
  anestesiologi Norge, overlege, stipendiat, vitenskapelige stillinger,
  jobb i Oslo/Bergen/Trondheim/Tromsø.
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/jobbnorge-search/cli/src/cli.ts *)
---

# Jobbnorge Search Skill (Norway)

Search live listings from **Jobbnorge** — Norway's public-sector and academic
job board — through the free **Jobbnorge public API v3** (no auth, no key,
official OpenAPI spec). All four big universities (UiO, UiB, NTNU, UiT) post
here, including combined professor/overlege clinical-academic posts.
**Zero runtime dependencies.**

> This is a public API with no usage restrictions found; robots.txt on the
> API host does not exist and the www host only disallows the PDF ad path —
> which this CLI never touches. Keep volume low anyway: search is one API
> request per run.

**Coverage note:** hospitals are NOT on Jobbnorge — Norwegian health trusts
(OUS, UNN, Helse Bergen, …) recruit via Webcruiter, which is covered by the
watchlist skill + `legejobber-search`.

## When to use this skill

- Search Norwegian university/public-sector openings by free text
- Watch UiO/UiB/NTNU/UiT for professorships and academic leadership posts
- Get the structured detail (deadline, employment type, location) of an ad

## Commands

### Search job listings

```bash
bun run .agents/skills/jobbnorge-search/cli/src/cli.ts search --query "<text>" [flags]
```

Key flags:
- `--query <text>` / `-q <text>` — **required.** Client-side keyword filter
  over title/summary/department/employer/job type (the API's own `term`
  search only matches titles). Summaries are truncated (~130 chars), so
  prefer title-shaped words: `professor`, `overlege`, `stipendiat`.
- `--location <text>` / `-l <text>` — client-side filter over the ad's
  municipality/county/area (e.g. `Oslo`, `Tromsø`). Kept separate from
  `--query` on purpose: employer names like "Universitetet i Oslo" would
  otherwise make every UiO ad match a city keyword.
- `--employer <list>` / `-e` — comma-separated: aliases `uio, uib, ntnu, uit,
  oslomet, nmbu, uis, uia` or numeric Jobbnorge employer IDs. Default: all
  employers.
- `--jobage <days>` — published within N days (maps to the API's coarse
  Day/Week period filter plus exact client-side cutoff).
- `--page <n>` — 1-indexed page, 20 results per page.
- `--limit <n>` / `-n <n>` — cap results emitted.
- `--format json|table|plain` — default `json`.

### Fetch job detail

```bash
bun run .agents/skills/jobbnorge-search/cli/src/cli.ts detail <id|url> [--format json|plain]
```

`id` is the numeric ad ID from `search` (e.g. `305695`); a full
`jobbnorge.no/ledige-stillinger/stilling/...` URL also works.

**Limitation:** the public API has no per-job endpoint and no full-text
field — `detail` returns the structured record (deadline, employment type,
location, position count) with the ~130-char `summary` as description and
points to the ad URL for the full text. (The only full-text route, the PDF
endpoint, is disallowed by robots.txt and is not used.)

## Usage examples

```bash
# Professorships at the four big universities
bun run .agents/skills/jobbnorge-search/cli/src/cli.ts search -q "professor" -e uio,uib,ntnu,uit --format table

# Anesthesiology across all public-sector employers
bun run .agents/skills/jobbnorge-search/cli/src/cli.ts search -q "anestesiologi" --format table

# Senior physician roles, last 14 days
bun run .agents/skills/jobbnorge-search/cli/src/cli.ts search -q "overlege" --jobage 14 --format table

# Professorships located in Tromsø specifically
bun run .agents/skills/jobbnorge-search/cli/src/cli.ts search -q "professor" -l "Tromsø" --format table

# Medical faculty leadership at UiO
bun run .agents/skills/jobbnorge-search/cli/src/cli.ts search -q "instituttleder medisin" -e uio --format table

# Full detail for one ad
bun run .agents/skills/jobbnorge-search/cli/src/cli.ts detail 305695 --format plain
```

## Output formats

| Format | Best for |
|--------|----------|
| `json` | Default — programmatic use, passing IDs to `detail` |
| `table` | Quick human-readable scanning |
| `plain` | Reading a single job's detail (`detail` command) |

All errors are written to **stderr** as `{ "error": "...", "code": "..." }` and
the process exits with code `1`.

## Notes

- Data source: `publicapi.jobbnorge.no/v3/Jobs`. Search is **one API request
  per run** (the open set, optionally employer/period-scoped), filtered
  client-side.
- Dates arrive as Norwegian `DD.MM.YYYY` and are emitted as ISO `YYYY-MM-DD`.
  A `deadline` of **`Løpende`** means rolling applications and is passed
  through verbatim.
- Extra fields beyond the shared contract: `deadline`, `department`,
  `jobType` on every result; `employmentType` (Heltid/Deltid + Fast/Vikariat),
  `positionCount`, `description` (summary) on detail.
- Employer IDs were verified live 2026-07-24; to add one, look at any of that
  employer's ads in an unfiltered search and read its `employerID` (see
  url-reference.md).
