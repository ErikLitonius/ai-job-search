import {
  BASE_URL,
  textFetch,
  clean,
  htmlToText,
  decodeEntities,
  employerFromUrl,
  slugOf,
  writeError,
  type JobDetail,
} from "../helpers.js"

export interface DetailOpts {
  id: string
  format: "json" | "plain"
}

/** Parse an internal /jobb/<slug>/ ad page. Exported for offline fixture tests. */
export function parseDetailPage(html: string, slug: string, url: string): JobDetail | null {
  const title = html.match(/class="[^"]*ContentHead-heading[^"]*"[^>]*>([\s\S]*?)<\/h1>/)
  if (!title) return null

  const deck = html.match(/class="[^"]*ContentHead-deck[^"]*"[^>]*>([\s\S]*?)<\/div>/)
  // Strip the (twice-rendered) MetaBox before extracting the body so its
  // label/value pairs don't leak into the description text.
  const withoutMeta = html.replace(/<dl[^>]*class="[^"]*MetaBox-details[\s\S]*?<\/dl>/g, "")
  const body = withoutMeta.match(
    /<div class="Body[^"]*"[^>]*>([\s\S]*?)(?:<aside|<div class="MetaBox|<footer|<\/article)/,
  )

  // MetaBox <dl>: dt label → dd value; rendered twice — first hit wins.
  const metaOf = (label: string): string | null => {
    const m = html.match(
      new RegExp(
        `<dt[^>]*class="[^"]*MetaBox-detailsTerm[^"]*"[^>]*>\\s*${label}\\s*</dt>\\s*<dd[^>]*>([\\s\\S]*?)</dd>`,
        "i",
      ),
    )
    return m ? m[1] : null
  }
  const deadlineRaw = metaOf("Sista ansökningsdag")
  const deadlineTime = deadlineRaw?.match(/datetime="([^"]+)"/)
  const specialty = metaOf("Specialitet")

  // Apply link: often just an <a> in the body pointing off-site.
  const applyMatch = html.match(
    /<div class="Body[\s\S]*?<a[^>]*href="(https?:\/\/(?!(?:www\.)?lakarkarriar\.se)[^"]+)"/,
  )
  const applyUrl = applyMatch ? decodeEntities(applyMatch[1]) : null

  const description = [deck ? clean(deck[1]) : null, body ? htmlToText(body[1]) : null]
    .filter(Boolean)
    .join("\n\n")

  return {
    id: slug,
    title: clean(title[1]),
    company: employerFromUrl(applyUrl),
    location: null, // region only lives on the front-page card, not the ad page
    date: null,
    deadline: deadlineTime ? deadlineTime[1].slice(0, 10) : deadlineRaw ? clean(deadlineRaw) : null,
    specialty: specialty ? clean(specialty) : null,
    description: description || null,
    applyUrl,
    url,
  }
}

/**
 * Accept a slug id from search results or a lakarkarriar.se/jobb/<slug>/ URL.
 * Only INTERNAL listings have detail pages — most cards on this board link
 * straight out to the employer's ATS; those get a clear error pointing at
 * the external URL instead of a scrape attempt.
 */
export function normalizeId(
  input: string,
): { slug: string } | { externalUrl: string } | { outboundNumeric: string } | null {
  if (/^https?:\/\//i.test(input)) {
    const slug = input.includes("lakarkarriar.se") ? slugOf(input) : null
    if (slug) return { slug }
    return { externalUrl: input }
  }
  // Pure-numeric ids are what search emits for OUTBOUND cards (listingId) —
  // there is no /jobb/<n>/ page to fetch for those.
  if (/^\d+$/.test(input)) return { outboundNumeric: input }
  if (/^[a-z0-9][a-z0-9-]*$/i.test(input)) return { slug: input }
  return null
}

export async function runDetail(opts: DetailOpts): Promise<number> {
  const parsed = normalizeId(opts.id)
  if (!parsed) {
    writeError(`Could not parse "${opts.id}" — use a slug id from search results or a lakarkarriar.se/jobb/ URL`, "BAD_ID")
    return 1
  }
  if ("externalUrl" in parsed) {
    writeError(
      `This listing lives on an external ATS (${parsed.externalUrl}) — it has no lakarkarriar.se detail page. Open the URL directly (varbi.com URLs work with varbi-search detail).`,
      "EXTERNAL_LISTING",
    )
    return 1
  }
  if ("outboundNumeric" in parsed) {
    writeError(
      `Numeric id ${parsed.outboundNumeric} belongs to an outbound listing with no lakarkarriar.se detail page — use the result's url/applyUrl directly (varbi.com URLs work with varbi-search detail).`,
      "EXTERNAL_LISTING",
    )
    return 1
  }

  const url = `${BASE_URL}/jobb/${parsed.slug}/`
  try {
    const html = await textFetch(url)
    const job = html ? parseDetailPage(html, parsed.slug, url) : null
    if (!job) {
      writeError("Job not found", "NOT_FOUND")
      return 1
    }

    if (opts.format === "plain") {
      // Conditional lines use null so the blank separators survive.
      const lines = [
        job.title,
        `${job.company || "—"} · ${job.specialty || "—"}`,
        "",
        job.deadline ? `Ansök senast: ${job.deadline}` : null,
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
