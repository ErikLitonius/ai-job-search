# watchlist-check Reference

Not a single-portal skill — this documents the watchlist mechanism and the
per-entry sources. The curated entry list itself lives in `watchlist.yaml`
(schema in its header comment); state in `job_scraper/watchlist_state.json`.

## Mechanism

- **diff entries:** one GET per run (browser UA, 15 s timeout, 3 backoff
  retries on 429/5xx, 1 s politeness delay between entries). The body is
  normalized — `<script>/<style>/<noscript>/<!-- -->` stripped (kills CSRF
  tokens/timestamps), tags stripped, whitespace collapsed — then SHA-256
  hashed. Hash change ⇒ `content-changed` event. First sighting records the
  baseline silently. An optional per-entry `match` regex hashes only its
  matches (the lever for pages with volatile chrome around a stable list).
- **deadline entries:** pure calendar logic — `deadline: YYYY-MM-DD` emits
  `deadline-upcoming` from `lead_days` (default 60) before the date until
  the date itself, with a stable event id per cycle (dedupe collapses
  repeats). Past deadlines go quiet; `list` shows them as expired.
- **manual entries:** never fetched. `manual-check-due` fires when
  `recheck_days` (default 14) has elapsed since the last reminder.
- Per-entry fetch failures accumulate in `meta.errors` and never abort the
  run — the failure text is the early-warning signal for bot-posture
  changes.

## Source status at build time (2026-07-24)

| Entry | Status |
|---|---|
| wittkieffer.com | Cloudflare challenge on all data paths (sitemap, WP-JSON, feeds); candidate portal (Salesforce) auth-gated → `manual` |
| careerconnect.aamc.org | Cloudflare managed challenge zone-wide incl. robots.txt → `manual`, 30-day cadence |
| candidate.webcruiter.com (OUS 241110, UNN 1555937200, Helse Nord 8038, Helse Vest) | JS-rendered SPA, no public API → `manual`; content reaches the NAV stilling-feed (P2) |
| Korn Ferry, GatenbySanderson (/job-search/), Odgers, HSJ, jobs.helsinki.fi, hus.fi, Swiss Re, careers.munichre.com, digital.health (/jobs on www) | `diff` — all baselined clean on 2026-07-24's first run |
| tuni.rekrytointi.com (Tampere) | empty 200 body to non-browser clients → `manual` |
| rockhealth.com/jobs/ | 301s to Rock Health Advisory; jobs.rockhealth.com NXDOMAIN — board's home unclear → `manual`, verify + correct |
| jobs.advamed.org | 403 to plain fetches → `manual` |
| BMJ Careers | www.bmjcareers.com serves a mismatched TLS cert; bmj.com/careers 403 → `manual` |
| McKinsey APD / Insight | APD page times out for plain fetches → `manual`; separate `deadline` entries carry ESTIMATED cycle dates (typical mid-July / spring) — **verify and correct when the lead window opens** |

## Maintenance recipes

- Host starts 403ing → flip its entry to `mode: manual` (do not fight
  challenges; that rule comes from `docs/RETARGET_PLAN.md` §6.1).
- Page diffs too noisily → add a `match` regex around its job-list markup.
- New cycle announced → update/add the `deadline` entry with the real date.
- Re-baseline everything → delete `job_scraper/watchlist_state.json`.
