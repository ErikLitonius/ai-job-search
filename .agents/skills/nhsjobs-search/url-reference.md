# NHS Jobs England URL Reference

All facts verified live 2026-07-24. Node/Express app behind CloudFront —
no WAF, no bot challenge, cookie-less requests work.

## Endpoints

| Purpose | URL |
|---|---|
| Search | `GET https://www.jobs.nhs.uk/candidate/search/results?keyword=<q>&sort=publicationDateDesc&language=en[&location=<l>&distance=<mi>][&page=<n>]` |
| Detail | `GET https://www.jobs.nhs.uk/candidate/jobadvert/<REF>` |

robots.txt does not exist (the path serves a generic HTML page) — no
directives either way; keep volume polite.

## Search params

`keyword`, `location`, `distance` (miles, needs location), `page` (1-based,
10/page), `sort` (`publicationDateDesc`, `closingDate`, `salaryAsc/Desc`),
`language` (`en`/`cy` — pin `en`). **No posted-within/jobage filter exists**
(such params are silently ignored) — sort newest-first and cut off
client-side. Other filter params exist (`contractType`, `payBand`,
`staffGroup=MEDICAL_AND_DENTAL`, `workingPattern`, …) but are unused by the
CLI.

Total count: `h1#search-results-heading` aria-label `"N jobs found for …"`.

## Search-result card anchors (all `data-test` attributes — stable)

Card container: `li … data-test="search-result"`. Fields:

| Field | Anchor |
|---|---|
| id + URL | `a[data-test="search-result-job-title"]` href → `/candidate/jobadvert/{REF}`; normalize URL to that path (hrefs carry the query string) |
| title | same anchor's text |
| employer | `div[data-test="search-result-location"] > h3` first text node |
| location | `.location-font-size` inside that block |
| salary | `li[data-test="search-result-salary"] strong` + trailing unit text |
| posted / closing | `li[data-test="search-result-publicationDate"/"search-result-closingDate"] strong` |
| contract / pattern | `li[data-test="search-result-jobType"/"search-result-workingPattern"] strong` |

Salary/dates blocks are conditional — guard for absence.

## Detail-page anchors (element ids; **no JSON-LD**)

The details block renders **twice** (mobile + desktop) — take the first
match. Ids: `heading` (h1 title), `employer_name`, `closing_date` ("The
closing date is 03 August 2026"), `date_posted`, `fixed_salary` **or**
`range_salary` (banded/Agenda-for-Change ads use the range id — check both),
`contract_type`, `trac-job-reference`
(employer's own ref, differs from the URL ref), `job_overview`,
`job_description`, `about_organisation`, `employer_address_line_1…5`.
Apply link: `a[id^="apply-"]` (route varies), href may be relative.

## Dates & quirks

- Cards: `9 August 2026` (no zero-pad); detail: `03 August 2026` — one
  parser handles both, emitted as ISO.
- HTML entities escaped throughout (`&amp;`, `&#39;`).
- Ref prefixes encode source ATS (`C9…` Trac, `U…`/`E…` others) — shape is
  `[A-Za-z0-9-]+`, don't assume more.
- Welsh locale shares paths — always pass `language=en`.
- Partner API (NHSBSA) is org-gated: flagged, not used.
