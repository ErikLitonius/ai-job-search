import {
  POSITION_URL,
  jsonFetch,
  toJobDetail,
  writeError,
  type RawPosition,
} from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

/** Accept a numeric position ID or a tyopaikat.laakarilehti.fi/tyopaikat/<id> URL. */
export function normalizeId(input: string): string | null {
  const url = input.match(/\/tyopaikat\/(\d+)/)
  if (url) return url[1]
  const bare = input.match(/^\d+$/)
  if (bare) return input
  return null
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const id = normalizeId(opts.id)
  if (!id) {
    writeError(`Could not parse a position ID from "${opts.id}"`, "BAD_ID")
    return 1
  }
  try {
    // The per-id endpoint returns the same object as the list. The SPA
    // catch-all serves HTML shells with 200 for bad paths — jsonFetch
    // returns null for those, which lands in NOT_FOUND correctly.
    const data = (await jsonFetch(`${POSITION_URL}/${id}`)) as RawPosition | null
    const job = data ? toJobDetail(data) : null
    if (!job) {
      writeError("Job not found", "NOT_FOUND")
      return 1
    }

    if (opts.format === "plain") {
      // Conditional lines use null so the blank separators survive.
      const lines = [
        job.title,
        job.subtitle,
        `${job.company || "—"} · ${job.location || "—"}${job.wellbeingArea ? ` · ${job.wellbeingArea}` : ""}`,
        "",
        job.employmentType ? `Employment: ${job.employmentType}${job.remote ? " (remote possible)" : ""}` : null,
        job.specialties.length > 0 ? `Specialties: ${job.specialties.join(", ")}` : null,
        job.salary ? `Salary: ${job.salary}` : null,
        job.date ? `Published: ${job.date}` : null,
        job.deadline ? `Hakuaika päättyy: ${job.deadline}` : null,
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
