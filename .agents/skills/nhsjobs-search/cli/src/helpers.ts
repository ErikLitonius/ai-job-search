// Data source: NHS Jobs England candidate search (www.jobs.nhs.uk) — the
// canonical source for NHS vacancies incl. consultant and clinical-director
// posts. Server-rendered HTML (Node/Express behind CloudFront), no WAF, no
// JS required; every search-result field carries a stable data-test
// attribute. No robots.txt exists on the host (the path serves a generic
// HTML page). The NHSBSA partner API is org-gated and NOT used. Verified
// 2026-07-24.

export const BASE_URL = "https://www.jobs.nhs.uk"
export const SEARCH_URL = `${BASE_URL}/candidate/search/results`

/** The site paginates at 10 results per page. */
export const PAGE_SIZE = 10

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
  deadline: string | null
  salary: string | null
  contractType: string | null
  workingPattern: string | null
}

export interface JobDetail {
  id: string
  title: string
  company: string | null
  location: string | null
  date: string | null
  deadline: string | null
  salary: string | null
  contractType: string | null
  employerReference: string | null
  description: string | null
  applyUrl: string | null
  url: string
}

function numericEntity(cp: number): string {
  return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : ""
}

const NAMED_ENTITIES: Record<string, string> = {
  pound: "£", euro: "€", ndash: "–", mdash: "—", hellip: "…",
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

const MONTHS: Record<string, number> = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
}

/**
 * NHS dates are "9 August 2026" on cards and zero-padded "03 August 2026" on
 * detail pages; extract the first D MMMM YYYY anywhere in the text → ISO.
 */
export function ukDateToIso(text: string | null): string | null {
  if (!text) return null
  const m = text.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/)
  if (!m) return null
  const month = MONTHS[m[2].toLowerCase()]
  if (!month) return null
  return `${m[3]}-${String(month).padStart(2, "0")}-${String(parseInt(m[1], 10)).padStart(2, "0")}`
}

/** Cutoff for --jobage N anchored to today's midnight UTC, so an ad
 * posted exactly N calendar days ago stays included for the whole day. */
export function jobageCutoff(days: number, now = new Date()): number {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - days * 86400_000
}

export function advertUrl(id: string): string {
  return `${BASE_URL}/candidate/jobadvert/${id}`
}

function dataTestBlock(chunk: string, tag: string, key: string): string | null {
  const m = chunk.match(
    new RegExp(`<${tag}[^>]*data-test="${key}"[^>]*>([\\s\\S]*?)</${tag}>`, "i"),
  )
  return m ? m[1] : null
}

function strongOf(block: string | null): string | null {
  if (!block) return null
  const m = block.match(/<strong[^>]*>([\s\S]*?)<\/strong>/i)
  return m ? clean(m[1]) || null : null
}

/**
 * Parse the search-results page into job cards. Chunked on the per-result
 * data-test marker so one malformed card cannot break the rest.
 */
export function parseSearchResults(html: string): JobCard[] {
  const results: JobCard[] = []
  const chunks = html.split(/data-test="search-result"/).slice(1)

  for (const chunk of chunks) {
    // Attribute order varies (live pages put href before data-test) — anchor
    // on the data-test via lookahead, then capture href wherever it sits.
    const link = chunk.match(
      /<a\b(?=[^>]*data-test="search-result-job-title")[^>]*href="([^"]*\/candidate\/jobadvert\/([A-Za-z0-9-]+)[^"]*)"[^>]*>([\s\S]*?)<\/a>/i,
    )
    if (!link) continue
    const id = link[2]
    const title = clean(link[3])
    if (!title) continue

    // Employer + location share one block: <h3>Employer<div class="location-font-size">City</div></h3>.
    // The nested div means a naive "to the closing </div>" match truncates —
    // anchor each field independently instead.
    const employerMatch = chunk.match(
      /data-test="search-result-location"[\s\S]*?<h3[^>]*>([\s\S]*?)<(?:div|span)[^>]*class="[^"]*location-font-size/i,
    )
    const company = employerMatch ? clean(employerMatch[1]) || null : null
    const locationMatch = chunk.match(
      /class="[^"]*location-font-size[^"]*"[^>]*>([\s\S]*?)<\/(?:div|span)>/i,
    )
    const location = locationMatch ? clean(locationMatch[1]) || null : null

    const salaryBlock = dataTestBlock(chunk, "li", "search-result-salary")
    const salaryStrong = strongOf(salaryBlock)
    const salaryTail = salaryBlock
      ? clean(salaryBlock.replace(/[\s\S]*<\/strong>/i, "")) || null
      : null

    results.push({
      id,
      title,
      company,
      location,
      date: ukDateToIso(strongOf(dataTestBlock(chunk, "li", "search-result-publicationDate"))),
      url: advertUrl(id),
      deadline: ukDateToIso(strongOf(dataTestBlock(chunk, "li", "search-result-closingDate"))),
      salary: salaryStrong ? [salaryStrong, salaryTail].filter(Boolean).join(" ") : null,
      contractType: strongOf(dataTestBlock(chunk, "li", "search-result-jobType")),
      workingPattern: strongOf(dataTestBlock(chunk, "li", "search-result-workingPattern")),
    })
  }

  return results
}

/** First element with the given id — the page renders details twice (mobile + desktop), take the first. */
export function byId(html: string, id: string): string | null {
  const m = html.match(new RegExp(`<[a-z0-9]+[^>]*\\bid="${id}"[^>]*>([\\s\\S]*?)</[a-z0-9]+>`, "i"))
  return m ? m[1] : null
}

/** Longer sections (job_overview etc.) span nested tags — grab from after the
 * opening tag up to the next section-id marker used by the template. */
export function sectionById(html: string, id: string): string | null {
  const open = html.match(new RegExp(`<[a-z0-9]+[^>]*\\bid="${id}"[^>]*>`, "i"))
  if (!open || open.index === undefined) return null
  const rest = html.slice(open.index + open[0].length)
  const end = rest.search(
    /\bid="(job_overview|job_description|about_organisation|contact_details|closing_date|date_posted|employer_location_heading)"/i,
  )
  const body = end === -1 ? rest.slice(0, 20000) : rest.slice(0, end)
  // The cut can land mid-opening-tag (just before the id attribute) — trim it.
  return body.replace(/<[a-z0-9][^>]*$/i, "")
}

export function parseAdPage(html: string, id: string): JobDetail | null {
  const title = byId(html, "heading")
  if (!title) return null

  const sections: string[] = []
  for (const sec of ["job_overview", "job_description", "about_organisation"]) {
    const raw = sectionById(html, sec)
    if (raw) {
      // The Details-block labels sit between about_organisation and the
      // date_posted boundary id — strip the leaked "Details"/"Date posted"
      // tail at the text level.
      const text = htmlToText(raw)
        .replace(/\n?Details(\nDate posted)?\s*$/i, "")
        .trim()
      if (text) sections.push(text)
    }
  }

  let applyUrl: string | null = null
  const applyById =
    html.match(/<a[^>]*id="apply-[^"]*"[^>]*href="([^"]+)"/i) ||
    html.match(/<a[^>]*href="([^"]+)"[^>]*id="apply-[^"]*"/i)
  if (applyById) applyUrl = decodeHtmlEntities(applyById[1])
  if (applyUrl && applyUrl.startsWith("//")) applyUrl = `https:${applyUrl}`
  else if (applyUrl && applyUrl.startsWith("/")) applyUrl = `${BASE_URL}${applyUrl}`

  return {
    id,
    title: clean(title),
    company: byId(html, "employer_name") ? clean(byId(html, "employer_name")!) : null,
    location: null, // filled from the address block by the caller when present
    date: ukDateToIso(byId(html, "date_posted") ? clean(byId(html, "date_posted")!) : null),
    deadline: ukDateToIso(byId(html, "closing_date") ? clean(byId(html, "closing_date")!) : null),
    // Fixed-salary ads use fixed_salary; banded/Agenda-for-Change ads use range_salary.
    salary: (() => {
      const raw = byId(html, "fixed_salary") ?? byId(html, "range_salary")
      return raw ? clean(raw) : null
    })(),
    contractType: byId(html, "contract_type") ? clean(byId(html, "contract_type")!) : null,
    employerReference: byId(html, "trac-job-reference")
      ? clean(byId(html, "trac-job-reference")!)
      : null,
    description: sections.length > 0 ? sections.join("\n\n") : null,
    applyUrl,
    url: advertUrl(id),
  }
}

/** Address lines on the detail page: employer_address_line_1, _2, … */
export function parseAddress(html: string): string | null {
  const parts: string[] = []
  for (let i = 1; i <= 5; i++) {
    const line = byId(html, `employer_address_line_${i}`)
    if (line) {
      const text = clean(line)
      if (text) parts.push(text)
    }
  }
  return parts.length > 0 ? parts.join(", ") : null
}
