import {
  TENANTS,
  feedUrl,
  textFetch,
  parseFeed,
  matchesQuery,
  jobageCutoff,
  writeError,
  type FeedItem,
  type JobCard,
} from "../helpers.js"

export const PAGE_SIZE = 20

export interface SearchOpts {
  query: string
  tenants: string[] // validated tenant slugs
  jobage: number
  page: number
  limit?: number
  format: "json" | "table" | "plain"
}

function renderTable(cards: JobCard[]): string {
  if (cards.length === 0) return "No results."
  const rows = cards.map((c) => {
    const title = (c.title || "").slice(0, 44).padEnd(44)
    const company = (c.company || "—").slice(0, 28).padEnd(28)
    const date = (c.date || "—").slice(0, 10)
    return `${c.id.padEnd(24)} ${title} ${company} ${date}`
  })
  const header =
    "ID".padEnd(24) + " " + "TITLE".padEnd(44) + " " + "COMPANY".padEnd(28) + " DATE"
  return [header, "-".repeat(header.length), ...rows].join("\n")
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  try {
    const selected = TENANTS.filter((t) => opts.tenants.includes(t.slug))
    const items: FeedItem[] = []
    // Sequential per tenant: keeps volume polite and failures attributable.
    for (const tenant of selected) {
      const xml = await textFetch(feedUrl(tenant.slug))
      if (!xml) continue
      items.push(...parseFeed(xml, tenant.slug, tenant.market))
    }

    let matched = items.filter((item) => matchesQuery(item, opts.query))

    if (opts.jobage > 0 && opts.jobage < 9999) {
      const cutoff = jobageCutoff(opts.jobage)
      matched = matched.filter((item) => {
        if (!item.card.date) return true // keep undated rather than silently drop
        return new Date(item.card.date + "T00:00:00Z").getTime() >= cutoff
      })
    }

    matched.sort((a, b) => (b.card.date || "").localeCompare(a.card.date || ""))

    let cards = matched.map((item) => item.card).slice((opts.page - 1) * PAGE_SIZE, opts.page * PAGE_SIZE)
    if (opts.limit !== undefined && opts.limit >= 0) cards = cards.slice(0, opts.limit)

    if (opts.format === "table") {
      process.stdout.write(renderTable(cards) + "\n")
    } else if (opts.format === "plain") {
      process.stdout.write(
        cards
          .map(
            (c) =>
              `${c.title}\n  ${c.company || "—"} · ${c.market} · ${c.date || "—"}\n  id: ${c.id}\n  ${c.url}`,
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
