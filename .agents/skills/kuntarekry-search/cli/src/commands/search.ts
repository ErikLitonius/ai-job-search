import {
  BASE_URL,
  SEARCH_PATH,
  PAGE_SIZE,
  textFetch,
  parseSearchResults,
  writeError,
  type JobCard,
} from "../helpers.js"

export interface SearchOpts {
  query: string
  jobage: number
  page: number
  limit?: number
  format: "json" | "table" | "plain"
}

/**
 * The site loads progressively via a growing `limit` param rather than an
 * offset, so page N means "fetch N*24 cards, keep the last 24".
 */
function buildUrl(opts: SearchOpts): string {
  const params = new URLSearchParams()
  params.set("desc", opts.query)
  params.set("limit", String(opts.page * PAGE_SIZE))
  return `${BASE_URL}${SEARCH_PATH}?${params.toString()}`
}

/** No posting-age parameter on the portal — filter client-side on the date. */
function withinJobage(card: JobCard, days: number): boolean {
  if (!days || days >= 9999) return true
  if (!card.date) return true
  const cutoff = Date.now() - days * 86400_000
  return new Date(card.date + "T00:00:00Z").getTime() >= cutoff
}

function renderTable(cards: JobCard[]): string {
  if (cards.length === 0) return "No results."
  const rows = cards.map((c) => {
    const title = (c.title || "").slice(0, 52).padEnd(52)
    const company = (c.company || "—").slice(0, 28).padEnd(28)
    const date = c.date || "—"
    return `${c.id.padEnd(18)} ${title} ${company} ${date}`
  })
  const header =
    "ID".padEnd(18) + " " + "TITLE".padEnd(52) + " " + "COMPANY".padEnd(28) + " DATE"
  return [header, "-".repeat(header.length), ...rows].join("\n")
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  try {
    const html = await textFetch(buildUrl(opts))
    let cards = parseSearchResults(html)
      .slice((opts.page - 1) * PAGE_SIZE)
      .filter((c) => withinJobage(c, opts.jobage))
    if (opts.limit !== undefined && opts.limit >= 0) cards = cards.slice(0, opts.limit)

    if (opts.format === "table") {
      process.stdout.write(renderTable(cards) + "\n")
    } else if (opts.format === "plain") {
      process.stdout.write(
        cards
          .map(
            (c) =>
              `${c.title}\n  ${c.company || "—"} · ${c.date || "—"} (deadline ${c.deadline || "—"})\n  id: ${c.id}\n  ${c.url}`,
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
