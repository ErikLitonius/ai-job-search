# kuntarekry.fi endpoint reference

Verified live 2026-07-24.

## Access

- `robots.txt`: `User-agent: * / Allow: /` — everything permitted.
- No authentication, no API key. **The LAURA portal-api route
  (`/portal-api/recruitment/open-jobs?client=<id>`) documented in the
  retarget plan is NOT used** — the current kuntarekry.fi frontend renders
  job results server-side, so no client-id harvesting is required. (The
  LAURA route may still exist for the mobile app; the client-id is kept in
  that app's private env, not in the web frontend.)
- Use `https://kuntarekry.fi` (no `www` — the `www` host 301s and its asset
  paths 404 when fetched with the `www` prefix).

## Search

```
GET https://kuntarekry.fi/fi/tyopaikat/?desc=<text>&limit=<n>
```

| Param | Meaning | Notes |
|---|---|---|
| `desc` | free-text search | param name discovered from the app bundle's job-count URL builder (`_addSearchTextParam` sets `desc`); `?query=` does NOT filter |
| `limit` | number of cards to render | progressive-load step 24; **no offset param** — page N = fetch `N*24`, slice locally |
| `region`, `profession`, `organisation`, … | facet filters (numeric ids from `window.pw`) | not used by the CLI |
| `view=count&format=json` | returns `{"count": N}` for the current filters | handy for coverage checks |

The page is server-rendered. Results live inside
`<job-list variant="grid">…</job-list>`; **ignore** the second
`<job-list variant="col-2" ariaLabel="Mainostetut työpaikat">` (promoted ads).
Each result is a `<job-card>` element with the data in attributes:

| Field | Attribute |
|---|---|
| id | `ext-id` (fallback `job-key`) — e.g. `732401`, `ESPOO-03-1210-26` |
| title | `title` |
| company | `profit-center` |
| date | `publication-date` (`24.7.2026` — Finnish d.m.yyyy) |
| deadline | `publication-end` (same format) |
| url | `url` (site-relative path) |
| (internal) | `job-id` (numeric LAURA id — not used) |

No location attribute exists on the card; titles conventionally carry the city.

## Detail

```
GET https://kuntarekry.fi/fi/tyopaikat/<slug>/
```

Embeds a schema.org **JobPosting JSON-LD** block (alongside a BreadcrumbList
block — scan for the JobPosting `@type`): `title`, `description` (HTML),
`datePosted`, `validThrough`, `employmentType` (comma-joined Finnish terms),
`hiringOrganization` (**sometimes a plain string**, sometimes an object),
`jobLocation.address.{addressLocality,addressRegion}`.

### Ext-id → slug lookup

```
GET https://kuntarekry.fi/fi/api/fetch-job-language-version/?ext_id=<id>&lang=fi
```

Returns the bare slug as plain text (e.g.
`lastenneurologian-ylilaakari-lapin-keskussairaala-rovaniemi-732401`), which
the CLI turns into the detail URL. Unknown ids return an HTML error page —
detected by the `<` check and mapped to NOT_FOUND.

## Quirks

- `?query=` is accepted but ignored server-side (the bundle marks it
  `used:["clear"]` only) — the working free-text param is `desc`.
- Finnish dates (`d.m.yyyy`) on cards; ISO with +03:00 offset in JSON-LD.
- The front page (`/fi/tyopaikat/` without `desc`) shows the newest ads, so
  an empty query is not a "match all" search.
