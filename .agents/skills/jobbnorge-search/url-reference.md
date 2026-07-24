# Jobbnorge URL Reference

All facts verified live 2026-07-24 against the official OpenAPI spec
(`https://publicapi.jobbnorge.no/swagger/v3/swagger.json`).

## Endpoints

| Purpose | URL | Notes |
|---|---|---|
| Search / list | `GET https://publicapi.jobbnorge.no/v3/Jobs` | no auth, no key; omitting `results` returns the ENTIRE open set (~1750 ads, ~2 MB) |
| Per-job detail | — | **does not exist** (`/v3/Jobs/{id}` → 404); the CLI scans the list |
| Ad page (human) | `https://www.jobbnorge.no/ledige-stillinger/stilling/<id>` | Angular-rendered, ~400 chars server-side, **no JSON-LD** — not scrapeable |
| Full-text PDF | `/ledige-stillinger/joblisting/pdf/<id>` | **robots.txt-disallowed — never use** |

## Query parameters (v3)

| Param | Type | Notes |
|---|---|---|
| `term` | string | free text but **title-only matching** (`anestesi` → 0 hits) — the CLI filters client-side instead |
| `employer` | int, repeatable | `?employer=1741&employer=688` |
| `orderby` | `Published` \| `Deadline` \| `Employer` | always pass `Published` — unordered results randomize (promoted-ad rotation) |
| `period` | `Day` \| `Week` \| `All` | coarse job-age filter |
| `results` / `page` | int | page size / **0-based** page; `meta` only appears when `page` is passed, and its `jobCountTotal` counts per-language variants — use `jobs.length` |
| `county`, `municipality`, `category`, `jobType`, `abroad`, `language` | — | available, unused by the CLI |

## Response paths

`$.jobs[]` with per-job fields:

| Field | Path | Format |
|---|---|---|
| id | `id` | int |
| title | `title` | string |
| employer | `employer` / `employerID` | string / int |
| department | `department` | string |
| location | `locations[]` → `.municipality/.county/.area/.isPrimary` | pick `isPrimary` |
| published | `publicationDate` | `DD.MM.YYYY` |
| deadline | `deadline` | `DD.MM.YYYY` **or literal `"Løpende"`** (rolling) |
| url | `link` | absolute |
| summary | `summary` | plain text, truncated ~130 chars — the API's only description field |
| extras | `jobScope` (Heltid/Deltid), `jobDuration` (Fast/Vikariat/Midlertidig), `positionCount`, `jobType.name`, `promoted` | `jobType` is `{}` on ~half of ads — guard |

## Verified employer IDs (2026-07-24)

UiO 1741 · UiB 724 · NTNU 688 · UiT 617 · OsloMet 2899 · USN 1596 ·
UiS 867 · UiA 1573 · UiInnlandet 1749 · NMBU 800 · Nord 1652.

**Hospitals are absent** — a scan of all 1756 open ads found no health trust
(OUS/UNN/Helse Bergen…); they recruit via Webcruiter. There is no employer
enumeration endpoint; discover IDs by grouping an unfiltered `/v3/Jobs` fetch
on `employerID` + `employer`.

## Quirks

- `jobType.jobTypeGroup.id` is unstable across requests — key on names.
- `v2` returns a bare array (no `jobs` wrapper); use v3 only.
- No HTML anywhere in the JSON.
- robots.txt: `publicapi.jobbnorge.no` has none (404); `www.jobbnorge.no`
  disallows only the PDF path.
