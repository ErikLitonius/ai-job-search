import {
  SEARCH_URL,
  PAGE_SIZE,
  postJson,
  toJobCard,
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

function buildBody(opts: SearchOpts): unknown {
  return {
    propertyFilter: [],
    resultPage: opts.page,
    resultCount: PAGE_SIZE,
    selectedSpecialties: [],
    selectedCounties: [],
    selectedMunicipalities: [],
    selectedCategories: [],
    selectedJobTypes: [],
    searchString: opts.query,
  }
}

/** The API has no posting-age parameter — filter client-side on the date. */
function withinJobage(card: JobCard, days: number): boolean {
  if (!days || days >= 9999) return true
  if (!card.date) return true
  const cutoff = Date.now() - days * 86400_000
  return new Date(card.date + "T00:00:00Z").getTime() >= cutoff
}

function renderTable(cards: JobCard[]): string {
  if (cards.length === 0) return "No results."
  const rows = cards.map((c) => {
    const title = (c.title || "").slice(0, 46).padEnd(46)
    const company = (c.company || "—").slice(0, 30).padEnd(30)
    const loc = (c.location || "—").slice(0, 16).padEnd(16)
    const date = c.date || "—"
    return `${c.id.padEnd(8)} ${title} ${company} ${loc} ${date}`
  })
  const header =
    "ID".padEnd(8) +
    " " +
    "TITLE".padEnd(46) +
    " " +
    "COMPANY".padEnd(30) +
    " " +
    "LOCATION".padEnd(16) +
    " DATE"
  return [header, "-".repeat(header.length), ...rows].join("\n")
}

interface SearchResponse {
  totalCount?: number
  errorMessage?: string | null
  data?: { searchResult?: unknown[] } | null
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  try {
    const data = (await postJson(SEARCH_URL, buildBody(opts))) as SearchResponse | null
    if (data?.errorMessage) {
      writeError(`Portal error: ${data.errorMessage}`, "SEARCH_FAILED")
      return 1
    }
    const hits = Array.isArray(data?.data?.searchResult) ? data.data.searchResult : []
    let cards = hits
      .map(toJobCard)
      .filter((c): c is JobCard => c !== null)
      .filter((c) => withinJobage(c, opts.jobage))
    if (opts.limit !== undefined && opts.limit >= 0) cards = cards.slice(0, opts.limit)

    if (opts.format === "table") {
      process.stdout.write(renderTable(cards) + "\n")
    } else if (opts.format === "plain") {
      process.stdout.write(
        cards
          .map(
            (c) =>
              `${c.title}\n  ${c.company || "—"} · ${c.location || "—"} · ${c.date || "—"}\n  id: ${c.id}\n  ${c.url}`,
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
