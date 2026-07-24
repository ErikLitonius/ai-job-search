// Data source: Jobbnorge public API v3 — Norwegian universities + public
// sector (UiO/UiB/NTNU/UiT all post here; hospitals do NOT — health trusts
// use Webcruiter). Free, no auth, no key. OpenAPI spec at
// https://publicapi.jobbnorge.no/swagger/v3/swagger.json (verified 2026-07-24).
// robots.txt: API host has none (404); www.jobbnorge.no only disallows the
// PDF ad path — which this CLI therefore never touches. The API has no
// per-job endpoint and no description field: `summary` (~130 chars) is all
// the public API exposes; the ad URL carries the full text.

export const API_URL = "https://publicapi.jobbnorge.no/v3/Jobs"

/** Verified employer IDs (from live ads' own employerID fields). */
export const EMPLOYERS: Record<string, number> = {
  uio: 1741, // Universitetet i Oslo
  uib: 724, // Universitetet i Bergen
  ntnu: 688, // NTNU
  uit: 617, // UiT Norges arktiske universitet
  oslomet: 2899,
  nmbu: 800,
  uis: 867, // Universitetet i Stavanger
  uia: 1573, // Universitetet i Agder
}

export function writeError(error: string, code: string): void {
  process.stderr.write(JSON.stringify({ error, code }) + "\n")
}

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

/** Fetch JSON with exponential backoff on 429/5xx. Returns null on a 404. */
export async function jsonFetch(url: string): Promise<unknown | null> {
  const maxRetries = 6
  let delay = 500
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const response = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      redirect: "follow",
      signal: AbortSignal.timeout(30000),
    })
    if (response.status === 429 || response.status >= 500) {
      if (attempt === maxRetries) {
        throw new Error(`Request failed: ${response.status} ${response.statusText}`)
      }
      const jitter = Math.floor(Math.random() * 500)
      await new Promise((r) => setTimeout(r, delay + jitter))
      delay = Math.min(delay * 2, 8000)
      continue
    }
    if (response.status === 404) return null
    if (!response.ok) {
      throw new Error(`Request failed: ${response.status} ${response.statusText}`)
    }
    return response.json()
  }
  throw new Error("Request failed after max retries")
}

export interface JobCard {
  id: string
  title: string
  company: string | null
  location: string | null
  date: string | null
  url: string
  deadline: string | null
  department: string | null
  jobType: string | null
}

export interface JobDetail extends JobCard {
  employmentType: string | null
  positionCount: number | null
  description: string | null
}

/* Narrow types for the parts of the v3 payload we read. */
interface RawLocation {
  municipality?: string | null
  county?: string | null
  area?: string | null
  isPrimary?: boolean
  isDomestic?: boolean
}
export interface RawJob {
  id?: string | number
  title?: string | null
  employer?: string | null
  employerID?: number
  department?: string | null
  locations?: RawLocation[] | null
  publicationDate?: string | null
  deadline?: string | null
  link?: string | null
  summary?: string | null
  jobScope?: string | null
  jobDuration?: string | null
  positionCount?: number | null
  jobType?: { name?: string | null } | null
}

/** Norwegian "DD.MM.YYYY" → ISO "YYYY-MM-DD"; anything else (e.g. "Løpende") → null. */
export function noDateToIso(text: string | null | undefined): string | null {
  if (!text) return null
  const m = text.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/)
  if (!m) return null
  return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`
}

/** Deadline keeps "Løpende" (rolling) verbatim; dated deadlines become ISO. */
export function deadlineOf(raw: string | null | undefined): string | null {
  if (!raw) return null
  return noDateToIso(raw) ?? raw.trim()
}

function locationOf(locations: RawLocation[] | null | undefined): string | null {
  if (!locations || locations.length === 0) return null
  const primary = locations.find((l) => l.isPrimary) ?? locations[0]
  return primary.municipality || primary.county || primary.area || null
}

export function adUrl(id: string): string {
  return `https://www.jobbnorge.no/ledige-stillinger/stilling/${id}`
}

export function toJobCard(raw: RawJob): JobCard | null {
  if (raw == null || raw.id == null || !raw.title) return null
  const id = String(raw.id)
  return {
    id,
    title: raw.title,
    company: raw.employer || null,
    location: locationOf(raw.locations),
    date: noDateToIso(raw.publicationDate),
    url: raw.link || adUrl(id),
    deadline: deadlineOf(raw.deadline),
    department: raw.department || null,
    // jobType is {} (empty object) on ~half of ads — guard the whole chain
    jobType: raw.jobType?.name || null,
  }
}

export function toJobDetail(raw: RawJob): JobDetail | null {
  const card = toJobCard(raw)
  if (!card) return null
  const parts = [raw.jobScope, raw.jobDuration].filter((p): p is string => !!p)
  return {
    ...card,
    employmentType: parts.length > 0 ? parts.join(", ") : null,
    positionCount: raw.positionCount ?? null,
    // The public API exposes only the truncated summary — the full ad text
    // lives behind `url` (the robots-disallowed PDF path is never used).
    description: raw.summary || null,
  }
}

/** Every whitespace-separated query token must appear (case-insensitive)
 * in title+summary+department+employer+jobType. Summaries are truncated
 * (~130 chars), so prefer title-shaped tokens (overlege, professor). */
export function matchesQuery(raw: RawJob, query: string): boolean {
  if (raw == null) return false
  const haystack = [
    raw.title,
    raw.summary,
    raw.department,
    raw.employer,
    raw.jobType?.name,
  ]
    .filter(Boolean)
    .join("\n")
    .toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 0)
    .every((token) => haystack.includes(token))
}

/** Every whitespace-separated location token must appear in the ad's
 * locations[] (municipality/county/area) — the query haystack deliberately
 * excludes locations so employer names like "Universitetet i Oslo" don't
 * shadow geography. */
export function matchesLocation(raw: RawJob, location: string): boolean {
  if (raw == null) return false
  const haystack = (raw.locations ?? [])
    .flatMap((l) => [l.municipality, l.county, l.area])
    .filter(Boolean)
    .join("\n")
    .toLowerCase()
  return location
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 0)
    .every((token) => haystack.includes(token))
}

/** Cutoff for --jobage N anchored to today's midnight UTC, so an ad
 * published exactly N calendar days ago stays included for the whole day. */
export function jobageCutoff(days: number, now = new Date()): number {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - days * 86400_000
}

/** Resolve --employer values: named aliases or raw numeric IDs. Throws on unknown names. */
export function resolveEmployers(spec: string): number[] {
  return spec
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0)
    .map((s) => {
      if (/^\d+$/.test(s)) return parseInt(s, 10)
      const id = EMPLOYERS[s]
      if (!id) {
        throw new Error(
          `Unknown employer "${s}". Known aliases: ${Object.keys(EMPLOYERS).join(", ")} (or pass a numeric Jobbnorge employer ID)`,
        )
      }
      return id
    })
}
