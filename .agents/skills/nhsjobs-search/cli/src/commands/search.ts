import {
  SEARCH_URL,
  htmlFetch,
  parseSearchResults,
  jobageCutoff,
  writeError,
  type JobCard,
} from "../helpers.js"

export interface SearchOpts {
  query: string
  location?: string
  distance?: number
  jobage: number
  page: number
  limit?: number
  format: "json" | "table" | "plain"
}

/**
 * The site has NO posted-within filter (a jobage param is silently ignored),
 * so we always sort newest-first and apply the cutoff client-side. `language`
 * is pinned to `en` (the Welsh locale shares these paths).
 */
export function buildUrl(opts: SearchOpts): string {
  const params = new URLSearchParams()
  params.set("keyword", opts.query)
  if (opts.location) {
    params.set("location", opts.location)
    if (opts.distance) params.set("distance", String(opts.distance))
  }
  params.set("sort", "publicationDateDesc")
  params.set("language", "en")
  if (opts.page > 1) params.set("page", String(opts.page))
  return `${SEARCH_URL}?${params.toString()}`
}

function renderTable(cards: JobCard[]): string {
  if (cards.length === 0) return "No results."
  const rows = cards.map((c) => {
    const title = (c.title || "").slice(0, 40).padEnd(40)
    const company = (c.company || "—").slice(0, 30).padEnd(30)
    const loc = (c.location || "—").slice(0, 18).padEnd(18)
    const date = (c.date || "—").slice(0, 10)
    return `${c.id.padEnd(14)} ${title} ${company} ${loc} ${date}`
  })
  const header =
    "ID".padEnd(14) +
    " " +
    "TITLE".padEnd(40) +
    " " +
    "COMPANY".padEnd(30) +
    " " +
    "LOCATION".padEnd(18) +
    " DATE"
  return [header, "-".repeat(header.length), ...rows].join("\n")
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  try {
    const html = await htmlFetch(buildUrl(opts))
    let cards = parseSearchResults(html)

    if (opts.jobage > 0 && opts.jobage < 9999) {
      const cutoff = jobageCutoff(opts.jobage)
      cards = cards.filter((c) => {
        if (!c.date) return true // keep undated rather than silently drop
        return new Date(c.date + "T00:00:00Z").getTime() >= cutoff
      })
    }

    if (opts.limit !== undefined && opts.limit >= 0) cards = cards.slice(0, opts.limit)

    if (opts.format === "table") {
      process.stdout.write(renderTable(cards) + "\n")
    } else if (opts.format === "plain") {
      process.stdout.write(
        cards
          .map(
            (c) =>
              `${c.title}\n  ${c.company || "—"} · ${c.location || "—"} · ${c.date || "—"}${c.deadline ? ` · closes ${c.deadline}` : ""}\n  id: ${c.id}\n  ${c.url}`,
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
