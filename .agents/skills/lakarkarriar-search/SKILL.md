---
name: lakarkarriar-search
version: 1.0.0
description: >
  Use this skill to search Läkarkarriär (lakarkarriar.se) — Läkartidningen's
  physician job board, "Sveriges största jobbsajt för läkare" — for Swedish
  physician and clinical-leadership roles. Trigger phrases: Läkarkarriär,
  Läkartidningen jobb, läkarjobb, lediga läkartjänster, överläkare,
  specialistläkare, verksamhetschef läkare, ST-tjänster, physician jobs
  Sweden, Swedish doctor jobs.
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/lakarkarriar-search/cli/src/cli.ts *)
---

# Läkarkarriär Search Skill (Sweden)

Search **Läkarkarriär** (`lakarkarriar.se`) — the Swedish Medical Association
journal Läkartidningen's job board, where Swedish physician ads concentrate.
Server-rendered WordPress; the whole board (~50 ads) fits on one page plus an
RSS feed. **Zero runtime dependencies.**

> ⚠️ **Personal use only — and note the operator's posture.** robots.txt
> allows `User-agent: *` (only `/wp-admin/` disallowed) with
> **`Crawl-delay: 10`**, but it explicitly blocks AI *training* crawlers
> (GPTBot, ClaudeBot, CCBot, …). A personal job-search client falls under the
> permitted `*` group, and this CLI honors the crawl delay — **each search
> takes ~10 s** (two requests, front page + RSS, with the delay between).
> Keep volume minimal: one search per `/scrape` run, no crawling.

## When to use this skill

- Search Swedish physician ads by keyword, specialty, or region
- Watch for överläkare / verksamhetschef / professor listings
- Get an internal listing's full text and deadline

## Commands

### Search job listings

```bash
bun run .agents/skills/lakarkarriar-search/cli/src/cli.ts search --query "<text>" [flags]
```

Key flags:
- `--query <text>` / `-q <text>` — **required.** Client-side keyword filter
  over title, specialty, region, and the full ad text (WordPress keyword
  search excludes job posts, so there is no server-side alternative).
- `--jobage <days>` — published within N days (from the RSS pubDate).
- `--page <n>` — 1-indexed page, 20 results per page.
- `--limit <n>` / `-n <n>` — cap results emitted.
- `--format json|table|plain` — default `json`.

### Fetch full job detail

```bash
bun run .agents/skills/lakarkarriar-search/cli/src/cli.ts detail <slug|url> [--format json|plain]
```

Only **internal** listings (`lakarkarriar.se/jobb/<slug>/`) have detail
pages — most cards link straight to the employer's ATS. For those, `detail`
returns `EXTERNAL_LISTING` with the outbound URL instead (varbi.com URLs can
go to `varbi-search detail`).

## Usage examples

```bash
# Anesthesia listings
bun run .agents/skills/lakarkarriar-search/cli/src/cli.ts search -q "anestesi" --format table

# Senior physician roles, last 14 days
bun run .agents/skills/lakarkarriar-search/cli/src/cli.ts search -q "överläkare" --jobage 14 --format table

# Professorships (also carried on this board)
bun run .agents/skills/lakarkarriar-search/cli/src/cli.ts search -q "professor" --format plain

# Chief roles in Region Skåne
bun run .agents/skills/lakarkarriar-search/cli/src/cli.ts search -q "verksamhetschef Skåne" --format table

# Full detail for an internal listing
bun run .agents/skills/lakarkarriar-search/cli/src/cli.ts detail <slug-from-search> --format plain
```

## Output formats

| Format | Best for |
|--------|----------|
| `json` | Default — programmatic use, passing ids to `detail` |
| `table` | Quick human-readable scanning |
| `plain` | Reading a single job's full detail (`detail` command) |

All errors are written to **stderr** as `{ "error": "...", "code": "..." }` and
the process exits with code `1`.

## Notes

- **Employer is not structured anywhere on this board** — `company` is
  inferred from the apply-URL hostname (lu.varbi.com → Lunds universitet,
  rvn.se → Region Västernorrland, …) and is `null` when the host is unknown.
- Result `id` is the lakarkarriar slug for internal listings, the numeric
  listing id (or normalized URL) for outbound ones; `url` is the detail page
  for internal listings and the external ATS for outbound ones (also in
  `applyUrl`).
- Extra fields beyond the shared contract: `deadline` (ISO, from the card's
  `<time datetime>`), `specialty`, `applyUrl`, `boosted` (paid "Jobb i fokus"
  placement — sorts first on the site).
- The board also carries non-job categories (stipendier/anslag, praktik-
  överlåtelser) as specialty values — filter by query if unwanted.
- `date` comes from the RSS join; a card missing from the feed keeps
  `date: null` and survives `--jobage` filtering.
