// Data source: jobs.ac.uk — the UK academic/research job board (incl. the
// clinical-academic channel: chairs, professorships, clinical lecturers).
// The advertised public RSS feeds were removed (404 as of 2026-07-24), so
// search parses the server-rendered /search/ results page; detail parses the
// schema.org JSON-LD JobPosting block every ad page embeds.
// robots.txt allows these paths (only /job/feedback/ and /enhanced/fp/ are
// disallowed).

export const BASE_URL = "https://www.jobs.ac.uk"
export const SEARCH_URL = `${BASE_URL}/search/`

/** Results per page requested from the site (its own default). */
export const PAGE_SIZE = 25

export function writeError(error: string, code: string): void {
  process.stderr.write(JSON.stringify({ error, code }) + "\n")
}

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

/** Fetch HTML with exponential backoff on 429/5xx. Returns "" on a 404. */
export async function htmlFetch(url: string): Promise<string> {
  const maxRetries = 6
  let delay = 500
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const response = await fetch(url, {
      headers: {
        "User-Agent": UA,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-GB,en;q=0.9",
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
  department: string | null
  location: string | null
  salary: string | null
  date: string | null
  deadline: string | null
  url: string
}

export interface JobDetail {
  id: string
  title: string
  company: string | null
  department: string | null
  location: string | null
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
  pound: "£", euro: "€", ndash: "–", mdash: "—", hellip: "…",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“",
  eacute: "é", Eacute: "É", egrave: "è", agrave: "à",
  auml: "ä", ouml: "ö", uuml: "ü", aring: "å", oslash: "ø", aelig: "æ",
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

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
}

function clean(html: string): string {
  return decodeHtmlEntities(stripTags(html))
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

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
}

/**
 * Convert the site's year-less "13 Jul" dates to ISO. `future` picks which
 * side of today to resolve an ambiguous month to: posting dates lie in the
 * past, closing dates in the future.
 */
export function shortDateToIso(text: string | null, future: boolean, now = new Date()): string | null {
  if (!text) return null
  const m = text.trim().match(/^(\d{1,2})\s+([A-Za-z]{3})/)
  if (!m) return null
  const month = MONTHS[m[2].toLowerCase()]
  if (!month) return null
  const day = parseInt(m[1], 10)
  let year = now.getUTCFullYear()
  const candidate = Date.UTC(year, month - 1, day)
  const slackMs = 14 * 86400_000
  if (future && candidate < now.getTime() - slackMs) year += 1
  if (!future && candidate > now.getTime() + slackMs) year -= 1
  const mm = String(month).padStart(2, "0")
  const dd = String(day).padStart(2, "0")
  return `${year}-${mm}-${dd}`
}

/**
 * Parse the search-results page into job cards. Split on the per-result
 * container class so one malformed card cannot break the rest.
 */
export function parseSearchResults(html: string): JobCard[] {
  const results: JobCard[] = []
  const chunks = html.split(/class="j-search-result__result[^"]*"/).slice(1)

  for (const chunk of chunks) {
    const link = chunk.match(/<a[^>]*href="(\/job\/([A-Z0-9]+)\/[^"]*)"[^>]*>([\s\S]*?)<\/a>/i)
    if (!link) continue
    const id = link[2]
    const title = clean(link[3])
    if (!title) continue

    const dept = chunk.match(/class="j-search-result__department"[^>]*>([\s\S]*?)<\/div>/i)
    const employer = chunk.match(/class="j-search-result__employer"[^>]*>([\s\S]*?)<\/div>/i)
    const location = chunk.match(/<div>\s*Location:\s*([\s\S]*?)<\/div>/i)
    const salary = chunk.match(/<strong>\s*Salary:\s*<\/strong>([\s\S]*?)<\/div>/i)
    const placed = chunk.match(/<strong>\s*Date Placed:\s*<\/strong>([\s\S]*?)<\/div>/i)
    const closes = chunk.match(
      /class="j-search-result__date-span j-search-result__date--blue\s*"[^>]*>([\s\S]*?)<\/span>/i,
    )

    results.push({
      id,
      title,
      company: employer ? clean(employer[1]) || null : null,
      department: dept ? clean(dept[1]) || null : null,
      location: location ? clean(location[1]) || null : null,
      salary: salary ? clean(salary[1]) || null : null,
      date: shortDateToIso(placed ? clean(placed[1]) : null, false),
      deadline: shortDateToIso(closes ? clean(closes[1]) : null, true),
      url: `${BASE_URL}${decodeHtmlEntities(link[1])}`,
    })
  }

  return results
}

/* schema.org JSON-LD JobPosting on ad pages. */
interface JsonLd {
  "@type"?: string
  title?: string
  description?: string
  datePosted?: string
  validThrough?: string
  employmentType?: string
  hiringOrganization?: {
    name?: string
    department?: { name?: string } | null
  } | null
  jobLocation?: { address?: { addressLocality?: string } | null } | null
}

/** Parse the ad page's JSON-LD JobPosting (there may be several ld+json blocks). */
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
    return {
      id,
      title: decodeHtmlEntities(ld.title),
      company: ld.hiringOrganization?.name || null,
      department: ld.hiringOrganization?.department?.name || null,
      location: ld.jobLocation?.address?.addressLocality || null,
      date: ld.datePosted ? ld.datePosted.slice(0, 10) : null,
      deadline: ld.validThrough ? ld.validThrough.slice(0, 10) : null,
      employmentType: ld.employmentType || null,
      description: ld.description ? htmlToText(ld.description) : null,
      url,
    }
  }
  return null
}
