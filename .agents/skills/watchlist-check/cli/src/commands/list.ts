import { loadWatchlist, loadState, todayIso, daysBetween, writeError } from "../helpers.js"

export interface ListOpts {
  format: "json" | "table" | "plain"
}

/** Offline: show every entry with its mode and state. No network. */
export async function runList(opts: ListOpts): Promise<number> {
  try {
    const entries = await loadWatchlist()
    const state = await loadState()
    const today = todayIso()

    const rows = entries.map((e) => {
      const s = state.entries[e.id] ?? {}
      let status = "baseline pending"
      if (e.mode === "deadline") {
        const remaining = e.deadline ? daysBetween(today, e.deadline) : null
        status =
          remaining === null ? "no deadline" : remaining < 0 ? `expired ${e.deadline}` : `due in ${remaining}d`
      } else if (e.mode === "manual") {
        status = s.lastReminded ? `last reminded ${s.lastReminded}` : "never reminded"
      } else if (s.lastChecked) {
        status = `checked ${s.lastChecked}${s.lastChanged ? `, changed ${s.lastChanged}` : ""}`
      }
      return { id: e.id, name: e.name, mode: e.mode, market: e.market ?? null, track: e.track ?? null, url: e.url, status }
    })

    if (opts.format === "json") {
      process.stdout.write(JSON.stringify({ meta: { count: rows.length }, entries: rows }, null, 2) + "\n")
    } else {
      const lines = rows.map(
        (r) =>
          `${r.id.padEnd(26)} ${r.mode.padEnd(8)} ${(r.market || "—").padEnd(9)} ${(r.track || "—").padEnd(2)} ${r.status}`,
      )
      const header = "ID".padEnd(26) + " " + "MODE".padEnd(8) + " " + "MARKET".padEnd(9) + " " + "T".padEnd(2) + " STATUS"
      process.stdout.write([header, "-".repeat(header.length + 10), ...lines].join("\n") + "\n")
    }
    return 0
  } catch (e) {
    writeError(e instanceof Error ? e.message : String(e), "LIST_FAILED")
    return 1
  }
}
