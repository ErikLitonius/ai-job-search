import {
  API_URL,
  jsonFetch,
  toJobDetail,
  writeError,
  type RawJob,
} from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

/** Accept a numeric ad ID or a jobbnorge.no "…/stilling/<id>[/slug]" URL. */
export function normalizeId(input: string): string | null {
  const url = input.match(/\/stilling\/(\d+)/)
  if (url) return url[1]
  const bare = input.match(/^\d+$/)
  if (bare) return input
  return null
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const id = normalizeId(opts.id)
  if (!id) {
    writeError(`Could not parse an ad ID from "${opts.id}"`, "BAD_ID")
    return 1
  }
  try {
    // The public API has no per-job endpoint (GET /v3/Jobs/{id} → 404), so
    // detail scans the open set for the ID. A miss usually means the ad closed.
    const data = (await jsonFetch(API_URL)) as { jobs?: RawJob[] } | null
    const jobs = Array.isArray(data?.jobs) ? data.jobs : []
    const raw = jobs.find((j) => String(j.id) === id)
    const job = raw ? toJobDetail(raw) : null
    if (!job) {
      writeError("Job not found (the ad may have closed)", "NOT_FOUND")
      return 1
    }

    if (opts.format === "plain") {
      const lines = [
        job.title,
        `${job.company || "—"}${job.department ? ` · ${job.department}` : ""} · ${job.location || "—"}`,
        "",
        job.jobType ? `Job type: ${job.jobType}` : "",
        job.employmentType ? `Employment: ${job.employmentType}` : "",
        job.date ? `Published: ${job.date}` : "",
        job.deadline ? `Apply by: ${job.deadline}` : "",
        job.positionCount ? `Positions: ${job.positionCount}` : "",
        "",
        job.description || "(no summary)",
        "",
        "(Summary only — Jobbnorge's public API does not expose the full ad text.",
        " Open the URL for the complete posting.)",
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
