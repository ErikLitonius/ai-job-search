import { htmlFetch, jobUrl, parseDetailPage, writeError } from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

/** Accept a numeric job ID or a jobs.biospace.com/job/<id>/<slug>/ URL. */
export function normalizeId(input: string): string | null {
  const url = input.match(/\/job\/(\d+)/)
  if (url) return url[1]
  const bare = input.match(/^\d+$/)
  if (bare) return input
  return null
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const id = normalizeId(opts.id)
  if (!id) {
    writeError(`Could not parse a job ID from "${opts.id}"`, "BAD_ID")
    return 1
  }
  try {
    // /job/<id>/ redirects to the full slug URL; htmlFetch follows it.
    const html = await htmlFetch(jobUrl(id))
    const job = html ? parseDetailPage(html, id, jobUrl(id)) : null
    if (!job) {
      writeError("Job not found", "NOT_FOUND")
      return 1
    }

    if (opts.format === "plain") {
      // Conditional lines use null so the blank separators survive.
      const lines = [
        job.title,
        `${job.company || "—"} · ${job.location || "—"}`,
        "",
        job.employmentType ? `Employment: ${job.employmentType}` : null,
        job.salary ? `Salary: ${job.salary}` : null,
        job.date ? `Posted: ${job.date}` : null,
        job.deadline ? `Closes: ${job.deadline}` : null,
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
