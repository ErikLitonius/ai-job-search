import {
  BASE_URL,
  FEED_URL,
  CRAWL_DELAY_MS,
  textFetch,
  sleep,
  parseCards,
  parseFeed,
  matchesQuery,
  jobageCutoff,
  joinKey,
  employerFromUrl,
  writeError,
  type JobCard,
} from "../helpers.js"

export const PAGE_SIZE = 20

export interface SearchOpts {
  query: string
  jobage: number
  page: number
  limit?: number
  format: "json" | "table" | "plain"
}

function renderTable(cards: JobCard[]): string {
  if (cards.length === 0) return "No results."
  const rows = cards.map((c) => {
    const title = (c.title || "").slice(0, 46).padEnd(46)
    const spec = (c.specialty || "—").slice(0, 20).padEnd(20)
    const loc = (c.location || "—").slice(0, 24).padEnd(24)
    const date = (c.date || "—").slice(0, 10)
    return `${title} ${spec} ${loc} ${date}`
  })
  const header =
    "TITLE".padEnd(46) + " " + "SPECIALTY".padEnd(20) + " " + "LOCATION".padEnd(24) + " DATE"
  return [header, "-".repeat(header.length), ...rows].join("\n")
}

export async function runSearch(opts: SearchOpts): Promise<number> {
  try {
    // Two requests per run: the front page (all ~49 cards, with specialty/
    // location/deadline) and the RSS feed (pubDate, apply URL, full body for
    // keyword matching), joined on the normalized card href ↔ item link.
    // The wait between them honors robots.txt's Crawl-delay: 10.
    const html = await textFetch(`${BASE_URL}/`)
    await sleep(CRAWL_DELAY_MS)
    const xml = await textFetch(FEED_URL)

    const cards = parseCards(html)
    const feed = parseFeed(xml)
    const byKey = new Map(feed.flatMap((item) => item.keys.map((k) => [k, item] as const)))

    const enriched = cards.map((card) => {
      const item = byKey.get(joinKey(card.url))
      if (item) {
        card.date = item.date
        // Internal cards get their apply URL from the feed <link> (external
        // ATS); outbound cards already carry it (their href IS the apply link).
        if (!card.applyUrl && !item.linkUrl.includes("lakarkarriar.se")) {
          card.applyUrl = item.linkUrl
        }
        if (!card.company) card.company = employerFromUrl(item.linkUrl)
      }
      return { card, body: item?.body ?? "" }
    })

    let matched = enriched.filter((e) => matchesQuery(e.card, e.body, opts.query))

    if (opts.jobage > 0 && opts.jobage < 9999) {
      const cutoff = jobageCutoff(opts.jobage)
      matched = matched.filter((e) => {
        if (!e.card.date) return true // keep undated rather than silently drop
        return new Date(e.card.date + "T00:00:00Z").getTime() >= cutoff
      })
    }

    let out = matched
      .map((e) => e.card)
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .slice((opts.page - 1) * PAGE_SIZE, opts.page * PAGE_SIZE)
    if (opts.limit !== undefined && opts.limit >= 0) out = out.slice(0, opts.limit)

    if (opts.format === "table") {
      process.stdout.write(renderTable(out) + "\n")
    } else if (opts.format === "plain") {
      process.stdout.write(
        out
          .map(
            (c) =>
              `${c.title}\n  ${c.specialty || "—"} · ${c.location || "—"} · ${c.date || "—"}${c.deadline ? ` · ansök senast ${c.deadline}` : ""}\n  id: ${c.id}\n  ${c.url}`,
          )
          .join("\n\n") + "\n",
      )
    } else {
      process.stdout.write(
        JSON.stringify(
          { meta: { count: out.length, page: opts.page }, results: out },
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
