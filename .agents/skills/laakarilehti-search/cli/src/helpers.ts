// Data source: Lääkärilehti työpaikat (tyopaikat.laakarilehti.fi) — the
// Finnish Medical Association journal's physician job board. Vue SPA on a
// Django REST backend; the anonymous JSON API returns full job objects
// (description included) straight from the list endpoint. No auth, no bot
// protection, robots.txt unrestricted. Verified 2026-07-24.
//
// Two big quirks:
// 1. SPA catch-all: EVERY unknown path answers 200 with the HTML shell —
//    never trust HTTP status alone; JSON-parse defensively.
// 2. The board is small and premium-priced (2 open ads at recon time) —
//    an empty result set is a NORMAL outcome, not breakage.

export const BASE_URL = "https://tyopaikat.laakarilehti.fi"
export const POSITIONS_URL = `${BASE_URL}/api/user/positions`
export const POSITION_URL = `${BASE_URL}/api/user/position`

/** Server page size we request; the board is far smaller in practice. */
export const FETCH_PAGE_SIZE = 50

export function writeError(error: string, code: string): void {
  process.stderr.write(JSON.stringify({ error, code }) + "\n")
}

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

/**
 * Fetch JSON with exponential backoff on 429/5xx. Returns null on 404 AND on
 * non-JSON bodies — the SPA catch-all serves the HTML shell with a 200 for
 * any unknown path, so a parse failure means "no such resource" here.
 */
export async function jsonFetch(url: string): Promise<unknown | null> {
  const maxRetries = 6
  let delay = 500
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const response = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      redirect: "follow",
      signal: AbortSignal.timeout(20000),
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
    const text = await response.text()
    try {
      return JSON.parse(text)
    } catch {
      return null // SPA shell — treat as not-found
    }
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
  employmentType: string | null
  remote: boolean
}

export interface JobDetail extends JobCard {
  subtitle: string | null
  specialties: string[]
  wellbeingArea: string | null
  salary: string | null
  description: string | null
  applyUrl: string | null
}

/* Narrow types for the parts of the DRF payload we read. */
export interface RawPosition {
  id?: number | string
  title?: string | null
  subtitle?: string | null
  company?: {
    name?: string | null
    parent?: { name?: string | null } | null
  } | null
  locationCity1?: string | null
  locationCity2?: string | null
  createdAt?: string | null
  startDate?: string | null
  endDate?: string | null
  specialities?: Array<string | { name?: string }> | null
  wellbeingArea?: string | null
  employmentType?: string | null
  salary?: string | null
  extraInfoSalary?: string | null
  remoteWork?: boolean | null
  status?: string | null
  description?: string | null
  externalReceiveUrl?: string | null
  additionalInfoLink?: string | null
}

export interface Envelope {
  count?: number
  next?: string | null
  results?: RawPosition[]
}

function numericEntity(cp: number): string {
  return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : ""
}

const NAMED_ENTITIES: Record<string, string> = {
  ndash: "–", mdash: "—", hellip: "…",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“",
  eacute: "é", auml: "ä", ouml: "ö", uuml: "ü", aring: "å", oslash: "ø", aelig: "æ",
  Auml: "Ä", Ouml: "Ö", Aring: "Å",
}

export function decodeEntities(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => numericEntity(parseInt(dec, 10)))
    .replace(/&#[xX]([0-9a-fA-F]+);/g, (_, hex) => numericEntity(parseInt(hex, 16)))
    .replace(/&([a-zA-Z]+);/g, (m, name: string) => NAMED_ENTITIES[name] ?? m)
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
}

/** Strip tags but keep paragraph/list breaks as newlines. */
export function htmlToText(html: string): string {
  const withBreaks = html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|ul|ol|div|h\d)>/gi, "\n")
  return decodeEntities(withBreaks.replace(/<[^>]+>/g, " "))
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

/** Cutoff for --jobage N anchored to today's midnight UTC. */
export function jobageCutoff(days: number, now = new Date()): number {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - days * 86400_000
}

export function jobUrl(id: string): string {
  return `${BASE_URL}/tyopaikat/${id}`
}

function isoDate(text: string | null | undefined): string | null {
  if (!text) return null
  const m = text.match(/^(\d{4}-\d{2}-\d{2})/)
  return m ? m[1] : null
}

function specialtyNames(raw: RawPosition["specialities"]): string[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((s) => (typeof s === "string" ? s : s?.name ?? ""))
    .filter((s): s is string => !!s)
}

export function locationOf(raw: RawPosition): string | null {
  const cities = [raw.locationCity1, raw.locationCity2].filter(Boolean)
  return cities.length > 0 ? cities.join(", ") : null
}

export function toJobCard(raw: RawPosition): JobCard | null {
  if (raw == null || raw.id == null || !raw.title) return null
  const id = String(raw.id)
  return {
    id,
    title: raw.title,
    // company.name is frequently "" — the employer lives in company.parent.name
    company: raw.company?.parent?.name || raw.company?.name || null,
    location: locationOf(raw),
    date: isoDate(raw.createdAt),
    url: jobUrl(id),
    deadline: isoDate(raw.endDate), // ad-window end = hakuaika päättyy
    employmentType: raw.employmentType || null,
    remote: raw.remoteWork === true,
  }
}

export function toJobDetail(raw: RawPosition): JobDetail | null {
  const card = toJobCard(raw)
  if (!card) return null
  return {
    ...card,
    subtitle: raw.subtitle || null,
    specialties: specialtyNames(raw.specialities),
    wellbeingArea: raw.wellbeingArea || null,
    salary: raw.salary || raw.extraInfoSalary || null,
    description: raw.description ? htmlToText(raw.description) : null,
    applyUrl: raw.externalReceiveUrl || raw.additionalInfoLink || null,
    // NOTE: contactPerson/email/phone exist in the payload but are named
    // individuals — deliberately not surfaced by the CLI.
  }
}

/** Every whitespace-separated query token must appear in title/subtitle/
 * employer/specialties/description (the specialities facet is usually empty
 * server-side, so text matching is the reliable path). */
export function matchesQuery(raw: RawPosition, query: string): boolean {
  if (raw == null) return false
  const haystack = [
    raw.title,
    raw.subtitle,
    raw.company?.parent?.name,
    raw.company?.name,
    specialtyNames(raw.specialities).join(" "),
    raw.description ? htmlToText(raw.description) : "",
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

/** Location tokens match cities + wellbeing area, separate from --query. */
export function matchesLocation(raw: RawPosition, location: string): boolean {
  if (raw == null) return false
  const haystack = [raw.locationCity1, raw.locationCity2, raw.wellbeingArea]
    .filter(Boolean)
    .join("\n")
    .toLowerCase()
  return location
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 0)
    .every((token) => haystack.includes(token))
}
