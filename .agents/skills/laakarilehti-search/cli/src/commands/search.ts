import {
  POSITIONS_URL,
  FETCH_PAGE_SIZE,
  jsonFetch,
  toJobCard,
  matchesQuery,
  matchesLocation,
  jobageCutoff,
  writeError,
  type Envelope,
  type RawPosition,
  type JobCard,
} from "../helpers.js"

export const PAGE_SIZE = 20

export interface SearchOpts {
  query: string
  location?: string
  jobage: number
  page: number
  limit?: number
  format: "json" | "table" | "plain"
}

function renderTable(cards: JobCard[]): string {
  if (cards.length === 0) return "No results. (Normal here: this is a small premium board — often <10 open ads.)"
  const rows = cards.map((c) => {
    const title = (c.title || "").slice(0, 48).padEnd(48)
    const company = (c.company || "—").slice(0, 32).padEnd(32)
    const loc = (c.location || "—").slice(0, 14).padEnd(14)
    const date = (c.date || "—").slice(0, 10)
    return `${c.id.padEnd(6)} ${title} ${company} ${loc} ${date}`
  })
  const header =
    "ID".padEnd(6) +
    " " +
    "TITLE".padEnd(48) +
    " " +
    "COMPANY".padEnd(32) +
    " " +
    "LOCATION".padEnd(14) +
    " DATE"
  return [header, "-".repeat(header.length), ...rows].join("\n")
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  try {
    // Fetch the whole open set (tiny board; DRF-paginated just in case) and
    // filter client-side: the server's speciality facet is usually empty on
    // live ads, so text matching over title+description is the reliable path.
    const positions: RawPosition[] = []
    let url: string | null = `${POSITIONS_URL}?page=1&page_size=${FETCH_PAGE_SIZE}`
    let hops = 0
    while (url && hops < 10) {
      const data = (await jsonFetch(url)) as Envelope | null
      if (!data || !Array.isArray(data.results)) {
        // On a board where empty results are NORMAL, a broken/moved API must
        // not masquerade as zero hits — fail loudly on the first hop.
        if (hops === 0) {
          writeError(
            "API endpoint did not return the expected JSON envelope (moved or broken?)",
            "FETCH_FAILED",
          )
          return 1
        }
        break
      }
      positions.push(...data.results)
      url = data.next ?? null
      hops++
    }

    let matched = positions
      .map((raw) => ({ raw, card: toJobCard(raw) }))
      .filter((p): p is { raw: RawPosition; card: JobCard } => p.card !== null)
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
    if (opts.limit !== undefined) cards = cards.slice(0, opts.limit)

    if (opts.format === "table") {
      process.stdout.write(renderTable(cards) + "\n")
    } else if (opts.format === "plain") {
      process.stdout.write(
        (cards.length === 0
          ? "No results. (Normal here: small premium board.)"
          : cards
              .map(
                (c) =>
                  `${c.title}\n  ${c.company || "—"} · ${c.location || "—"} · ${c.date || "—"}${c.deadline ? ` · hakuaika päättyy ${c.deadline}` : ""}\n  id: ${c.id}\n  ${c.url}`,
              )
              .join("\n\n")) + "\n",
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
