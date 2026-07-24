# Platsbanken / JobTech JobSearch API reference

Verified live 2026-07-24. Official docs: https://jobsearch.api.jobtechdev.se
(Swagger UI) and https://gitlab.com/arbetsformedlingen (JobTech Development).

## Access

- **Open data**, no authentication. JobTech's docs state the data is free for
  everyone regardless of purpose. API-key registration is being phased out;
  if the user has a key it is sent as the `api-key` header (env
  `JOBTECH_API_KEY`).
- `robots.txt` does not exist on the API host (JSON 404 — it is an API, not a
  crawled site).
- Rate limiting: 429 on excess; CLI retries with exponential backoff.

## Endpoints

### Search

```
GET https://jobsearch.api.jobtechdev.se/search
```

| Param | Meaning | Notes |
|---|---|---|
| `q` | free-text query | matches headline, body, employer, location; Swedish stemming server-side |
| `limit` | page size | CLI uses 20 (API max 100) |
| `offset` | skip N hits | CLI: `(page-1)*20` |
| `published-after` | ISO timestamp `YYYY-MM-DDTHH:MM:SS` | verified working; CLI derives it from `--jobage` |
| `occupation-name` | taxonomy concept_id | e.g. `oHyy_M2j_HUP` = Specialistläkare (verified); repeatable |
| `remote` | `true` filters remote-friendly ads | not surfaced as a CLI flag |

Response: `{ total: { value }, hits: [...] }`. Per hit:

| Field | Path |
|---|---|
| id | `id` (numeric string) |
| title | `headline` |
| company | `employer.name` (fallback `employer.workplace`) |
| location | `workplace_address.municipality` → `region` → `country` |
| date | `publication_date` (ISO) |
| url | `webpage_url` → `https://arbetsformedlingen.se/platsbanken/annonser/<id>` |

### Detail

```
GET https://jobsearch.api.jobtechdev.se/ad/<id>
```

Returns the full ad object. Fields used: `description.text` (plain text, no
HTML), `application_deadline`, `employment_type.label`, `occupation.label` +
`occupation.concept_id`, `number_of_vacancies`, `application_details.url`,
`workplace_address.{municipality,region}`. 404 → JSON error body with
`cause.code = "404"` (CLI maps to NOT_FOUND).

## Taxonomy concept-ids

Resolved once at build time (2026-07-24) from live ads:

| Concept | ID |
|---|---|
| Specialistläkare | `oHyy_M2j_HUP` |

The taxonomy API (`taxonomy.api.jobtechdev.se/v1/taxonomy/main/concepts`)
ignores the `q` param for filtering (returns the full list); resolving more
concept-ids is easiest by reading `occupation.concept_id` from a matching live
ad, or by downloading the full occupation-name list once and grepping it.

## Quirks

- `total.value` is an object (`{value: N}`), not a number.
- Chief-title words like "överläkare" appear in headlines/body but often not
  in the `occupation` taxonomy label (ads are typed as Specialistläkare) — so
  free-text `q` finds more leadership ads than an occupation filter alone.
- The typeahead endpoint (`/complete`) indexes only current ad vocabulary; it
  returned nothing for "överläkare" on a day when full-text search found 14 —
  don't use it for coverage decisions.
