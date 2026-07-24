# legejobber.no endpoint reference

Verified live 2026-07-24. legejobber.no is run by Tidsskriftet (Norwegian
Medical Association journal); the frontend is knockout.js over JSON endpoints.

## Access

- `robots.txt`: `User-agent: * / Allow: /` with only `/admin` and `/epi`
  disallowed — search and ad pages are permitted.
- No authentication for search or ad pages. Keep volume personal-use-low.

## Search

```
POST https://legejobber.no/api/webadsearch
Content-Type: application/json
```

Body (all keys required — the endpoint 500s Object-reference errors on a
partial object):

```json
{
  "propertyFilter": [],
  "resultPage": 1,
  "resultCount": 20,
  "selectedSpecialties": [],
  "selectedCounties": [],
  "selectedMunicipalities": [],
  "selectedCategories": [],
  "selectedJobTypes": [],
  "searchString": "anestesiologi"
}
```

- `resultPage` is 1-indexed; `resultCount` is the page size (site default 20).
- `searchString` free text matches titles, employers, places, and speciality
  names. There is **no posting-age parameter** — the CLI filters client-side.
- The filter-id arrays correspond to the site's facet checkboxes
  (speciality/county/etc. numeric ids, loaded dynamically); left empty by the
  CLI, since free text covers the use cases. Discovered but not used.
- Errors surface as HTTP 200 with a non-null `errorMessage` field — check it.

Response:

```
{ totalCount, currentCount, currentPage,
  data: { searchResult: [ ... ] }, errorMessage }
```

Per result:

| Field | Path | Note |
|---|---|---|
| id | `id` | numeric string |
| title | `title` | |
| company | `customerName` | may carry trailing whitespace |
| location | `county` | fylke granularity |
| date | `publishDateUnixEpoch` | ms epoch → ISO date |
| deadline | `applyByDateUnixEpoch` | ms epoch → ISO date |
| jobType | `typeJob` | "Fast stilling" / "Midlertidig" / … |
| specialities | `specialityNames[]` | |
| ~~url~~ | `url` | **tracking redirect** (`marked.legejobber.no/redirect.spark`) — do not use; build `https://www.legejobber.no/Annonse/?wid=<id>` instead |

## Detail

```
GET https://www.legejobber.no/Annonse/?wid=<id>
```

- Works **without** the `wk` tracking key that the redirect appends.
- Server-rendered page embedding a schema.org **JobPosting JSON-LD** block:
  `title`, `description` (HTML), `datePosted`, `validThrough`,
  `employmentType`, `hiringOrganization.name`,
  `jobLocation.address.addressLocality`. The CLI parses this instead of the
  page markup.
- Extra anchors used: `<div class="specialities">` (comma-separated list) and
  the apply link `<a class="... tm__apply-job-trigger ..." href="...">`
  (employer ATS, usually Webcruiter).
- An expired or unknown `wid` renders a page without JobPosting JSON-LD
  (or redirects to `/soknadsfristen-for-denne-stillingen-er-gatt-ut/`) →
  the CLI reports NOT_FOUND.

## Quirks

- The pre-filtered specialty list pages (`/spesialitet/anestesiologi/`) are
  empty shells filled by XHR — scrape the API, not the HTML.
- The search response nests a second `currentCount` inside `data` that can
  disagree with the top-level one (top-level = requested page size logic;
  `data.searchResult.length` is authoritative).
- JSON-LD `baseSalary` is present but usually "Ikke oppgitt" (not stated).
