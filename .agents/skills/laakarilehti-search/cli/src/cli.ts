#!/usr/bin/env bun
// Self-contained CLI for searching Lääkärilehti työpaikat
// (tyopaikat.laakarilehti.fi) — the Finnish Medical Association journal's
// physician job board — via its anonymous JSON API. Zero runtime deps.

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

const HELP = `laakarilehti-cli — search Lääkärilehti työpaikat (Finland, JSON API)

USAGE
  bun run src/cli.ts search --query "<text>" [flags]
  bun run src/cli.ts detail <id|url> [--format json|plain]

SEARCH FLAGS
  --query, -q <text>      REQUIRED. Every word must match (case-insensitive)
                          in title, subtitle, employer, specialty, or the full
                          ad text (filtering is client-side over the whole
                          board — it is small, one API request fetches it).
  --location, -l <text>   Client-side filter over city + hyvinvointialue.
  --jobage <days>         Published within N days. Default: all.
  --page <n>              1-indexed page (20 results/page). Default 1.
  --limit, -n <n>         Cap results emitted (client-side).
  --format <fmt>          json (default) | table | plain.

NOTE: this is a small premium board (often under 10 open ads) — an empty
result set is normal, not an error.

EXAMPLES
  bun run src/cli.ts search -q "ylilääkäri" --format table
  bun run src/cli.ts search -q "anestesiologia" --format table
  bun run src/cli.ts search -q "lääkäri" -l "Turku" --jobage 30 --format table
  bun run src/cli.ts detail 1544 --format plain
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
    if (flags.location === true) {
      process.stderr.write(
        JSON.stringify({ error: "--location requires a value", code: "BAD_ARG" }) + "\n",
      )
      return 1
    }

    const opts: SearchOpts = {
      query,
      location: typeof flags.location === "string" ? flags.location : undefined,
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
        JSON.stringify({ error: "Job ID or URL is required", code: "MISSING_REQUIRED" }) + "\n",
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
