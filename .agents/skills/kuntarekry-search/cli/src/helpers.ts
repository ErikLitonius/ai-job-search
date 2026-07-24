// Data source: kuntarekry.fi — Finland's municipal + wellbeing-county
// (hyvinvointialue) recruitment portal, which carries the live ylilääkäri /
// osastonylilääkäri ads. The /fi/tyopaikat/ search page is server-rendered:
// each result is a <job-card> element with all fields in attributes, and the
// free-text filter is the `desc` query param (discovered from the site
// bundle's job-count API builder). Detail pages embed schema.org JSON-LD.
// robots.txt: `Allow: /`. No LAURA client-id needed — the earlier
// portal-api/open-jobs route documented in the plan is bypassed entirely.

export const BASE_URL = "https://kuntarekry.fi"
export const SEARCH_PATH = "/fi/tyopaikat/"

/** The site's progressive-load step; used as the CLI's page size. */
export const PAGE_SIZE = 24

export function writeError(error: string, code: string): void {
  process.stderr.write(JSON.stringify({ error, code }) + "\n")
}

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

/** Fetch text with exponential backoff on 429/5xx. Returns "" on a 404. */
export async function textFetch(url: string): Promise<string> {
  const maxRetries = 6
  let delay = 500
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const response = await fetch(url, {
      headers: {
        "User-Agent": UA,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "fi-FI,fi;q=0.9,en;q=0.8",
      },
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
    if (response.status === 404) return ""
    if (!response.ok) {
      throw new Error(`Request failed: ${response.status} ${response.statusText}`)
    }
    return response.text()
  }
  throw new Error("Request failed after max retries")
}

export interface JobCard {
  id: string
  title: string
  company: string | null
  location: string | null
  date: string | null
  deadline: string | null
  url: string
}

export interface JobDetail {
  id: string
  title: string
  company: string | null
  location: string | null
  region: string | null
  date: string | null
  deadline: string | null
  employmentType: string | null
  description: string | null
  url: string
}

function numericEntity(cp: number): string {
  return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : ""
}

const NAMED_ENTITIES: Record<string, string> = {
  auml: "ä", Auml: "Ä", ouml: "ö", Ouml: "Ö", aring: "å", Aring: "Å",
  uuml: "ü", eacute: "é", ndash: "–", mdash: "—", hellip: "…",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", euro: "€",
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
    .replace(/ /g, " ")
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

/** Convert the site's "24.7.2026" date format to ISO "2026-07-24". */
export function finnishDateToIso(text: string | null | undefined): string | null {
  if (!text) return null
  const m = text.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/)
  if (!m) return null
  return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`
}

function attr(tag: string, name: string): string | null {
  const m = tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))
  return m ? decodeHtmlEntities(m[1]) : null
}

/**
 * Parse the server-rendered search page. Only the results container —
 * `<job-list variant="grid">` — counts; the page also renders a promoted-jobs
 * job-list ("Mainostetut työpaikat") that must be excluded.
 */
export function parseSearchResults(html: string): JobCard[] {
  const gridStart = html.search(/<job-list[^>]*variant="grid"[^>]*>/)
  if (gridStart === -1) return []
  const gridEnd = html.indexOf("</job-list>", gridStart)
  const grid = gridEnd === -1 ? html.slice(gridStart) : html.slice(gridStart, gridEnd)

  const results: JobCard[] = []
  for (const tagMatch of grid.matchAll(/<job-card\b[^>]*>/g)) {
    const tag = tagMatch[0]
    const extId = attr(tag, "ext-id") || attr(tag, "job-key")
    const title = attr(tag, "title")
    const path = attr(tag, "url")
    if (!extId || !title || !path) continue
    results.push({
      id: extId,
      title,
      company: attr(tag, "profit-center") || null,
      location: null, // not in card attributes; the title conventionally carries the city
      date: finnishDateToIso(attr(tag, "publication-date")),
      deadline: finnishDateToIso(attr(tag, "publication-end")),
      url: path.startsWith("http") ? path : `${BASE_URL}${path}`,
    })
  }
  return results
}

/* schema.org JSON-LD JobPosting on ad pages. hiringOrganization may be a
 * plain string (observed live) or an Organization object. */
interface JsonLd {
  "@type"?: string
  title?: string
  description?: string
  datePosted?: string
  validThrough?: string
  employmentType?: string
  hiringOrganization?: string | { name?: string } | null
  jobLocation?: {
    address?: { addressLocality?: string; addressRegion?: string } | null
  } | null
}

/** Parse the ad page's JSON-LD JobPosting (BreadcrumbList blocks coexist). */
export function parseAdPage(html: string, id: string, url: string): JobDetail | null {
  const blocks = html.matchAll(
    /<script type="application\/ld\+json">\s*(\{[\s\S]*?\})\s*<\/script>/g,
  )
  for (const match of blocks) {
    let ld: JsonLd
    try {
      ld = JSON.parse(match[1]) as JsonLd
    } catch {
      continue
    }
    if (ld["@type"] !== "JobPosting" || !ld.title) continue
    const org =
      typeof ld.hiringOrganization === "string"
        ? ld.hiringOrganization
        : ld.hiringOrganization?.name || null
    return {
      id,
      title: decodeHtmlEntities(ld.title),
      company: org,
      location: ld.jobLocation?.address?.addressLocality || null,
      region: ld.jobLocation?.address?.addressRegion || null,
      date: ld.datePosted ? ld.datePosted.slice(0, 10) : null,
      deadline: ld.validThrough ? ld.validThrough.slice(0, 10) : null,
      employmentType: ld.employmentType || null,
      description: ld.description ? htmlToText(ld.description) : null,
      url,
    }
  }
  return null
}
