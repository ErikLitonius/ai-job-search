import {
  FETCH_DELAY_MS,
  loadWatchlist,
  loadState,
  saveState,
  pageFetch,
  sleep,
  normalizeContent,
  contentHash,
  todayIso,
  deadlineDue,
  manualDue,
  writeError,
  type WatchEntry,
  type WatchResult,
} from "../helpers.js"

export interface CheckOpts {
  market?: string
  track?: string
  entry?: string
  format: "json" | "table" | "plain"
}

function toResult(
  entry: WatchEntry,
  reason: WatchResult["reason"],
  today: string,
  titlePrefix: string,
): WatchResult {
  return {
    id: `${entry.id}:${reason === "deadline-upcoming" ? `deadline:${entry.deadline}` : today}`,
    title: `${titlePrefix}: ${entry.name}`,
    company: entry.org ?? null,
    location: null,
    date: today,
    url: entry.url,
    market: entry.market ?? null,
    track: entry.track ?? null,
    reason,
    deadline: entry.deadline ?? null,
    notes: entry.notes ?? null,
  }
}

function renderTable(results: WatchResult[]): string {
  if (results.length === 0) return "No watchlist events. (First runs only record baselines.)"
  const rows = results.map((r) => {
    const reason = r.reason.padEnd(18)
    const title = r.title.slice(0, 56).padEnd(56)
    const mkt = (r.market || "—").padEnd(4)
    return `${reason} ${title} ${mkt} ${r.deadline || ""}`
  })
  const header = "REASON".padEnd(18) + " " + "EVENT".padEnd(56) + " " + "MKT".padEnd(4) + " DEADLINE"
  return [header, "-".repeat(header.length), ...rows].join("\n")
}

export async function runCheck(opts: CheckOpts): Promise<number> {
  try {
    let entries = await loadWatchlist()
    if (opts.entry) {
      entries = entries.filter((e) => e.id === opts.entry)
      if (entries.length === 0) {
        writeError(`No watchlist entry with id "${opts.entry}"`, "BAD_ARG")
        return 1
      }
    }
    if (opts.market) {
      const market = opts.market.toUpperCase()
      entries = entries.filter((e) => (e.market ?? "").toUpperCase() === market)
    }
    if (opts.track) {
      const track = opts.track.toUpperCase()
      entries = entries.filter((e) => (e.track ?? "").toUpperCase() === track)
    }
    if (opts.entry && entries.length === 0) {
      // The id exists (checked above) but the market/track filters excluded
      // it — silence here would read as "checked and quiet".
      writeError(
        `Entry "${opts.entry}" exists but does not match the --market/--track filters`,
        "BAD_ARG",
      )
      return 1
    }

    const state = await loadState()
    const today = todayIso()
    const results: WatchResult[] = []
    const errors: Array<{ id: string; error: string }> = []
    let attempted = 0

    for (const entry of entries) {
      const entryState = state.entries[entry.id] ?? {}

      if (entry.mode === "deadline") {
        if (deadlineDue(entry, today)) {
          results.push(
            toResult(
              entry,
              "deadline-upcoming",
              today,
              `DEADLINE ${entry.deadline}${entry.deadline_label ? ` (${entry.deadline_label})` : ""}`,
            ),
          )
        }
        continue
      }

      if (entry.mode === "manual") {
        if (manualDue(entry, entryState, today)) {
          results.push(toResult(entry, "manual-check-due", today, "MANUAL CHECK"))
          state.entries[entry.id] = { ...entryState, lastReminded: today }
        }
        continue
      }

      // mode: diff — the politeness delay applies after failed attempts too
      try {
        if (attempted > 0) await sleep(FETCH_DELAY_MS)
        attempted++
        const html = await pageFetch(entry.url)
        if (!html) throw new Error("empty response (404?)")
        const hash = contentHash(normalizeContent(html, entry.match))
        const previous = entryState.hash
        state.entries[entry.id] = {
          ...entryState,
          hash,
          lastChecked: today,
          lastChanged: previous && previous !== hash ? today : entryState.lastChanged,
        }
        if (previous && previous !== hash) {
          results.push(toResult(entry, "content-changed", today, "CHANGED"))
        }
        // First sighting records the baseline silently.
      } catch (e) {
        errors.push({ id: entry.id, error: e instanceof Error ? e.message : String(e) })
      }
    }

    await saveState(state)

    if (opts.format === "table") {
      process.stdout.write(renderTable(results) + "\n")
      if (errors.length > 0) {
        process.stdout.write(
          `\n${errors.length} entr${errors.length === 1 ? "y" : "ies"} failed to fetch (bot posture may have changed):\n` +
            errors.map((e) => `  ${e.id}: ${e.error}`).join("\n") +
            "\n",
        )
      }
    } else if (opts.format === "plain") {
      process.stdout.write(
        (results.length === 0
          ? "No watchlist events."
          : results
              .map(
                (r) =>
                  `${r.title}\n  ${r.company || "—"} · ${r.market || "—"} · ${r.reason}\n  ${r.url}${r.notes ? `\n  note: ${r.notes}` : ""}`,
              )
              .join("\n\n")) + "\n",
      )
    } else {
      process.stdout.write(
        JSON.stringify(
          { meta: { count: results.length, page: 1, checked: entries.length, errors }, results },
          null,
          2,
        ) + "\n",
      )
    }
    return 0
  } catch (e) {
    writeError(e instanceof Error ? e.message : String(e), "CHECK_FAILED")
    return 1
  }
}
