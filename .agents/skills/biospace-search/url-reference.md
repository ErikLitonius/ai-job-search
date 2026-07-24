# BioSpace URL Reference

All facts verified live 2026-07-24. Madgex board (jobseekers-frontend) behind
AWS CloudFront + ALB — passive CDN only, no challenge, no required cookies.

## Endpoints

| Purpose | URL | Notes |
|---|---|---|
| Search | `GET https://jobs.biospace.com/jobs/[{facet}/][{page}/]?keywords=<q>` | 20/page, page is a PATH segment (1-indexed; omit for page 1); facets are path slugs |
| Detail | `GET https://jobs.biospace.com/job/<id>/<slug>/` | `/job/<id>/` alone redirects to the slug URL |
| RSS | `GET /jobsrss/?keywords=<q>` | real but **first 20 results only**, no pagination, `postedwithin` ignored — poller use only (carries pubDate) |

robots.txt: `/jobs/`, `/job/`, `/jobsrss/` allowed; only `/invalid-request/`,
`/analytics/`, `*/emailjob/*`, `*/previewjob/*` disallowed. Sitemap index at
`/sitemapindex.xml`.

## Search params & facets

`keywords` is the only working query param. **Decoys (verified no-ops):**
`countrycode`, `postedwithin`, `sort` — relevance-only ordering, no date
filter, hence no `--jobage` support (documented in SKILL.md).

Facet path slugs (from `ul.facet-links`, stackable as path segments):
Industry `biotechnology|pharmaceutical|healthcare|non-profit`; Discipline
`clinical|science-r-and-d|medical-affairs|regulatory|quality|…`; Location
`california|new-york|massachusetts|…|north-america|asia|working-from-home`;
Education **`doctorate-phd-md`**; Position type `full-time`.

## Search-result card anchors

Card: `li.lister__item` with `id="item-{jobId}"` (the CLI splits on that id
attribute, capturing the id).

| Field | Anchor |
|---|---|
| title + URL | `h3.lister__header > a` — **href is whitespace/newline-padded, strip it**; relative |
| company | `li.lister__meta-item--recruiter` (fallback: `img.lister__logo@alt` minus " logo") |
| location | `li.lister__meta-item--location` |
| salary | `li.lister__meta-item--salary` (minority of cards) |
| snippet | `p.lister__description` (truncated) |
| date | **absent** — search HTML has no dates |

The `<head>` dataLayer also carries `CurrentPageJobIds` (note: `\x2d`-escaped
keys on the SEARCH page — regex it, never JSON.parse).

## Detail page

One `<script type="application/ld+json">` JobPosting:
`title`, `datePosted` (ISO UTC), `validThrough` (closing, ~posting+30d),
`hiringOrganization.name`, `employmentType` (**double-encoded**: a JSON
string like `"[\"FULL_TIME\"]"`), `description` (HTML),
`jobLocation[].address.addressCountry` (**country only** — no city).

The detail page's GTM dataLayer (valid JSON, unlike the search page's —
but note its string values are JSON-escaped in the page source: URLs arrive
with `\u002F` in place of every `/` and must be unescaped after extraction)
supplies what JSON-LD lacks: `LocationDescription` (real city/state),
`SalaryDescription`, `ApplicationURL` (**the only apply link** — the on-page
button is a login-gated POST), `JobDatePosted`, `Discipline`,
`Required Education`. The CLI extracts these per-key by regex.

## Quirks

- Detail "Start date" in the HTML `dl` is the posting-live date, NOT an
  employment start date — don't surface it as such.
- RSS `guid` includes UTM params — strip query strings before dedupe;
  canonical key is the numeric job id.
- RSS `<title>` is `"{Company}: {Job Title}"`.
- `&amp;` entities throughout.
- Corpus ~3,900 jobs; "medical director" ≈ 1,145 hits (2026-07-24).
