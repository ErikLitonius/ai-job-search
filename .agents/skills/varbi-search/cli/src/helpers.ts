// Data source: Varbi — the multi-tenant recruitment ATS used by Swedish and
// Finnish universities and healthcare regions. Each tenant exposes a public
// RSS 2.0 feed of ALL open positions at https://<tenant>.varbi.com/what:rssfeed/
// (full ad text in <description>, no cap) and detail pages at
// .../what:job/jobID:<n>/. The feed has no query params — filtering is
// client-side. robots.txt only blocks named SEO crawlers; these paths are
// permitted. Verified 2026-07-24.

export interface Tenant {
  slug: string
  market: "SE" | "FI"
}

/** Configured tenants: SE regions/universities + FI universities. */
export const TENANTS: Tenant[] = [
  { slug: "regionstockholm", market: "SE" },
  { slug: "vgregion", market: "SE" },
  { slug: "ki", market: "SE" },
  { slug: "uu", market: "SE" },
  { slug: "lu", market: "SE" },
  { slug: "oulunyliopisto", market: "FI" },
  { slug: "uef", market: "FI" },
]

export function feedUrl(tenant: string): string {
  return `https://${tenant}.varbi.com/what:rssfeed/`
}

export function jobUrl(tenant: string, jobId: string): string {
  return `https://${tenant}.varbi.com/en/what:job/jobID:${jobId}/`
}

export function applyUrl(tenant: string, jobId: string): string {
  return `https://${tenant}.varbi.com/se/what:login/jobID:${jobId}/type:job/apply:1/`
}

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
        Accept: "application/rss+xml,application/xml,text/html;q=0.9,*/*;q=0.8",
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

export interface JobCard {
  id: string
  title: string
  company: string | null
  location: string | null
  date: string | null
  url: string
  tenant: string
  market: string
}

export interface JobDetail extends JobCard {
  county: string | null
  deadline: string | null
  employmentType: string | null
  description: string | null
  applyUrl: string
}

/** Internal feed item, kept separate so the (large) description never leaks
 * into search output — it is only used for client-side keyword filtering. */
export interface FeedItem {
  card: JobCard
  description: string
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

/**
 * Decode to fixpoint (max 3 passes): Varbi feeds double-escape author-typed
 * entities — the raw XML can carry `&amp;quot;`, which a single decode pass
 * would leave as `&quot;` in user-facing text.
 */
export function decodeEntitiesDeep(text: string): string {
  let prev = text
  for (let i = 0; i < 3; i++) {
    const next = decodeEntities(prev)
    if (next === prev) return next
    prev = next
  }
  return prev
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
}

export function clean(html: string): string {
  return decodeEntities(stripTags(html))
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  // Swedish/Finnish-locale abbreviations that differ from English
  maj: 5, okt: 10, tammi: 1, helmi: 2, maalis: 3, huhti: 4, touko: 5,
  kesä: 6, heinä: 7, elo: 8, syys: 9, loka: 10, marras: 11, joulu: 12,
}

/**
 * Quick-info dates render locale-dependently: ISO "2026-08-09" on some
 * tenants, "03.Aug.2026" / "03.aug.2026" on others. Normalize to ISO.
 */
export function normalizeDetailDate(text: string | null): string | null {
  if (!text) return null
  const t = text.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t
  const m = t.match(/^(\d{1,2})\.([A-Za-zäöå]+)\.(\d{4})$/)
  if (m) {
    const month = MONTHS[m[2].toLowerCase()]
    if (month) {
      return `${m[3]}-${String(month).padStart(2, "0")}-${String(parseInt(m[1], 10)).padStart(2, "0")}`
    }
  }
  return t // unrecognized format: pass through rather than drop
}

/**
 * RFC 822 pubDate ("Mon, 20 Jul 2026 00:00:00 +0200") → ISO date.
 * Parsed from the date components directly — item times are always midnight
 * local, so a Date() round-trip through UTC would shift the day.
 */
export function pubDateToIso(text: string | null): string | null {
  if (!text) return null
  const m = text.match(/(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})/)
  if (!m) return null
  const month = MONTHS[m[2].toLowerCase()]
  if (!month) return null
  return `${m[3]}-${String(month).padStart(2, "0")}-${String(parseInt(m[1], 10)).padStart(2, "0")}`
}

/** Cutoff for --jobage N anchored to today's midnight UTC, so an ad
 * published exactly N calendar days ago stays included for the whole day. */
export function jobageCutoff(days: number, now = new Date()): number {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - days * 86400_000
}

const EMPLOYER_PREFIXES = [/^Nya lediga jobb hos\s+/i, /^Avoimet työpaikat:\s+/i]

/** Channel title → employer name ("Nya lediga jobb hos X" / "Avoimet työpaikat: X"). */
export function employerFromChannelTitle(title: string | null): string | null {
  if (!title) return null
  let name = title.trim()
  for (const prefix of EMPLOYER_PREFIXES) name = name.replace(prefix, "")
  return name || null
}

function firstTag(xml: string, tag: string): string | null {
  const m = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))
  return m ? m[1].trim() : null
}

/**
 * Parse a tenant's RSS feed into feed items. Items are split independently so
 * one malformed item cannot break the rest. Feed items carry exactly
 * title/link/description/pubDate/guid; employer comes from the channel title
 * and location is NOT in the feed (detail-page only).
 */
export function parseFeed(xml: string, tenant: string, market: string): FeedItem[] {
  const channelTitle = firstTag(xml.slice(0, xml.indexOf("<item>") === -1 ? xml.length : xml.indexOf("<item>")), "title")
  const employer = employerFromChannelTitle(channelTitle)
  const items: FeedItem[] = []

  const chunks = xml.split("<item>").slice(1)
  for (const chunk of chunks) {
    const link = firstTag(chunk, "link")
    if (!link) continue
    const idMatch = link.match(/jobID:(\d+)/)
    if (!idMatch) continue
    const title = firstTag(chunk, "title")
    if (!title) continue
    const jobId = idMatch[1]
    items.push({
      card: {
        id: `${tenant}:${jobId}`,
        title: decodeEntitiesDeep(title),
        company: employer,
        location: null,
        date: pubDateToIso(firstTag(chunk, "pubDate")),
        url: decodeEntities(link),
        tenant,
        market,
      },
      description: decodeEntitiesDeep(firstTag(chunk, "description") ?? ""),
    })
  }
  return items
}

/** Every whitespace-separated query token must appear (case-insensitive) in title+description. */
export function matchesQuery(item: FeedItem, query: string): boolean {
  const haystack = (item.card.title + "\n" + item.description).toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 0)
    .every((token) => haystack.includes(token))
}

/** First quick-info-<key> table row's <td> text on a detail page, or null. */
export function quickInfo(html: string, key: string): string | null {
  const m = html.match(
    new RegExp(`class="[^"]*quick-info-${key}[^"]*"[\\s\\S]*?<td[^>]*>([\\s\\S]*?)</td>`),
  )
  return m ? clean(m[1]) || null : null
}

/** Detail-page <h1> title. */
export function pageTitle(html: string): string | null {
  const m = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)
  return m ? clean(m[1]) || null : null
}
