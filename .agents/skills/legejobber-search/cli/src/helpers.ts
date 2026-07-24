// Data source: legejobber.no — the Norwegian Medical Association journal's
// (Tidsskriftet) physician job board. Search uses the site's own JSON endpoint
// (POST /api/webadsearch); detail parses the schema.org JSON-LD JobPosting
// block that every ad page embeds. robots.txt allows all public paths.

export const SEARCH_URL = "https://legejobber.no/api/webadsearch"
export const AD_URL = "https://www.legejobber.no/Annonse/"

/** Results per page requested from the API. */
export const PAGE_SIZE = 20

export function writeError(error: string, code: string): void {
  process.stderr.write(JSON.stringify({ error, code }) + "\n")
}

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

async function fetchWithBackoff(url: string, init: RequestInit): Promise<Response | null> {
  const maxRetries = 6
  let delay = 500
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const response = await fetch(url, {
      ...init,
      redirect: "follow",
      signal: AbortSignal.timeout(15000),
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
    return response
  }
  throw new Error("Request failed after max retries")
}

/** POST a JSON body, expecting JSON back. Returns null on 404. */
export async function postJson(url: string, body: unknown): Promise<unknown | null> {
  const response = await fetchWithBackoff(url, {
    method: "POST",
    headers: {
      "User-Agent": UA,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  })
  return response === null ? null : response.json()
}

/** GET an HTML page. Returns "" on 404. */
export async function htmlFetch(url: string): Promise<string> {
  const response = await fetchWithBackoff(url, {
    headers: {
      "User-Agent": UA,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "nb-NO,nb;q=0.9,en;q=0.8",
    },
  })
  return response === null ? "" : response.text()
}

export interface JobCard {
  id: string
  title: string
  company: string | null
  location: string | null
  date: string | null
  url: string
  deadline: string | null
  jobType: string | null
  specialities: string[]
}

export interface JobDetail {
  id: string
  title: string
  company: string | null
  location: string | null
  date: string | null
  url: string
  deadline: string | null
  employmentType: string | null
  specialities: string[]
  description: string | null
  applyUrl: string | null
}

interface RawResult {
  id?: string | number
  title?: string | null
  customerName?: string | null
  county?: string | null
  publishDateUnixEpoch?: number | null
  applyByDateUnixEpoch?: number | null
  typeJob?: string | null
  specialityNames?: string[] | null
}

export function adUrl(id: string): string {
  return `${AD_URL}?wid=${id}`
}

function epochToIso(epoch: number | null | undefined): string | null {
  if (!epoch) return null
  return new Date(epoch).toISOString().slice(0, 10)
}

export function toJobCard(raw: unknown): JobCard | null {
  const hit = raw as RawResult
  if (hit == null || hit.id == null || !hit.title) return null
  const id = String(hit.id)
  return {
    id,
    title: hit.title,
    company: hit.customerName?.trim() || null,
    location: hit.county || null,
    date: epochToIso(hit.publishDateUnixEpoch),
    url: adUrl(id),
    deadline: epochToIso(hit.applyByDateUnixEpoch),
    jobType: hit.typeJob || null,
    specialities: Array.isArray(hit.specialityNames) ? hit.specialityNames : [],
  }
}

function numericEntity(cp: number): string {
  return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : ""
}

/* Named entities common in Norwegian/Nordic ad text. */
const NAMED_ENTITIES: Record<string, string> = {
  aring: "å", Aring: "Å", aelig: "æ", AElig: "Æ", oslash: "ø", Oslash: "Ø",
  auml: "ä", Auml: "Ä", ouml: "ö", Ouml: "Ö", uuml: "ü", Uuml: "Ü",
  eacute: "é", Eacute: "É", egrave: "è", agrave: "à", ndash: "–", mdash: "—",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…",
}

export function decodeHtmlEntities(text: string): string {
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
    .replace(/\u00a0/g, " ")
}

/** Strip tags but keep paragraph/list breaks as newlines. */
export function htmlToText(html: string): string {
  const withBreaks = html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|ul|ol|div|h\d)>/gi, "\n")
  return decodeHtmlEntities(withBreaks.replace(/<[^>]+>/g, " "))
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

/* schema.org JSON-LD JobPosting, as embedded on every ad page. */
interface JsonLd {
  "@type"?: string
  title?: string
  description?: string
  datePosted?: string
  validThrough?: string
  employmentType?: string
  hiringOrganization?: { name?: string } | null
  jobLocation?: { address?: { addressLocality?: string } | null } | null
}

/** Parse the ad page: JSON-LD JobPosting + apply link + specialities row. */
export function parseAdPage(html: string, id: string): JobDetail | null {
  const ldMatch = html.match(
    /<script type="application\/ld\+json">\s*(\{[\s\S]*?\})\s*<\/script>/,
  )
  if (!ldMatch) return null
  let ld: JsonLd
  try {
    ld = JSON.parse(ldMatch[1]) as JsonLd
  } catch {
    return null
  }
  if (ld["@type"] !== "JobPosting" || !ld.title) return null

  const specMatch = html.match(/<div class="specialities">([\s\S]*?)<\/div>/i)
  const specialities = specMatch
    ? decodeHtmlEntities(specMatch[1])
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : []

  const applyMatch = html.match(
    /<a[^>]*class="[^"]*tm__apply-job-trigger[^"]*"[^>]*href="([^"]+)"/i,
  )

  return {
    id,
    title: decodeHtmlEntities(ld.title),
    company: ld.hiringOrganization?.name || null,
    location: ld.jobLocation?.address?.addressLocality || null,
    date: ld.datePosted || null,
    url: adUrl(id),
    deadline: ld.validThrough || null,
    employmentType: ld.employmentType || null,
    specialities,
    description: ld.description ? htmlToText(ld.description) : null,
    applyUrl: applyMatch ? decodeHtmlEntities(applyMatch[1]) : null,
  }
}
