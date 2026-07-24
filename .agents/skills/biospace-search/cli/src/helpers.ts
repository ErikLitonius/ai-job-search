// Data source: BioSpace jobs (jobs.biospace.com) — US pharma/biotech board
// on the Madgex platform behind CloudFront (passive CDN, no bot challenge;
// robots.txt allows /jobs/, /job/, /jobsrss/ with a declared sitemap).
// Search results are server-rendered lister items; detail pages embed a
// schema.org JSON-LD JobPosting plus a GTM dataLayer that carries the
// fields JSON-LD lacks (real city/state, salary text, direct apply URL).
// Verified 2026-07-24.

export const BASE_URL = "https://jobs.biospace.com"

/** The site paginates at 20 results per page. */
export const PAGE_SIZE = 20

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
        "Accept-Language": "en-US,en;q=0.9",
      },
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
  date: string | null // not present in BioSpace search HTML — always null here
  url: string
  salary: string | null
  snippet: string | null
}

export interface JobDetail {
  id: string
  title: string
  company: string | null
  location: string | null
  date: string | null
  deadline: string | null
  employmentType: string | null
  salary: string | null
  description: string | null
  applyUrl: string | null
  url: string
}

function numericEntity(cp: number): string {
  return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : ""
}

const NAMED_ENTITIES: Record<string, string> = {
  ndash: "–", mdash: "—", hellip: "…", bull: "•",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“",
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
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
}

export function clean(html: string): string {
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

export function jobUrl(id: string): string {
  return `${BASE_URL}/job/${id}/`
}

function metaItem(chunk: string, kind: string): string | null {
  const m = chunk.match(
    new RegExp(`class="[^"]*lister__meta-item--${kind}[^"]*"[^>]*>([\\s\\S]*?)</li>`, "i"),
  )
  return m ? clean(m[1]) || null : null
}

/**
 * Parse a search-results page into job cards. Chunked on the lister__item
 * container so one malformed card cannot break the rest. Search HTML carries
 * NO posting date (relevance-only board) — `date` is always null here.
 */
export function parseSearchResults(html: string): JobCard[] {
  const results: JobCard[] = []
  const chunks = html.split(/<li[^>]*\bid="item-(\d+)"/).slice(1)

  // split with a capture group yields [id, chunk, id, chunk, ...]
  for (let i = 0; i + 1 < chunks.length; i += 2) {
    const id = chunks[i]
    const chunk = chunks[i + 1]

    const header = chunk.match(
      /class="[^"]*lister__header[^"]*"[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i,
    )
    if (!header) continue
    // hrefs are whitespace/newline-padded in the live markup
    const href = decodeHtmlEntities(header[1].replace(/\s+/g, ""))
    const title = clean(header[2])
    if (!title) continue

    const snippet = chunk.match(/class="[^"]*lister__description[^"]*"[^>]*>([\s\S]*?)<\/p>/i)

    // Fallback: some cards carry the employer only in the logo alt text.
    const logoAlt = chunk.match(/<img\b(?=[^>]*lister__logo)[^>]*alt="([^"]*)"/i)

    results.push({
      id,
      title,
      company:
        metaItem(chunk, "recruiter") ??
        (logoAlt ? clean(logoAlt[1].replace(/\s+logo\s*$/i, "")) || null : null),
      location: metaItem(chunk, "location"),
      date: null,
      url: href.startsWith("http") ? href : `${BASE_URL}${href}`,
      salary: metaItem(chunk, "salary"),
      snippet: snippet ? clean(snippet[1]) || null : null,
    })
  }
  return results
}

/* schema.org JSON-LD JobPosting on detail pages. */
interface JsonLd {
  "@type"?: string
  title?: string
  description?: string
  datePosted?: string
  validThrough?: string
  employmentType?: string | string[]
  hiringOrganization?: { name?: string } | null
  jobLocation?: Array<{ address?: { addressCountry?: string } | null }> | { address?: { addressCountry?: string } | null } | null
}

function employmentTypeOf(raw: JsonLd["employmentType"]): string | null {
  if (!raw) return null
  if (Array.isArray(raw)) return raw.join(", ")
  // Madgex double-encodes: employmentType is a JSON string like '["FULL_TIME"]'
  try {
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) return parsed.join(", ")
  } catch {
    /* plain string */
  }
  return raw
}

/** Decode JS/JSON string escapes: \u002F, \xHH, \/, \", \', \\ . */
export function unescapeJs(text: string): string {
  return text
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\x([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\\//g, "/")
    .replace(/\\(["'\\])/g, "$1")
}

/**
 * Per-key extraction from the detail page's GTM dataLayer. Values are
 * JSON-escaped in the page source (URLs arrive as https:\u002F\u002F…), so
 * the capture allows escaped characters and the result is unescaped.
 */
export function dataLayerValue(html: string, key: string): string | null {
  const m = html.match(
    new RegExp(
      `["']${key}["']\\s*:\\s*(?:"((?:\\\\.|[^"\\\\])*)"|'((?:\\\\.|[^'\\\\])*)')`,
    ),
  )
  const raw = m ? (m[1] ?? m[2] ?? "") : ""
  return raw ? decodeHtmlEntities(unescapeJs(raw)) : null
}

/**
 * Parse a detail page: JSON-LD JobPosting for the canonical fields, joined
 * with dataLayer values for what JSON-LD lacks (real city/state, salary
 * text, direct apply URL — there is no on-page apply href).
 */
export function parseDetailPage(html: string, id: string, url: string): JobDetail | null {
  let ld: JsonLd | null = null
  for (const match of html.matchAll(
    /<script type="application\/ld\+json">\s*(\{[\s\S]*?\})\s*<\/script>/g,
  )) {
    try {
      const parsed = JSON.parse(match[1]) as JsonLd
      if (parsed["@type"] === "JobPosting" && parsed.title) {
        ld = parsed
        break
      }
    } catch {
      continue
    }
  }
  if (!ld) return null

  const country = Array.isArray(ld.jobLocation)
    ? ld.jobLocation[0]?.address?.addressCountry
    : ld.jobLocation?.address?.addressCountry

  return {
    id,
    title: decodeHtmlEntities(ld.title ?? ""),
    company: ld.hiringOrganization?.name || null,
    // dataLayer LocationDescription has the real city/state; JSON-LD only a country code
    location: dataLayerValue(html, "LocationDescription") || country || null,
    date: ld.datePosted ? ld.datePosted.slice(0, 10) : null,
    deadline: ld.validThrough ? ld.validThrough.slice(0, 10) : null,
    employmentType: employmentTypeOf(ld.employmentType),
    salary: dataLayerValue(html, "SalaryDescription"),
    description: ld.description ? htmlToText(ld.description) : null,
    applyUrl: dataLayerValue(html, "ApplicationURL"),
    url,
  }
}
