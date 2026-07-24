import {
  advertUrl,
  htmlFetch,
  parseAdPage,
  parseAddress,
  writeError,
} from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

/** Accept a job reference (e.g. C9210-26-0313) or a jobs.nhs.uk jobadvert URL. */
export function normalizeId(input: string): string | null {
  const url = input.match(/\/candidate\/jobadvert\/([A-Za-z0-9-]+)/)
  if (url) return url[1]
  // References are alphanumeric with dashes and contain at least one digit.
  if (/^[A-Za-z0-9-]+$/.test(input) && /\d/.test(input)) return input
  return null
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const id = normalizeId(opts.id)
  if (!id) {
    writeError(`Could not parse a job reference from "${opts.id}"`, "BAD_ID")
    return 1
  }
  try {
    const html = await htmlFetch(advertUrl(id))
    const job = html ? parseAdPage(html, id) : null
    if (!job) {
      writeError("Job not found", "NOT_FOUND")
      return 1
    }
    job.location = parseAddress(html)

    if (opts.format === "plain") {
      // Conditional lines use null so the blank separators survive.
      const lines = [
        job.title,
        `${job.company || "—"} · ${job.location || "—"}`,
        "",
        job.salary ? `Salary: ${job.salary}` : null,
        job.contractType ? `Contract: ${job.contractType}` : null,
        job.date ? `Posted: ${job.date}` : null,
        job.deadline ? `Closes: ${job.deadline}` : null,
        job.employerReference ? `Employer ref: ${job.employerReference}` : null,
        "",
        job.description || "(no description)",
        "",
        `URL: ${job.url}`,
        job.applyUrl ? `Apply: ${job.applyUrl}` : null,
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
