---
name: kuntarekry-search
version: 1.0.0
description: >
  Use this skill to search for jobs in Finland on Kuntarekry.fi — the national
  municipal and wellbeing-county (hyvinvointialue) recruitment portal, the
  main channel for public-healthcare physician and chief-physician posts
  (ylilääkäri, osastonylilääkäri, apulaisylilääkäri, erikoislääkäri). Trigger
  phrases: jobs in Finland, Finnish jobs, Kuntarekry, kunnan työpaikat,
  avoimet työpaikat, työpaikkahaku, ylilääkäri, osastonylilääkäri,
  lääkärin työpaikat, hyvinvointialue työpaikat, töitä
  Helsingissä/Tampereella/Oulussa.
context: fork
enabled: true  # set to false to keep this portal installed but have /scrape skip it
allowed-tools: Bash(bun run .agents/skills/kuntarekry-search/cli/src/cli.ts *)
---

# Kuntarekry Search Skill (Finland)

Search live job listings from **Kuntarekry.fi**, Finland's municipal +
wellbeing-county recruitment portal — where public-sector physician and
chief-physician (ylilääkäri) posts are advertised. Parses the server-rendered
search page; ad details come from the schema.org JSON-LD block each ad page
embeds. No authentication, no API key, **zero runtime dependencies**.

> The plan anticipated harvesting a LAURA portal-API client-id from the
> frontend; at build time (2026-07-24) the site turned out to render results
> server-side with a plain `desc` query param, so no client-id is needed at
> all. `robots.txt` is `Allow: /`.

## Personal use

Public pages, permissive robots.txt — still, keep volume low: a handful of
requests per run, no bulk collection.

## When to use this skill

- Search Finnish municipal/county openings by free text (title, employer, place)
- Filter by posting age
- Get the full description, deadline, and employer of a specific ad

## Commands

### Search job listings

```bash
bun run .agents/skills/kuntarekry-search/cli/src/cli.ts search --query "<text>" [flags]
```

Key flags:
- `--query <text>` / `-q <text>` — **required.** Free-text search. Include the
  city in the query (e.g. `"ylilääkäri Helsinki"`) — no separate location flag.
- `--jobage <days>` — published within N days (client-side filter on the
  posting date; the portal has no age parameter).
- `--page <n>` — 1-indexed page, 24 results per page.
- `--limit <n>` / `-n <n>` — cap results emitted (client-side).
- `--format json|table|plain` — default `json`.

### Fetch full job detail

```bash
bun run .agents/skills/kuntarekry-search/cli/src/cli.ts detail <id|slug|url> [--format json|plain]
```

Accepts the `id` from `search` results (the portal's ext-id in any casing —
`732401`, `ESPOO-03-1210-26`, `Pirha-01-4517-26`, `siso-10205`), a job slug,
or a full `kuntarekry.fi/fi/tyopaikat/...` URL. Bare tokens are resolved via
the site's ext-id lookup API first, then retried as a slug if the lookup
doesn't know them.

## Usage examples

```bash
# Chief-physician posts nationally
bun run .agents/skills/kuntarekry-search/cli/src/cli.ts search -q "ylilääkäri" --format table

# Ward-chief posts, last 14 days
bun run .agents/skills/kuntarekry-search/cli/src/cli.ts search -q "osastonylilääkäri" --jobage 14 --format table

# Anesthesiology specialists in Helsinki
bun run .agents/skills/kuntarekry-search/cli/src/cli.ts search -q "anestesiologia Helsinki" --format table

# Full details for a specific ad
bun run .agents/skills/kuntarekry-search/cli/src/cli.ts detail 732401 --format plain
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

- Search results come from `<job-card>` elements inside the
  `<job-list variant="grid">` container; a second, promoted-jobs list
  ("Mainostetut työpaikat") on the same page is excluded.
- `location` is `null` in search results (not carried in the card attributes);
  Finnish public-sector titles conventionally name the city — and `detail`
  returns proper `location`/`region` fields from JSON-LD.
- Search results carry a `deadline` field (application closes) as an extra.
- The site pages via a growing `limit` param (24/48/72…), not an offset;
  `--page 2` fetches 48 and returns the second 24 — deep paging costs
  proportionally more, keep to the first few pages.
- Detail pages embed schema.org `JobPosting` JSON-LD; `hiringOrganization` is
  sometimes a plain string (handled). Expired ads lose the block → NOT_FOUND.
- Swedish/English UI variants exist (`/se/`, `/en/`); the CLI uses `/fi/`.
