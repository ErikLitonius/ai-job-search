#!/usr/bin/env bun
// Self-contained CLI for the curated career-page watchlist: fetch-and-diff
// polling + deadline-cycle tracking + manual-check reminders for sources
// that never hit job boards. Zero runtime dependencies.

import { runCheck, type CheckOpts } from "./commands/check.js"
import { runList, type ListOpts } from "./commands/list.js"

interface Flags {
  _: string[]
  [k: string]: string | boolean | string[]
}

function parseFlags(argv: string[]): Flags {
  const flags: Flags = { _: [] }
  const alias: Record<string, string> = { m: "market", t: "track", e: "entry", f: "format" }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith("--") || a.startsWith("-")) {
      const eq = a.indexOf("=")
      if (eq !== -1) {
        const key = alias[a.slice(0, eq).replace(/^-+/, "")] ?? a.slice(0, eq).replace(/^-+/, "")
        flags[key] = a.slice(eq + 1)
        continue
      }
      const key = alias[a.replace(/^-+/, "")] ?? a.replace(/^-+/, "")
      const next = argv[i + 1]
      if (next === undefined || (next.startsWith("-") && !/^-\d/.test(next))) {
        flags[key] = true
      } else {
        flags[key] = next
        i++
      }
    } else {
      ;(flags._ as string[]).push(a)
    }
  }
  return flags
}

const HELP = `watchlist-cli — fetch-and-diff watchlist over career pages that never hit job boards

USAGE
  bun run src/cli.ts check [flags]     poll the watchlist, emit events
  bun run src/cli.ts list [--format json|table]   show entries + state (offline)

CHECK FLAGS
  --market, -m <code>     Only entries for one market (FI|SE|NO|UK|US|Remote-EU).
  --track, -t <A|B>       Only one track.
  --entry, -e <id>        Check a single entry by id.
  --format, -f <fmt>      json (default) | table | plain.

EVENTS (the results array)
  content-changed      a diff-mode page's normalized content hash changed
  deadline-upcoming    a deadline-mode cycle is inside its lead window
  manual-check-due     a manual-mode entry's reminder cadence elapsed
                       (bot-protected or JS-only hosts we deliberately never fetch)

STATE
  job_scraper/watchlist_state.json (hashes, last-checked/reminded stamps).
  First sighting of a diff entry records a baseline silently — a fresh
  clone's first run emits no change events.

EDITING THE WATCHLIST
  Entries live in ../../watchlist.yaml (flat YAML subset — see file header).
  Deadline entries carry cycle dates a diff-only poll would miss (consulting
  intakes); estimated dates are labeled ESTIMATED — verify when the lead
  window opens.

EXAMPLES
  bun run src/cli.ts check --format table
  bun run src/cli.ts check -m US -t A
  bun run src/cli.ts check -e gatenbysanderson --format json
  bun run src/cli.ts list
`

async function main(): Promise<number> {
  const argv = process.argv.slice(2)
  const flags = parseFlags(argv)
  const cmd = (flags._ as string[])[0]

  if (!cmd || flags.help || flags.h) {
    process.stdout.write(HELP)
    return cmd ? 0 : 1
  }

  const fmt = flags.format === undefined ? "json" : flags.format
  if (typeof fmt !== "string" || !["json", "table", "plain"].includes(fmt)) {
    process.stderr.write(
      JSON.stringify({
        error: `--format must be json|table|plain, got "${fmt === true ? "(none)" : fmt}"`,
        code: "BAD_ARG",
      }) + "\n",
    )
    return 1
  }

  if (cmd === "check") {
    for (const name of ["market", "track", "entry"] as const) {
      if (flags[name] === true) {
        process.stderr.write(
          JSON.stringify({ error: `--${name} requires a value`, code: "BAD_ARG" }) + "\n",
        )
        return 1
      }
    }
    if (typeof flags.track === "string" && !["a", "b"].includes(flags.track.toLowerCase())) {
      process.stderr.write(
        JSON.stringify({ error: `--track must be A or B, got "${flags.track}"`, code: "BAD_ARG" }) + "\n",
      )
      return 1
    }
    const opts: CheckOpts = {
      market: typeof flags.market === "string" ? flags.market : undefined,
      track: typeof flags.track === "string" ? flags.track : undefined,
      entry: typeof flags.entry === "string" ? flags.entry : undefined,
      format: fmt as CheckOpts["format"],
    }
    return runCheck(opts)
  }

  if (cmd === "list") {
    const opts: ListOpts = { format: fmt as ListOpts["format"] }
    return runList(opts)
  }

  process.stderr.write(JSON.stringify({ error: `Unknown command "${cmd}"`, code: "BAD_CMD" }) + "\n")
  return 1
}

main()
  .then((code) => process.exit(code))
  .catch((e) => {
    process.stderr.write(
      JSON.stringify({
        error: e instanceof Error ? e.message : String(e),
        code: "INTERNAL_ERROR",
      }) + "\n",
    )
    process.exit(1)
  })
