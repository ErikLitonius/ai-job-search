# Läkarkarriär URL Reference

All facts verified live 2026-07-24. The Läkartidningen path
`lakartidningen.se/lakarkarriar/` is a stub that links out — the real board
is **`lakarkarriar.se`** (WordPress 6.9.x, custom `hopp` theme on the Arto
platform; custom post type `hopp_listing`). Not a job-board SaaS.

## Endpoints

| Purpose | URL | Notes |
|---|---|---|
| Whole board | `GET https://lakarkarriar.se/` | ALL listings (~49) server-rendered on one page; **no pagination anywhere** |
| RSS feed | `GET https://lakarkarriar.se/jobb/feed/` | all items; hourly update period |
| Detail (internal only) | `GET https://lakarkarriar.se/jobb/<slug>/` | **`--compressed` required** (origin gzips regardless of Accept-Encoding; the CLI sends gzip Accept-Encoding) |
| Facets (optional) | `/?hopp_listing_speciality%5B%5D=<slug>&hopp_listing_region%5B%5D=<slug>` | value sets are dynamic (only specialties with live ads render) — the CLI ignores facets and filters client-side |

WordPress `?s=` search **excludes** the listing post type (0 job hits) —
keyword matching must be client-side.

## robots.txt

`User-agent: *`: only `/wp-admin/` disallowed, **`Crawl-delay: 10`** (the CLI
waits 10 s between its two search requests). A separate "Block AI Bots"
section disallows `/` for named training crawlers (GPTBot, ClaudeBot, CCBot,
PerplexityBot, …) — a personal search client under `*` is permitted, but keep
volume minimal and the UA a plain browser string.

## HTML card anchors

Card: `<a class="Teaser Teaser--listing[ Teaser--boosted]" href="…">` inside
`li.ContentItemList-item`.

| Field | Anchor |
|---|---|
| title | `h3.Teaser-heading` |
| specialty | 1st `span.Teaser-contextItem` |
| region | 2nd `span.Teaser-contextItem` (e.g. "Sverige, Region Skåne") |
| deadline | `time.Teaser-timestamp--expiration@datetime` (ISO 8601 +02:00) — always use the attribute, never the Swedish text |
| id | `data-content-item-id` (internal cards) or `data-event-data='{"listingId":N}'` (outbound) — the CLI prefers the `/jobb/<slug>/` slug |
| URL | the card `href` — internal `/jobb/<slug>/` **or** the employer's external ATS (varbi, jobbnorge, Platsbanken, region sites) |
| employer | **not in the markup anywhere** — inferred from the apply-URL hostname |
| sponsored | class `Teaser--boosted` / `rel="sponsored"` (label "Jobb i fokus") |

## RSS item structure

`title` (entity-encoded), `link` (= **apply URL**, external ATS for most),
`guid` (= canonical `https://lakarkarriar.se/jobb/<slug>/` — stable dedupe
key), `pubDate` (RFC 822 UTC), `content:encoded` (CDATA full body;
`description` is empty). No specialty/region/deadline in the feed.

**Join:** HTML card `href` ↔ RSS `link` (outbound cards) or `guid` (internal
cards); the CLI indexes items under both keys, query-string/trailing-slash
normalized.

## Detail page (internal listings only)

**No JSON-LD.** Anchors: `h1.ContentHead-heading` (title),
`div.ContentHead-deck` (summary), `div.Body` (body), `dl.MetaBox-details`
with `dt.MetaBox-detailsTerm` labels ("Sista ansökningsdag" → `<time
datetime>`, "Specialitet") — the MetaBox renders **twice**, first hit wins.
Apply link: often just an `<a>` in the body pointing off-site.

## Quirks

- Most listings are **outbound-only** (no lakarkarriar detail page) — the
  CLI's `detail` returns `EXTERNAL_LISTING` for those.
- RSS channel says `lang="en-US"` despite Swedish content — ignore.
- Deadlines cluster at `23:59:00 +02:00`.
- Sister pages `/ovriga-annonser/` and `/arbetsplatsprofiler/` are not jobs.
