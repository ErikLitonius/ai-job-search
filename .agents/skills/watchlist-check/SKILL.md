---
name: watchlist-check
version: 1.0.0
description: >
  Use this skill to poll the curated watchlist of career pages that never hit
  job boards — retained executive-search firms (WittKieffer, Korn Ferry,
  GatenbySanderson, Odgers), Norwegian health-trust Webcruiter portals,
  university chair pages, hyvinvointialue employers, and Track B intakes
  (McKinsey APD, Swiss Re, Rock Health) — via fetch-and-diff plus deadline
  tracking. Trigger phrases: watchlist, check watchlist, chair searches,
  executive search, retained search, search firms, headhunter roles,
  konsulentbyrå, hakuvahti, bevaka sidor, deadline check.
context: fork
enabled: true  # set to false to have /scrape skip the watchlist
allowed-tools: Bash(bun run .agents/skills/watchlist-check/cli/src/cli.ts *)
---

# Watchlist Check Skill (all markets)

Polls a **curated YAML watchlist** (`watchlist.yaml` in this directory) of
~20 pages where senior roles appear that never reach job boards — US chair
searches at retained firms, NHS medical-director searches, Norwegian trust
portals, consulting intakes. One skill instead of a dozen micro-scrapers.
**Zero runtime dependencies.**

This is deliberately **not** a `search`/`detail` portal: its commands are
`check` (poll + emit events) and `list` (show entries/state, offline).
`/scrape` should run `check` once per run and treat the emitted events like
scraped jobs (the results shape and dedupe-friendly event ids match).

## Three entry modes

| Mode | What happens | Why |
|---|---|---|
| `diff` | fetch → strip scripts/styles/comments → hash → compare with stored state | ordinary public pages |
| `deadline` | no fetch needed — emits when a **cycle date in the YAML** enters its lead window | consulting/APD intakes are calendar-driven; a diff-only poll would miss a deadline published months ago |
| `manual` | never fetched — emits a periodic reminder (default every 14 days) | Cloudflare-challenged hosts (WittKieffer, AAMC — verified 2026-07-24) and JS-only SPAs (Webcruiter): **we do not fight bot protection**, we remind the user to look in a browser |

## Commands

```bash
# Poll everything (first run records baselines silently)
bun run .agents/skills/watchlist-check/cli/src/cli.ts check --format table

# One market or track (what /scrape's market loop passes)
bun run .agents/skills/watchlist-check/cli/src/cli.ts check -m US -t A
bun run .agents/skills/watchlist-check/cli/src/cli.ts check -m Remote-EU -t B

# Single entry; entries + state overview (offline)
bun run .agents/skills/watchlist-check/cli/src/cli.ts check -e kornferry-portal
bun run .agents/skills/watchlist-check/cli/src/cli.ts list
```

Flags: `--market/-m`, `--track/-t A|B`, `--entry/-e <id>`,
`--format/-f json|table|plain` (default `json`).

## Output

`check` emits `{ meta: { count, page, checked, errors }, results: [...] }`.
Each event carries the standard `id/title/company/location/date/url` keys
(location is null — these are pages, not postings) plus `market`, `track`,
`reason` (`content-changed` | `deadline-upcoming` | `manual-check-due`),
`deadline`, and `notes`. Event ids are date-stamped
(`<entry>:<date>` / `<entry>:deadline:<date>`) so `/scrape`'s dedupe treats
each change/cycle as one new item.

Per-entry fetch failures land in `meta.errors` without failing the run —
a 403 appearing there means a host's bot posture changed: flip that entry
to `mode: manual` rather than fighting it.

Errors are written to **stderr** as `{ "error": "...", "code": "..." }` with
exit code `1`.

## State & maintenance

- State: `job_scraper/watchlist_state.json` (hashes + reminder stamps),
  created automatically. Deleting it just re-baselines.
- **Edit `watchlist.yaml` to curate** — the schema is documented in the file
  header. Keep it at ~10–25 entries; every fetched entry costs one polite
  request per run (1 s apart).
- Deadline entries whose dates are **ESTIMATED** (the McKinsey cycles) must
  be verified on the linked page when their lead window opens — correct the
  YAML date then.
- First run after a fresh clone emits no `content-changed` events (baseline
  recording); deadline and manual events fire immediately when due.

## Notes

- The Cloudflare-blocked hosts (careerconnect.aamc.org, wittkieffer.com)
  were probed for legitimate machine-readable side doors on 2026-07-24:
  AAMC challenges everything including robots.txt; WittKieffer's declared
  sitemap, WP-JSON and feeds are all challenged and its candidate portal is
  auth-gated. Both stay `manual` — do not attempt to defeat the challenges.
- Webcruiter trust pages are JS-rendered SPAs (nothing to diff server-side);
  their content also flows into the NAV stilling-feed (planned P2 build,
  `docs/RETARGET_PLAN.md` §3).
- Retained-search reality check: many chair assignments never appear on any
  portal — the watchlist mitigates but proactive outreach remains the main
  channel at this seniority (tracker models "search firm contact").
