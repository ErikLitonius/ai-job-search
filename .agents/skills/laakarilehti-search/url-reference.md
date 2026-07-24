# Lääkärilehti työpaikat URL Reference

All facts verified live 2026-07-24. `www.laakarilehti.fi/tyopaikat` 301s to
**`tyopaikat.laakarilehti.fi`** — use the subdomain. Vue 3 SPA (Vite) on a
Django REST Framework backend; plain Apache, no WAF/CDN protection.

## Endpoints (anonymous, JSON)

| Purpose | URL | Notes |
|---|---|---|
| List/search | `GET /api/user/positions?page=1&page_size=50` | DRF envelope `{count,next,previous,results[]}`; loop `next` until null |
| Detail | `GET /api/user/position/{id}` | identical object to the list item |
| Newest | `GET /api/latest-jobs/` | bare array, same shape — cheapest poll |
| Facet enums | `GET /api/search-options` | specialities (52), cities (309), wellbeingAreas (23), employmentTypes (6) |

Server-side params on `/api/user/positions`: `search` (client sends at
len>2), `city`, `speciality`, `wellbeing_area`, `employment_type` (comma-
joined, exact facet strings), `remote_job=true`, `page`, `page_size`.
**The CLI ignores them and filters client-side**: `specialities` is empty
on live ads (a speciality filter silently drops everything), and the board
is small enough that one request fetches it all.

## Object field map (list item ≡ detail)

| CLI field | JSON path | Notes |
|---|---|---|
| id | `id` (int) | detail URL is client-side: `/tyopaikat/{id}` |
| title / subtitle | `title` / `subtitle` | |
| company | `company.parent.name` | `company.name` is usually `""` — always fall back to parent |
| location | `locationCity1` (+ `locationCity2`) | |
| date | `createdAt` | ISO 8601 `+03:00` — true insertion timestamp |
| deadline | `endDate` | ad-window end = hakuaika päättyy (`startDate`/`endDate` are the publication window, NOT employment dates) |
| employmentType | `employmentType` | Kokoaikainen/Osa-aikainen/… |
| specialties | `specialities[]` | **frequently empty — don't filter on it** |
| salary | `salary` / `extraInfoSalary` | |
| description | `description` | HTML — CLI converts to text |
| applyUrl | `externalReceiveUrl` / `additionalInfoLink` | |
| (not surfaced) | `contactPerson`, `contactPersonEmail`, `contactPersonPhone` | named individuals — deliberately omitted |
| — | `isBoosted`, `boostStart/End` | paid promotion; sorts first in the app |

## robots / quirks

- `www.laakarilehti.fi/robots.txt`: only `/uutiskirje/` disallowed.
  `tyopaikat.` host has **no robots.txt** — the SPA catch-all answers any
  path with HTTP 200 + the HTML shell (594 bytes, `<div id="app">`).
  **Never trust a 200**; the CLI JSON-parses defensively and maps non-JSON
  to not-found.
- No JSON-LD, no server-rendered HTML, no RSS (`/rss` "200s" via the
  catch-all only) — the API is the only interface.
- Board size: `count` was **2** at recon time. Empty results are the normal
  case; the CLI's table/plain output says so explicitly.
- The Vite bundle hash (`/assets/index-*.js`) changes on deploys — the param
  names above came from the bundle's query builder; re-discover there if the
  API shifts.
