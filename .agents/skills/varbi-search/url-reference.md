# Varbi URL Reference

Multi-tenant ATS; every fact below verified live 2026-07-24.

## Hosts and endpoints

| Purpose | URL | Notes |
|---|---|---|
| Feed (all open ads) | `https://<tenant>.varbi.com/what:rssfeed/` | RSS 2.0; language segments (`/en/`, `/se/`) optional and ignored; no query params (silently ignored — filtering is client-side) |
| Ad detail | `https://<tenant>.varbi.com/en/what:job/jobID:<n>/` | server-rendered HTML; `/en/` does NOT translate content |
| Apply | `https://<tenant>.varbi.com/se/what:login/jobID:<n>/type:job/apply:1/` | derivable from jobID |

## Configured tenants

| Tenant | Employer | Market | Feed size (2026-07-24) |
|---|---|---|---|
| regionstockholm | Region Stockholm | SE | 356 |
| vgregion | Västra Götalandsregionen | SE | 291 |
| ki | Karolinska Institutet (KI) | SE | 95 |
| uu | Uppsala universitet | SE | 71 |
| lu | Lunds universitet | SE | 88 |
| oulunyliopisto | Oulun yliopisto | FI | 25 |
| uef | Itä-Suomen yliopisto | FI | 20 |

Any other Varbi tenant works for `detail` (the tenant comes from the id/URL);
`search` only iterates this configured list (edit `TENANTS` in
`cli/src/helpers.ts` to add one).

## Feed structure

RSS 2.0, UTF-8, no namespaces, no CDATA. Per `<item>` exactly:
`title`, `link`, `description`, `pubDate`, `guid`.

- `description` = the **full ad text**, plain text with literal newlines, no
  HTML tags. Entities can be **double-escaped** (author-typed quotes arrive as
  `&amp;quot;`) — the parser decodes to fixpoint.
- `pubDate` = RFC 822 `Mon, 20 Jul 2026 00:00:00 +0200` — always midnight
  local; parse the date components directly (a UTC round-trip shifts the day).
- `link`/`guid` = `https://<tenant>.varbi.com/en/what:job/jobID:<n>/` — extract
  id with `jobID:(\d+)`. IDs come from one global sequence shared by all
  tenants; ads disappear from the feed when closed.
- Employer only appears in `<channel><title>`: strip the prefix
  `Nya lediga jobb hos ` (SE) / `Avoimet työpaikat: ` (FI).
- **No location, deadline, department, or employment type in the feed** —
  detail page only.
- Server caches feeds ~1 h (`Cache valid until` comment in body); `<ttl>5</ttl>`
  is not honored server-side. Channel `<language>` lies (`sv-se` even on FI
  tenants).

## Detail page anchors

No schema.org JSON-LD. Parse the `quick-info-*` table rows — class names are
stable English slugs (`<tr class="quick-info-<key>"><th>label</th><td>value</td>`):

| Class key | Field | Format |
|---|---|---|
| `town` | Ort / city | text |
| `county` | Län | text |
| `published` | published date | ISO `YYYY-MM-DD` |
| `ends` | sista ansökningsdag / deadline | ISO `YYYY-MM-DD` |
| `type-of-employment` | anställningsform | text |
| `hours`, `pay`, `number-of-positions`, `working-hours`, `reference-number`, `contact-list`, `union-representative`, `country` | present on some ads | text (contact cells concatenate people with no delimiter — treat as opaque) |

Not every row appears on every ad. Title: first `<h1>`. `og:description` is a
~160-char truncated lede — the full text comes from the feed item instead
(the CLI's `detail` fetches page + feed and joins them).

## Quirks

- Links absolute, always `/en/`, always trailing slash.
- Finnish tenants mix Finnish- and English-language ads in one feed; detect
  per item, not per feed.
- `(tenant, jobID)` is the stable dedupe key; the CLI emits it as
  `tenant:jobID`.
- Feeds are large (148 KB–1.5 MB); requests send `Accept-Encoding: gzip`.
- robots.txt only disallows named SEO bots (Semrush, Ahrefs, Yandex, …);
  no `User-agent: *` restrictions, no Crawl-delay.
