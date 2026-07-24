import { BASE_URL, textFetch, parseAdPage, writeError, type JobDetail } from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

const LOOKUP_URL = `${BASE_URL}/fi/api/fetch-job-language-version/`

/**
 * Accept a kuntarekry.fi job URL (→ slug) or any bare token (→ ext-id
 * candidate). Ext-ids come in every casing shape (`732401`,
 * `ESPOO-03-1210-26`, `Pirha-01-4517-26`, `siso-10205`), so non-URL input is
 * resolved via the ext-id lookup API first, with a slug fetch as fallback.
 */
export function normalizeId(input: string): { slug?: string; extId?: string } | null {
  const url = input.match(/kuntarekry\.fi\/(?:fi|se|en)\/tyopaikat\/([a-z0-9-]+)\/?/i)
  if (url) return { slug: url[1].toLowerCase() }
  if (/^[a-zA-Z0-9åäöÅÄÖ][a-zA-Z0-9åäöÅÄÖ-]*$/.test(input)) return { extId: input }
  return null
}

/** Resolve an ext-id to a slug via the site's lookup API; null if unknown. */
async function lookupSlug(extId: string): Promise<string | null> {
  const text = (
    await textFetch(`${LOOKUP_URL}?ext_id=${encodeURIComponent(extId)}&lang=fi`)
  ).trim()
  if (!text || text.includes("<")) return null
  return text
}

async function fetchJob(slug: string, id: string): Promise<JobDetail | null> {
  const url = `${BASE_URL}/fi/tyopaikat/${slug}/`
  const html = await textFetch(url)
  return html ? parseAdPage(html, id, url) : null
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const parsed = normalizeId(opts.id.trim())
  if (!parsed) {
    writeError(`Could not parse a job id or URL from "${opts.id}"`, "BAD_ID")
    return 1
  }
  try {
    let job: JobDetail | null = null
    if (parsed.slug) {
      job = await fetchJob(parsed.slug, parsed.slug)
    } else if (parsed.extId) {
      const slug = await lookupSlug(parsed.extId)
      if (slug) {
        job = await fetchJob(slug, parsed.extId)
      }
      if (!job && /[a-zåäö]/.test(parsed.extId) && parsed.extId.includes("-")) {
        // Not a known ext-id — the token may itself be a job slug.
        job = await fetchJob(parsed.extId.toLowerCase(), parsed.extId.toLowerCase())
      }
    }
    if (!job) {
      writeError("Job not found", "NOT_FOUND")
      return 1
    }

    if (opts.format === "plain") {
      const lines = [
        job.title,
        `${job.company || "—"} · ${[job.location, job.region].filter(Boolean).join(", ") || "—"}`,
        "",
        job.employmentType ? `Employment: ${job.employmentType}` : "",
        job.date ? `Posted: ${job.date}` : "",
        job.deadline ? `Apply by: ${job.deadline}` : "",
        "",
        job.description || "(no description)",
        "",
        `URL: ${job.url}`,
      ].filter((l) => l !== "")
      process.stdout.write(lines.join("\n") + "\n")
    } else {
      process.stdout.write(JSON.stringify(job, null, 2) + "\n")
    }
    return 0
  } catch (e) {
    writeError(e instanceof Error ? e.message : String(e), "DETAIL_FAILED")
    return 1
  }
}
