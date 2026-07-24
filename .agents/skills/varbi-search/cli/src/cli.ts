#!/usr/bin/env bun
// Self-contained CLI for searching jobs across Varbi tenants — the
// multi-tenant recruitment ATS used by Swedish healthcare regions and
// Swedish/Finnish universities. Public per-tenant RSS feeds, zero runtime deps.

import { runSearch, type SearchOpts } from "./commands/search.js"
import { runDetail, type DetailOpts } from "./commands/detail.js"
import { TENANTS } from "./helpers.js"

interface Flags {
  _: string[]
  [k: string]: string | boolean | string[]
}

function parseFlags(argv: string[]): Flags {
  const flags: Flags = { _: [] }
  const alias: Record<string, string> = { q: "query", n: "limit", t: "tenant" }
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

const TENANT_LIST = TENANTS.map((t) => `${t.slug} (${t.market})`).join(", ")

const HELP = `varbi-cli — search jobs across Varbi ATS tenants (SE regions + SE/FI universities)

USAGE
  bun run src/cli.ts search --query "<text>" [flags]
  bun run src/cli.ts detail <tenant:jobID|url> [--format json|plain]

SEARCH FLAGS
  --query, -q <text>      REQUIRED. Every word must match (case-insensitive)
                          somewhere in the ad title or full ad text.
                          The feeds have no server-side search — filtering is
                          client-side over each tenant's full feed.
  --tenant, -t <slugs>    Comma-separated tenant list. Default: all configured.
                          Tenants: ${TENANT_LIST}
  --jobage <days>         Published within N days. Default: all.
  --page <n>              1-indexed page (20 results/page). Default 1.
  --limit, -n <n>         Cap results emitted (client-side).
  --format <fmt>          json (default) | table | plain.

EXAMPLES
  bun run src/cli.ts search -q "professor anestesiologi" --format table
  bun run src/cli.ts search -q "överläkare" -t regionstockholm,vgregion --jobage 14
  bun run src/cli.ts search -q "professori" -t oulunyliopisto,uef --format table
  bun run src/cli.ts detail ki:953001 --format plain
  bun run src/cli.ts detail https://ki.varbi.com/en/what:job/jobID:953001/

NOTES
  Search results have location: null — Varbi feeds don't carry location;
  it is filled in by 'detail' (from the ad page's quick-info table).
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

    let tenants = TENANTS.map((t) => t.slug)
    if (flags.tenant === true) {
      process.stderr.write(
        JSON.stringify({
          error: `--tenant requires a value. Known: ${TENANTS.map((t) => t.slug).join(", ")}`,
          code: "BAD_ARG",
        }) + "\n",
      )
      return 1
    }
    if (typeof flags.tenant === "string") {
      const requested = flags.tenant
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.length > 0)
      const unknown = requested.filter((slug) => !TENANTS.some((t) => t.slug === slug))
      if (unknown.length > 0 || requested.length === 0) {
        process.stderr.write(
          JSON.stringify({
            error: `Unknown tenant(s): ${unknown.join(", ") || "(none given)"}. Known: ${TENANTS.map((t) => t.slug).join(", ")}`,
            code: "BAD_ARG",
          }) + "\n",
        )
        return 1
      }
      tenants = requested
    }

    const opts: SearchOpts = {
      query,
      tenants,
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
