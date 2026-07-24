import {
  TENANTS,
  feedUrl,
  jobUrl,
  applyUrl,
  textFetch,
  parseFeed,
  quickInfo,
  pageTitle,
  normalizeDetailDate,
  writeError,
  type JobDetail,
} from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

/**
 * Accept the CLI's own `<tenant>:<jobID>` ids or any varbi.com job URL.
 * A bare numeric ID is rejected: the job lives on a tenant subdomain, so the
 * tenant is part of the identity.
 */
export function normalizeId(input: string): { tenant: string; jobId: string } | null {
  const url = input.match(/^https?:\/\/([a-z0-9-]+)\.varbi\.com\/.*jobID:(\d+)/i)
  if (url) return { tenant: url[1].toLowerCase(), jobId: url[2] }
  const pair = input.match(/^([a-z0-9-]+):(\d+)$/i)
  if (pair) return { tenant: pair[1].toLowerCase(), jobId: pair[2] }
  return null
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const parsed = normalizeId(opts.id)
  if (!parsed) {
    writeError(
      `Could not parse "${opts.id}" — use <tenant>:<jobID> (e.g. ki:953001) or a varbi.com job URL`,
      "BAD_ID",
    )
    return 1
  }
  const { tenant, jobId } = parsed
  const market = TENANTS.find((t) => t.slug === tenant)?.market ?? "?"

  try {
    const html = await textFetch(jobUrl(tenant, jobId))
    if (!html || !/quick-info-|<h1/i.test(html)) {
      writeError("Job not found", "NOT_FOUND")
      return 1
    }

    // Location/deadline/dates live only in the detail page's quick-info table;
    // the full ad text and the employer name live only in the tenant feed —
    // fetch both. Employer falls back to the tenant slug if the feed fails.
    let description: string | null = null
    let feedTitle: string | null = null
    let feedDate: string | null = null
    let employer: string | null = tenant
    const xml = await textFetch(feedUrl(tenant))
    if (xml) {
      const items = parseFeed(xml, tenant, market)
      employer = items[0]?.card.company ?? tenant
      const item = items.find((i) => i.card.id === `${tenant}:${jobId}`)
      if (item) {
        description = item.description || null
        feedTitle = item.card.title
        feedDate = item.card.date
      }
    }

    const job: JobDetail = {
      id: `${tenant}:${jobId}`,
      title: pageTitle(html) || feedTitle || "(untitled)",
      company: employer,
      location: quickInfo(html, "town"),
      county: quickInfo(html, "county"),
      date: normalizeDetailDate(quickInfo(html, "published")) || feedDate,
      deadline: normalizeDetailDate(quickInfo(html, "ends")),
      employmentType: quickInfo(html, "type-of-employment"),
      description,
      url: jobUrl(tenant, jobId),
      applyUrl: applyUrl(tenant, jobId),
      tenant,
      market,
    }

    if (opts.format === "plain") {
      // Conditional lines use null so the intentional blank separators survive.
      const lines = [
        job.title,
        `${job.company || "—"} · ${[job.location, job.county].filter(Boolean).join(", ") || "—"} · ${job.market}`,
        "",
        job.employmentType ? `Employment: ${job.employmentType}` : null,
        job.date ? `Published: ${job.date}` : null,
        job.deadline ? `Apply by: ${job.deadline}` : null,
        "",
        job.description || "(no description — ad may have closed and left the feed)",
        "",
        `URL: ${job.url}`,
        `Apply: ${job.applyUrl}`,
      ].filter((l): l is string => l !== null)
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
