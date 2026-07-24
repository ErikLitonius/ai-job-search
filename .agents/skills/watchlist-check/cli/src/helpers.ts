// watchlist-check: fetch-and-diff poller over a curated YAML of career pages
// that never hit job boards (retained-search firms, trust pages, university
// chairs, consulting intakes). Three modes per entry:
//   diff     — fetch, normalize, hash, compare against stored state
//   deadline — calendar-driven (consulting/APD intakes): emit inside a lead
//              window regardless of page changes
//   manual   — bot-protected or JS-rendered hosts we deliberately do NOT
//              fetch: emit a periodic manual-check reminder instead
// State lives in job_scraper/watchlist_state.json (same directory as the
// scraper's seen_jobs.json). Zero runtime dependencies.

import { join } from "path"
import { createHash } from "node:crypto"

// src → cli → watchlist-check → skills → .agents → repo root
const REPO_ROOT = join(import.meta.dir, "..", "..", "..", "..", "..")

export const WATCHLIST_FILE =
  process.env.WATCHLIST_FILE ?? join(import.meta.dir, "..", "..", "watchlist.yaml")
export const STATE_FILE =
  process.env.WATCHLIST_STATE_FILE ?? join(REPO_ROOT, "job_scraper", "watchlist_state.json")

/** Default reminder cadence for manual entries (days). */
export const DEFAULT_RECHECK_DAYS = 14
/** Default deadline lead window (days). */
export const DEFAULT_LEAD_DAYS = 60
/** Politeness delay between diff fetches (ms). */
export const FETCH_DELAY_MS = 1000

export function writeError(error: string, code: string): void {
  process.stderr.write(JSON.stringify({ error, code }) + "\n")
}

export interface WatchEntry {
  id: string
  name: string
  url: string
  org?: string
  market?: string
  track?: string
  mode: "diff" | "deadline" | "manual"
  deadline?: string // YYYY-MM-DD (mode: deadline)
  deadline_label?: string
  lead_days?: number
  recheck_days?: number // mode: manual
  match?: string // optional regex source narrowing the hashed region
  notes?: string
}

export interface EntryState {
  hash?: string
  lastChecked?: string
  lastChanged?: string
  lastReminded?: string
}

export interface WatchState {
  entries: Record<string, EntryState>
}

export interface WatchResult {
  id: string
  title: string
  company: string | null
  location: string | null
  date: string | null
  url: string
  market: string | null
  track: string | null
  reason: "content-changed" | "deadline-upcoming" | "manual-check-due"
  deadline: string | null
  notes: string | null
}

/**
 * Parse the strict flat YAML subset this skill uses: a list of entries,
 * `- key: value` opening each entry, two-space-indented `key: value` lines
 * continuing it, `#` comments and blank lines ignored. Values are plain
 * scalars (optionally single/double-quoted). No nesting.
 */
export function parseWatchlist(yaml: string): WatchEntry[] {
  const entries: Array<Record<string, string>> = []
  let current: Record<string, string> | null = null

  for (const rawLine of yaml.split("\n")) {
    const line = rawLine.replace(/\t/g, "  ")
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith("#")) continue

    const opener = line.match(/^-\s+([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/)
    if (opener) {
      current = {}
      entries.push(current)
      current[opener[1]] = scalar(opener[2])
      continue
    }
    const field = line.match(/^\s+([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/)
    if (field && current) {
      current[field[1]] = scalar(field[2])
      continue
    }
    throw new Error(`watchlist.yaml: cannot parse line: "${trimmed}"`)
  }

  const parsed = entries.map(toEntry)
  const seen = new Set<string>()
  for (const entry of parsed) {
    // A duplicate id would read its twin's just-written hash as "previous"
    // and emit a spurious content-changed on every run, forever.
    if (seen.has(entry.id)) throw new Error(`watchlist.yaml: duplicate id "${entry.id}"`)
    seen.add(entry.id)
  }
  return parsed
}

/** Quoted values keep their content verbatim (incl. " # "); only unquoted
 * values get trailing-comment stripping. */
function scalar(raw: string): string {
  const trimmed = raw.trim()
  if (/^["']/.test(trimmed)) return unquote(trimmed)
  return stripComment(trimmed)
}

function stripComment(value: string): string {
  // strip trailing comments only when clearly separated (URLs contain '#!')
  const m = value.match(/^(.*?)\s+#\s.*$/)
  return (m ? m[1] : value).trim()
}

function unquote(value: string): string {
  const m = value.match(/^"(.*)"$|^'(.*)'$/)
  return m ? (m[1] ?? m[2] ?? "") : value
}

function toEntry(raw: Record<string, string>): WatchEntry {
  for (const required of ["id", "name", "url", "mode"]) {
    if (!raw[required]) {
      throw new Error(
        `watchlist.yaml: entry ${raw.id ? `"${raw.id}"` : JSON.stringify(raw)} is missing "${required}"`,
      )
    }
  }
  if (!["diff", "deadline", "manual"].includes(raw.mode)) {
    throw new Error(`watchlist.yaml: entry "${raw.id}" has unknown mode "${raw.mode}"`)
  }
  if (raw.mode === "deadline" && !/^\d{4}-\d{2}-\d{2}$/.test(raw.deadline ?? "")) {
    throw new Error(`watchlist.yaml: deadline entry "${raw.id}" needs deadline: YYYY-MM-DD`)
  }
  const days = (field: "lead_days" | "recheck_days"): number | undefined => {
    if (!raw[field]) return undefined
    const value = Number(raw[field])
    if (!Number.isFinite(value) || value < 0) {
      // NaN would make every comparison false: the entry silently never fires.
      throw new Error(`watchlist.yaml: entry "${raw.id}" has non-numeric ${field}: "${raw[field]}"`)
    }
    return value
  }
  return {
    id: raw.id,
    name: raw.name,
    url: raw.url,
    org: raw.org || undefined,
    market: raw.market || undefined,
    track: raw.track || undefined,
    mode: raw.mode as WatchEntry["mode"],
    deadline: raw.deadline || undefined,
    deadline_label: raw.deadline_label || undefined,
    lead_days: days("lead_days"),
    recheck_days: days("recheck_days"),
    match: raw.match || undefined,
    notes: raw.notes || undefined,
  }
}

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

/** Fetch a page body with backoff on 429/5xx; "" on 404; throws on 403 etc. */
export async function pageFetch(url: string): Promise<string> {
  const maxRetries = 3
  let delay = 500
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const response = await fetch(url, {
      headers: {
        "User-Agent": UA,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(15000),
    })
    if (response.status === 429 || response.status >= 500) {
      if (attempt === maxRetries) {
        throw new Error(`Request failed: ${response.status} ${response.statusText}`)
      }
      const jitter = Math.floor(Math.random() * 500)
      await new Promise((r) => setTimeout(r, delay + jitter))
      delay = Math.min(delay * 2, 4000)
      continue
    }
    if (response.status === 404) return ""
    if (!response.ok) {
      throw new Error(`Request failed: ${response.status} ${response.statusText}`)
    }
    return response.text()
  }
  throw new Error("Request failed after max retries")
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

/**
 * Normalize a page to a diff-stable text: drop script/style/comments (CSRF
 * tokens, timestamps, analytics), strip tags, collapse whitespace. If the
 * entry declares a `match` regex, hash only the joined matches — that's the
 * lever for pages with volatile chrome around a stable job list.
 */
export function normalizeContent(html: string, matchPattern?: string): string {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
  if (matchPattern) {
    try {
      const re = new RegExp(matchPattern, "gi")
      const matches = [...stripped.matchAll(re)].map((m) => m[0])
      if (matches.length > 0) {
        return matches.join("\n").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
      }
    } catch {
      /* invalid regex in YAML — fall through to whole-page hash */
    }
  }
  return stripped.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
}

export function contentHash(normalized: string): string {
  return createHash("sha256").update(normalized).digest("hex")
}

export function todayIso(now = new Date()): string {
  return now.toISOString().slice(0, 10)
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 86400_000)
}

/** Is `deadline` inside its lead window as of `today` (and not past)? */
export function deadlineDue(entry: WatchEntry, today: string): boolean {
  if (!entry.deadline) return false
  const lead = entry.lead_days ?? DEFAULT_LEAD_DAYS
  const remaining = daysBetween(today, entry.deadline)
  return remaining >= 0 && remaining <= lead
}

/** Is a manual reminder due (never reminded, or cadence elapsed)? */
export function manualDue(entry: WatchEntry, state: EntryState | undefined, today: string): boolean {
  const cadence = entry.recheck_days ?? DEFAULT_RECHECK_DAYS
  if (!state?.lastReminded) return true
  return daysBetween(state.lastReminded, today) >= cadence
}

export async function loadState(): Promise<WatchState> {
  try {
    const file = Bun.file(STATE_FILE)
    if (!(await file.exists())) return { entries: {} }
    const parsed = (await file.json()) as WatchState
    return parsed && typeof parsed.entries === "object" && parsed.entries !== null
      ? parsed
      : { entries: {} }
  } catch {
    return { entries: {} }
  }
}

export async function saveState(state: WatchState): Promise<void> {
  // temp + rename so a crash mid-write can't corrupt the state (a corrupt
  // file would silently re-baseline everything).
  const tmp = `${STATE_FILE}.tmp`
  await Bun.write(tmp, JSON.stringify(state, null, 2) + "\n", { createPath: true })
  const { renameSync } = await import("node:fs")
  renameSync(tmp, STATE_FILE)
}

export async function loadWatchlist(): Promise<WatchEntry[]> {
  const file = Bun.file(WATCHLIST_FILE)
  if (!(await file.exists())) {
    throw new Error(`watchlist.yaml not found at ${WATCHLIST_FILE}`)
  }
  return parseWatchlist(await file.text())
}
