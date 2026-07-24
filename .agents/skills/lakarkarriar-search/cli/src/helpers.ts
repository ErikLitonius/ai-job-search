// Data source: Läkarkarriär (lakarkarriar.se) — Läkartidningen's physician
// job board (Swedish Medical Association journal). WordPress ("hopp" theme,
// Arto platform), fully server-rendered: the front page carries ALL open
// listings (~49) with no pagination, and /jobb/feed/ is an RSS feed of the
// same set. robots.txt allows User-agent: * with `Crawl-delay: 10` (only
// named AI-training crawlers are blocked) — the CLI honors the delay between
// its two requests per search. Employer is not structured anywhere; it is
// inferred from the apply-URL hostname where known. Verified 2026-07-24.

export const BASE_URL = "https://lakarkarriar.se"
export const FEED_URL = `${BASE_URL}/jobb/feed/`

/** robots.txt Crawl-delay (seconds) — waited between the two search fetches. */
export const CRAWL_DELAY_MS = 10_000

export function writeError(error: string, code: string): void {
  process.stderr.write(JSON.stringify({ error, code }) + "\n")
}

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

/** Fetch a text body with exponential backoff on 429/5xx. Returns "" on a 404. */
export async function textFetch(url: string): Promise<string> {
  const maxRetries = 6
  let delay = 500
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const response = await fetch(url, {
      headers: {
        "User-Agent": UA,
        Accept: "text/html,application/rss+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "sv-SE,sv;q=0.9,en;q=0.8",
        "Accept-Encoding": "gzip",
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

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

export interface JobCard {
  id: string
  title: string
  company: string | null
  location: string | null
  date: string | null
  url: string
  deadline: string | null
  specialty: string | null
  applyUrl: string | null
  boosted: boolean
}

export interface JobDetail {
  id: string
  title: string
  company: string | null
  location: string | null
  date: string | null
  deadline: string | null
  specialty: string | null
  description: string | null
  applyUrl: string | null
  url: string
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
    .replace(/&#0?39;/g, "'")
    .replace(/&#0?38;/g, "&")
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
  return decodeEntities(stripTags(html))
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

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
}

/** RFC 822 pubDate → ISO date (component parse, no TZ day-shift). */
export function pubDateToIso(text: string | null): string | null {
  if (!text) return null
  const m = text.match(/(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})/)
  if (!m) return null
  const month = MONTHS[m[2].toLowerCase()]
  if (!month) return null
  return `${m[3]}-${String(month).padStart(2, "0")}-${String(parseInt(m[1], 10)).padStart(2, "0")}`
}

/** Employer inference from apply-URL hostnames seen on the board. */
const HOST_EMPLOYERS: Array<[RegExp, string]> = [
  [/(^|\.)lu\.varbi\.com$/, "Lunds universitet"],
  [/(^|\.)uu\.(se|varbi\.com)$/, "Uppsala universitet"],
  [/(^|\.)ki\.varbi\.com$/, "Karolinska Institutet"],
  [/(^|\.)regionstockholm\.varbi\.com$/, "Region Stockholm"],
  [/(^|\.)regionostergotland\.varbi\.com$/, "Region Östergötland"],
  [/(^|\.)vgregion\.(se|varbi\.com)$/, "Västra Götalandsregionen"],
  [/(^|\.)regiongavleborg\.se$/, "Region Gävleborg"],
  [/(^|\.)rvn\.se$/, "Region Västernorrland"],
  [/(^|\.)regionkalmar\.se$/, "Region Kalmar län"],
  [/(^|\.)arbetsformedlingen\.se$/, "via Platsbanken"],
  [/(^|\.)jobbnorge\.no$/, "via Jobbnorge"],
]

export function employerFromUrl(url: string | null): string | null {
  if (!url) return null
  try {
    const host = new URL(url).hostname.toLowerCase()
    for (const [pattern, name] of HOST_EMPLOYERS) {
      if (pattern.test(host)) return name
    }
    // Unknown Varbi tenant: surface the tenant slug rather than null —
    // "<tenant> (varbi)" beats losing the employer entirely.
    const varbi = host.match(/^([a-z0-9-]+)\.varbi\.com$/)
    if (varbi) return `${varbi[1]} (varbi)`
  } catch {
    /* not a URL */
  }
  return null
}

/** Normalize a link for the HTML↔RSS join (strip query/fragment/trailing slash). */
export function joinKey(url: string): string {
  return decodeEntities(url).replace(/[?#].*$/, "").replace(/\/+$/, "").toLowerCase()
}

/** Slug id from an INTERNAL lakarkarriar.se/jobb/<slug>/ URL, if any.
 * Host-restricted: external ATSes (jobbsafari.se, …) also use /jobb/ paths. */
export function slugOf(url: string): string | null {
  const m = url.match(/(?:^|\.|\/\/)lakarkarriar\.se\/jobb\/([^/?#]+)/i)
  return m && m[1] !== "feed" ? m[1] : null
}

export interface FeedItem {
  linkUrl: string // <link>: the apply URL (external ATS for most listings)
  guid: string // <guid>: canonical /jobb/<slug>/ URL — stable dedupe key
  slug: string | null
  keys: string[] // joinKeys of both link and guid, for the HTML↔RSS join
  title: string
  date: string | null
  body: string // content:encoded, tags stripped — used for keyword filtering
}

/** Parse /jobb/feed/ items. Chunked per <item>; malformed items are skipped. */
export function parseFeed(xml: string): FeedItem[] {
  const items: FeedItem[] = []
  const chunks = xml.split("<item>").slice(1)
  for (const chunk of chunks) {
    const link = chunk.match(/<link>([\s\S]*?)<\/link>/)
    const guid = chunk.match(/<guid[^>]*>([\s\S]*?)<\/guid>/)
    const title = chunk.match(/<title>([\s\S]*?)<\/title>/)
    if (!link || !guid || !title) continue
    const encoded = chunk.match(/<content:encoded>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/content:encoded>/)
    const pub = chunk.match(/<pubDate>([\s\S]*?)<\/pubDate>/)
    const linkUrl = decodeEntities(link[1].trim())
    const guidUrl = decodeEntities(guid[1].trim())
    items.push({
      linkUrl,
      guid: guidUrl,
      slug: slugOf(guidUrl),
      keys: [...new Set([joinKey(linkUrl), joinKey(guidUrl)])],
      title: clean(title[1]),
      date: pubDateToIso(pub ? pub[1] : null),
      body: encoded ? htmlToText(encoded[1]) : "",
    })
  }
  return items
}

/**
 * Parse the front page's teaser cards. Chunked on the Teaser--listing anchor
 * so one malformed card cannot break the rest. Employer is NOT in the markup.
 */
export function parseCards(html: string): JobCard[] {
  const results: JobCard[] = []
  // Each card is an <a class="… Teaser--listing …" …>…</a>; split on the class.
  const chunks = html.split(/<a\b(?=[^>]*class="[^"]*Teaser--listing)/).slice(1)

  for (let chunk of chunks) {
    // Truncate at the card's own closing </a> so the last card can't pick up
    // stray context from trailing non-listing teasers.
    const close = chunk.indexOf("</a>")
    if (close !== -1) chunk = chunk.slice(0, close)
    const openTag = chunk.match(/^[^>]*>/)
    if (!openTag) continue
    const href = openTag[0].match(/href="([^"]+)"/)
    const title = chunk.match(/class="[^"]*Teaser-heading[^"]*"[^>]*>([\s\S]*?)<\/h\d>/)
    if (!href || !title) continue
    const url = decodeEntities(href[1])

    const idAttr =
      openTag[0].match(/data-content-item-id="(\d+)"/) ||
      chunk.match(/data-event-data='[^']*"listingId"\s*:\s*(\d+)/) ||
      chunk.match(/data-event-data="[^"]*&quot;listingId&quot;\s*:\s*(\d+)/)

    const context = [...chunk.matchAll(/class="[^"]*Teaser-contextItem[^"]*"[^>]*>([\s\S]*?)<\/span>/g)]
    const expiration = chunk.match(
      /class="[^"]*Teaser-timestamp--expiration[^"]*"[^>]*datetime="([^"]+)"/,
    ) || chunk.match(/datetime="([^"]+)"[^>]*class="[^"]*Teaser-timestamp--expiration/)

    const slug = slugOf(url)
    const boosted = /Teaser--boosted/.test(openTag[0]) || /rel="sponsored/.test(openTag[0])

    results.push({
      id: slug ?? (idAttr ? idAttr[1] : joinKey(url)),
      title: clean(title[1]),
      company: employerFromUrl(url),
      location: context.length > 1 ? clean(context[1][1]) || null : null,
      date: null, // filled from the RSS join
      url,
      deadline: expiration ? expiration[1].slice(0, 10) : null,
      specialty: context.length > 0 ? clean(context[0][1]) || null : null,
      applyUrl: slug ? null : url, // outbound cards ARE the apply link
      boosted,
    })
  }
  return results
}

/** Every whitespace-separated query token must appear in title+specialty+location+RSS body. */
export function matchesQuery(card: JobCard, body: string, query: string): boolean {
  const haystack = [card.title, card.specialty, card.location, body]
    .filter(Boolean)
    .join("\n")
    .toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 0)
    .every((token) => haystack.includes(token))
}
