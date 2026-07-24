// Data source: JobTech JobSearch API (Platsbanken / Arbetsförmedlingen).
// Open data, explicitly free for any purpose, no authentication required.
// Docs: https://jobsearch.api.jobtechdev.se + https://gitlab.com/arbetsformedlingen
// An optional API key (being phased out server-side) is passed through from
// the JOBTECH_API_KEY environment variable if set.

export const SEARCH_URL = "https://jobsearch.api.jobtechdev.se/search"
export const AD_URL = "https://jobsearch.api.jobtechdev.se/ad"

/** Results per page requested from the API (`offset` paging underneath). */
export const PAGE_SIZE = 20

export function writeError(error: string, code: string): void {
  process.stderr.write(JSON.stringify({ error, code }) + "\n")
}

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

/** Fetch JSON with exponential backoff on 429/5xx. Returns null on a 404. */
export async function jsonFetch(url: string): Promise<unknown | null> {
  const headers: Record<string, string> = {
    "User-Agent": UA,
    Accept: "application/json",
  }
  const apiKey = process.env.JOBTECH_API_KEY
  if (apiKey) headers["api-key"] = apiKey

  const maxRetries = 6
  let delay = 500
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const response = await fetch(url, {
      headers,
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
}

export interface JobDetail extends JobCard {
  description: string | null
  deadline: string | null
  employmentType: string | null
  occupation: string | null
  municipality: string | null
  region: string | null
  vacancies: number | null
  applyUrl: string | null
}

/* The API returns typed JSON; these narrow the parts we read. */
interface RawAddress {
  municipality?: string | null
  region?: string | null
  country?: string | null
}
interface RawHit {
  id?: string | number
  headline?: string | null
  publication_date?: string | null
  webpage_url?: string | null
  employer?: { name?: string | null; workplace?: string | null } | null
  workplace_address?: RawAddress | null
}
interface RawAd extends RawHit {
  description?: { text?: string | null } | null
  application_deadline?: string | null
  employment_type?: { label?: string | null } | null
  occupation?: { label?: string | null } | null
  number_of_vacancies?: number | null
  application_details?: { url?: string | null } | null
}

function locationOf(address: RawAddress | null | undefined): string | null {
  if (!address) return null
  return address.municipality || address.region || address.country || null
}

export function adUrl(id: string): string {
  return `https://arbetsformedlingen.se/platsbanken/annonser/${id}`
}

export function toJobCard(raw: unknown): JobCard | null {
  const hit = raw as RawHit
  if (hit == null || hit.id == null || !hit.headline) return null
  const id = String(hit.id)
  return {
    id,
    title: hit.headline,
    company: hit.employer?.name || hit.employer?.workplace || null,
    location: locationOf(hit.workplace_address),
    date: hit.publication_date || null,
    url: hit.webpage_url || adUrl(id),
  }
}

export function toJobDetail(raw: unknown): JobDetail | null {
  const ad = raw as RawAd
  const card = toJobCard(ad)
  if (!card) return null
  return {
    ...card,
    description: ad.description?.text || null,
    deadline: ad.application_deadline || null,
    employmentType: ad.employment_type?.label || null,
    occupation: ad.occupation?.label || null,
    municipality: ad.workplace_address?.municipality || null,
    region: ad.workplace_address?.region || null,
    vacancies: ad.number_of_vacancies ?? null,
    applyUrl: ad.application_details?.url || null,
  }
}

/** ISO timestamp for "N days ago", for the API's `published-after` filter. */
export function publishedAfter(days: number): string | null {
  if (!days || days <= 0 || days >= 9999) return null
  const then = new Date(Date.now() - days * 86400_000)
  return then.toISOString().slice(0, 19)
}
