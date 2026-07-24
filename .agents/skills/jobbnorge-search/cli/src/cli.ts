#!/usr/bin/env bun
// Self-contained CLI for searching jobs on Jobbnorge — Norwegian universities
// and public sector — via the free, no-auth Jobbnorge public API v3.
// Zero runtime dependencies.

import { runSearch, type SearchOpts } from "./commands/search.js"
import { runDetail, type DetailOpts } from "./commands/detail.js"
import { EMPLOYERS, resolveEmployers } from "./helpers.js"

interface Flags {
  _: string[]
  [k: string]: string | boolean | string[]
}

function parseFlags(argv: string[]): Flags {
  const flags: Flags = { _: [] }
  const alias: Record<string, string> = { q: "query", n: "limit", e: "employer", l: "location" }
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

const HELP = `jobbnorge-cli — search jobs on Jobbnorge (Norway, public API v3)

USAGE
  bun run src/cli.ts search --query "<text>" [flags]
  bun run src/cli.ts detail <id|url> [--format json|plain]

SEARCH FLAGS
  --query, -q <text>      REQUIRED. Every word must match (case-insensitive)
                          in title/summary/department/employer/job type.
                          Matching is client-side: the API's own term search
                          only covers titles. Summaries are truncated, so
                          prefer title words (professor, overlege, stipendiat).
  --location, -l <text>   Client-side location filter over the ad's
                          municipality/county/area (e.g. "Oslo", "Tromsø").
                          Separate from --query on purpose: employer names
                          like "Universitetet i Oslo" would shadow geography.
  --employer, -e <list>   Comma-separated employer filter: aliases
                          ${Object.keys(EMPLOYERS).join(", ")}
                          or numeric Jobbnorge employer IDs. Default: all.
  --jobage <days>         Published within N days. Default: all.
  --page <n>              1-indexed page (20 results/page). Default 1.
  --limit, -n <n>         Cap results emitted (client-side).
  --format <fmt>          json (default) | table | plain.

EXAMPLES
  bun run src/cli.ts search -q "professor" -e uio,uib,ntnu,uit --format table
  bun run src/cli.ts search -q "anestesiologi" --format table
  bun run src/cli.ts search -q "overlege" --jobage 14 --format table
  bun run src/cli.ts detail 305695 --format plain

NOTES
  Hospitals are NOT on Jobbnorge (health trusts use Webcruiter).
  The public API exposes only a ~130-char summary, not the full ad text —
  'detail' returns the structured fields and points to the ad URL.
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

    let employers: number[] = []
    if (typeof flags.employer === "string") {
      try {
        employers = resolveEmployers(flags.employer)
      } catch (e) {
        process.stderr.write(
          JSON.stringify({
            error: e instanceof Error ? e.message : String(e),
            code: "BAD_ARG",
          }) + "\n",
        )
        return 1
      }
      if (employers.length === 0) {
        process.stderr.write(
          JSON.stringify({ error: "--employer given but empty", code: "BAD_ARG" }) + "\n",
        )
        return 1
      }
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
      employers,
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
