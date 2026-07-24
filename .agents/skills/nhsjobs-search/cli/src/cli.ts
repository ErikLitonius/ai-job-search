#!/usr/bin/env bun
// Self-contained CLI for searching NHS Jobs England (www.jobs.nhs.uk)
// candidate search — server-rendered HTML, no auth, zero runtime deps.

import { runSearch, type SearchOpts } from "./commands/search.js"
import { runDetail, type DetailOpts } from "./commands/detail.js"

interface Flags {
  _: string[]
  [k: string]: string | boolean | string[]
}

function parseFlags(argv: string[]): Flags {
  const flags: Flags = { _: [] }
  const alias: Record<string, string> = { q: "query", n: "limit", l: "location" }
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

const HELP = `nhsjobs-cli — search NHS Jobs England (www.jobs.nhs.uk)

USAGE
  bun run src/cli.ts search --query "<text>" [flags]
  bun run src/cli.ts detail <ref|url> [--format json|plain]

SEARCH FLAGS
  --query, -q <text>      Keyword search. REQUIRED.
  --location, -l <text>   Town/postcode/region (optional).
  --distance <miles>      Radius around --location (only with --location).
  --jobage <days>         Posted within N days. The site has no such filter —
                          results are sorted newest-first and cut off
                          client-side, so it only filters the current page.
  --page <n>              1-indexed page (10 results/page). Default 1.
  --limit, -n <n>         Cap results emitted (client-side).
  --format <fmt>          json (default) | table | plain.

EXAMPLES
  bun run src/cli.ts search -q "consultant anaesthetist" --format table
  bun run src/cli.ts search -q "clinical director anaesthesia" --jobage 14
  bun run src/cli.ts search -q "anaesthetics" -l London --distance 20 --format table
  bun run src/cli.ts detail C9210-26-0313 --format plain

NOTES
  Substantive NHS posts apply via Trac's structured form (supporting
  information mapped to the person specification), not a CV upload.
`

async function main(): Promise<number> {
  const argv = process.argv.slice(2)
  const flags = parseFlags(argv)
  const cmd = (flags._ as string[])[0]

  if (!cmd || flags.help || flags.h) {
    process.stdout.write(HELP)
    return cmd ? 0 : 1
  }

  if (cmd === "search") {
    const query = typeof flags.query === "string" ? flags.query : undefined
    if (!query) {
      process.stderr.write(
        JSON.stringify({ error: "--query is required", code: "MISSING_REQUIRED" }) + "\n",
      )
      return 1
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

    const parsePositiveInt = (name: string, raw: string | boolean | string[]): number | null => {
      if (typeof raw !== "string") {
        process.stderr.write(
          JSON.stringify({ error: `--${name} requires a value`, code: "BAD_ARG" }) + "\n",
        )
        return null
      }
      const val = Number(raw)
      if (!Number.isInteger(val) || val < 1) {
        process.stderr.write(
          JSON.stringify({
            error: `--${name} must be a positive integer, got "${raw}"`,
            code: "BAD_ARG",
          }) + "\n",
        )
        return null
      }
      return val
    }

    let jobage = 9999
    if (flags.jobage !== undefined) {
      const v = parsePositiveInt("jobage", flags.jobage)
      if (v === null) return 1
      jobage = v
    }
    let page = 1
    if (flags.page !== undefined) {
      const v = parsePositiveInt("page", flags.page)
      if (v === null) return 1
      page = v
    }
    let limit: number | undefined
    if (flags.limit !== undefined) {
      const v = parsePositiveInt("limit", flags.limit)
      if (v === null) return 1
      limit = v
    }
    let distance: number | undefined
    if (flags.distance !== undefined) {
      const v = parsePositiveInt("distance", flags.distance)
      if (v === null) return 1
      if (typeof flags.location !== "string") {
        process.stderr.write(
          JSON.stringify({
            error: "--distance requires --location",
            code: "BAD_ARG",
          }) + "\n",
        )
        return 1
      }
      distance = v
    }

    const opts: SearchOpts = {
      query,
      location: typeof flags.location === "string" ? flags.location : undefined,
      distance,
      jobage,
      page,
      limit,
      format: fmt as SearchOpts["format"],
    }
    return runSearch(opts)
  }

  if (cmd === "detail") {
    const id = (flags._ as string[])[1]
    if (!id) {
      process.stderr.write(
        JSON.stringify({ error: "Job reference or URL is required", code: "MISSING_REQUIRED" }) + "\n",
      )
      return 1
    }
    const fmt = flags.format === undefined ? "json" : flags.format
    if (typeof fmt !== "string" || !["json", "plain"].includes(fmt)) {
      process.stderr.write(
        JSON.stringify({
          error: `--format must be json|plain, got "${fmt === true ? "(none)" : fmt}"`,
          code: "BAD_ARG",
        }) + "\n",
      )
      return 1
    }
    const opts: DetailOpts = {
      id,
      format: fmt as DetailOpts["format"],
    }
    return runDetail(opts)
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
