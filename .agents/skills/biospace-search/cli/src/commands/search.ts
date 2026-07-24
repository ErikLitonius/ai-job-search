import {
  BASE_URL,
  htmlFetch,
  parseSearchResults,
  writeError,
  type JobCard,
} from "../helpers.js"

export interface SearchOpts {
  query: string
  facet?: string
  page: number
  limit?: number
  format: "json" | "table" | "plain"
}

/**
 * Madgex URL scheme: keywords as query string, page and facet as PATH
 * segments — /jobs/{facet}/{page}/?keywords=… . There is no date filter and
 * no sort control (relevance only), hence no jobage support (documented).
 */
export function buildUrl(opts: SearchOpts): string {
  const segments = [opts.facet, opts.page > 1 ? String(opts.page) : null]
    .filter((s): s is string => !!s)
    .join("/")
  const path = segments ? `/jobs/${segments}/` : "/jobs/"
  return `${BASE_URL}${path}?keywords=${encodeURIComponent(opts.query)}`
}

function renderTable(cards: JobCard[]): string {
  if (cards.length === 0) return "No results."
  const rows = cards.map((c) => {
    const title = (c.title || "").slice(0, 46).padEnd(46)
    const company = (c.company || "—").slice(0, 32).padEnd(32)
    const loc = (c.location || "—").slice(0, 22).padEnd(22)
    return `${c.id.padEnd(9)} ${title} ${company} ${loc}`
  })
  const header =
    "ID".padEnd(9) + " " + "TITLE".padEnd(46) + " " + "COMPANY".padEnd(32) + " LOCATION"
  return [header, "-".repeat(header.length + 14), ...rows].join("\n")
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  try {
    const html = await htmlFetch(buildUrl(opts))
    let cards = parseSearchResults(html)
    if (opts.limit !== undefined) cards = cards.slice(0, opts.limit)

    if (opts.format === "table") {
      process.stdout.write(renderTable(cards) + "\n")
    } else if (opts.format === "plain") {
      process.stdout.write(
        cards
          .map(
            (c) =>
              `${c.title}\n  ${c.company || "—"} · ${c.location || "—"}${c.salary ? ` · ${c.salary}` : ""}\n  id: ${c.id}\n  ${c.url}`,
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
