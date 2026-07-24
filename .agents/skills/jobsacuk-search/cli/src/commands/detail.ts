import { BASE_URL, htmlFetch, parseAdPage, writeError } from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

/** Accept a job code (e.g. DSF922) or a jobs.ac.uk /job/<code>/... URL. */
export function normalizeId(input: string): string | null {
  const url = input.match(/jobs\.ac\.uk\/job\/([A-Za-z0-9]+)/)
  if (url) return url[1].toUpperCase()
  const bare = input.match(/^[A-Za-z0-9]{4,10}$/)
  if (bare) return input.toUpperCase()
  return null
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const id = normalizeId(opts.id)
  if (!id) {
    writeError(`Could not parse a job code from "${opts.id}"`, "BAD_ID")
    return 1
  }
  try {
    const url = `${BASE_URL}/job/${id}`
    const html = await htmlFetch(url)
    const job = html ? parseAdPage(html, id, url) : null
    if (!job) {
      writeError("Job not found", "NOT_FOUND")
      return 1
    }

    if (opts.format === "plain") {
      const lines = [
        job.title,
        `${job.company || "—"}${job.department ? " · " + job.department : ""} · ${job.location || "—"}`,
        "",
        job.employmentType ? `Employment: ${job.employmentType}` : "",
        job.date ? `Posted: ${job.date}` : "",
        job.deadline ? `Closes: ${job.deadline}` : "",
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
