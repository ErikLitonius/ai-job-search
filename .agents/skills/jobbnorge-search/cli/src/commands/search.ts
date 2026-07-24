import {
  API_URL,
  jsonFetch,
  toJobCard,
  matchesQuery,
  matchesLocation,
  jobageCutoff,
  writeError,
  type JobCard,
  type RawJob,
} from "../helpers.js"

export const PAGE_SIZE = 20

export interface SearchOpts {
  query: string
  location?: string
  employers: number[]
  jobage: number
  page: number
  limit?: number
  format: "json" | "table" | "plain"
}

/**
 * One request per run: the API's `term` param only matches titles (verified:
 * "anestesi" → 0 hits while title-matched terms hit), so we pull the open set
 * — optionally scoped by employer and by the API's coarse `period` filter —
 * and match the query client-side. `orderby=Published` also pins the
 * otherwise-randomized (promoted-ad rotation) result order.
 */
export function buildUrl(opts: SearchOpts): string {
  const params = new URLSearchParams()
  params.set("orderby", "Published")
  if (opts.jobage <= 1) params.set("period", "Day")
  else if (opts.jobage <= 7) params.set("period", "Week")
  for (const id of opts.employers) params.append("employer", String(id))
  const qs = params.toString()
  return qs ? `${API_URL}?${qs}` : API_URL
}

function renderTable(cards: JobCard[]): string {
  if (cards.length === 0) return "No results."
  const rows = cards.map((c) => {
    const title = (c.title || "").slice(0, 44).padEnd(44)
    const company = (c.company || "—").slice(0, 28).padEnd(28)
    const loc = (c.location || "—").slice(0, 14).padEnd(14)
    const date = (c.date || "—").slice(0, 10)
    return `${c.id.padEnd(8)} ${title} ${company} ${loc} ${date}`
  })
  const header =
    "ID".padEnd(8) +
    " " +
    "TITLE".padEnd(44) +
    " " +
    "COMPANY".padEnd(28) +
    " " +
    "LOCATION".padEnd(14) +
    " DATE"
  return [header, "-".repeat(header.length), ...rows].join("\n")
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  try {
    const data = (await jsonFetch(buildUrl(opts))) as { jobs?: RawJob[] } | null
    const jobs = Array.isArray(data?.jobs) ? data.jobs : []

    // Convert once, then filter on the pair (query/location need the raw
    // payload, jobage needs the parsed date).
    let matched = jobs
      .map((raw) => ({ raw, card: toJobCard(raw) }))
      .filter((p): p is { raw: RawJob; card: JobCard } => p.card !== null)
      .filter((p) => matchesQuery(p.raw, opts.query))

    if (opts.location) {
      const location = opts.location
      matched = matched.filter((p) => matchesLocation(p.raw, location))
    }

    if (opts.jobage > 0 && opts.jobage < 9999) {
      const cutoff = jobageCutoff(opts.jobage)
      matched = matched.filter((p) => {
        if (!p.card.date) return true // keep undated rather than silently drop
        return new Date(p.card.date + "T00:00:00Z").getTime() >= cutoff
      })
    }

    let cards = matched
      .map((p) => p.card)
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .slice((opts.page - 1) * PAGE_SIZE, opts.page * PAGE_SIZE)
    if (opts.limit !== undefined && opts.limit >= 0) cards = cards.slice(0, opts.limit)

    if (opts.format === "table") {
      process.stdout.write(renderTable(cards) + "\n")
    } else if (opts.format === "plain") {
      process.stdout.write(
        cards
          .map(
            (c) =>
              `${c.title}\n  ${c.company || "—"} · ${c.location || "—"} · ${c.date || "—"}${c.deadline ? ` · frist ${c.deadline}` : ""}\n  id: ${c.id}\n  ${c.url}`,
          )
          .join("\n\n") + "\n",
      )
    } else {
      process.stdout.write(
        JSON.stringify(
          { meta: { count: cards.length, page: opts.page }, results: cards },
          null,
          2,
        ) + "\n",
      )
    }
    return 0
  } catch (e) {
    writeError(e instanceof Error ? e.message : String(e), "SEARCH_FAILED")
    return 1
  }
}
