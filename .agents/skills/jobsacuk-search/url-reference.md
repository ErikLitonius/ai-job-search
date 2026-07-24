# jobs.ac.uk endpoint reference

Verified live 2026-07-24.

## Access

- `robots.txt`: only `/job/feedback/` and `/enhanced/fp/` disallowed; `/search/`
  and `/job/` are permitted.
- **RSS feeds are gone.** The historical public feeds
  (`/feeds/subject-areas/health-and-medical`, `/feeds`, `/rss`) all return 404
  (HTML error page) as of 2026-07-24. If they come back, an RSS consumer would
  be cheaper than the HTML scrape below.
- No authentication. Keep volume personal-use-low.

## Search

```
GET https://www.jobs.ac.uk/search/?keywords=<q>&pageSize=25&startIndex=<n>
```

| Param | Meaning | Notes |
|---|---|---|
| `keywords` | keyword query | |
| `pageSize` | results per page | site default 25 |
| `startIndex` | 1-based index of the first result | CLI: `(page-1)*pageSize+1` |
| `sortOrder` | 0/1/2 (sort tabs) | observed in page links; labels unverified — CLI leaves it at the default |
| `activeFacet` etc. | facet form fields | not used by the CLI |

Server-rendered results. Per-result anchors (split on
`class="j-search-result__result…"`):

| Field | Anchor |
|---|---|
| id + url | first `<a href="/job/<CODE>/<slug>">` — CODE is the stable public job id |
| title | text of that `<a>` |
| department | `div.j-search-result__department` |
| company | `div.j-search-result__employer` (name inside `<b>`) |
| location | plain `<div>Location: …</div>` |
| salary | `div.j-search-result__info` after `<strong>Salary:</strong>` |
| date placed | `<strong>Date Placed: </strong>13 Jul` (year-less) |
| closes | `span.j-search-result__date--blue` (year-less) |

Year-less dates: the CLI resolves "13 Jul" → ISO by assuming posting dates are
past and closing dates are future (±14-day slack before rolling the year).

## Detail

```
GET https://www.jobs.ac.uk/job/<CODE>          (301 → canonical slug URL)
```

The page embeds several `application/ld+json` blocks; the CLI scans for the
one with `"@type": "JobPosting"`: `title`, `description` (HTML),
`datePosted`, `validThrough`, `employmentType`,
`hiringOrganization.name` + `.department.name`,
`jobLocation.address.addressLocality`. An expired/unknown code renders no
JobPosting block → NOT_FOUND.

## Quirks

- The employer logo GIF path in JSON-LD is relative-era legacy; ignore.
- `employmentType` is a comma-joined string ("Full Time,Part Time,Permanent"),
  not an array.
- Salary strings use `&pound;` entities on the list page — decoded by the CLI.
