import { describe, expect, test } from "bun:test";
import { runCLI } from "./helpers";
import {
  parseWatchlist,
  normalizeContent,
  contentHash,
  deadlineDue,
  manualDue,
  daysBetween,
  type WatchEntry,
} from "../src/helpers";

// The CLI cases here fail validation before any network or file access —
// the suite is network-free except live-smoke.test.ts.

describe("watchlist CLI error contract", () => {
  test("an unknown --format fails with BAD_ARG", async () => {
    const result = await runCLI(["check", "--format", "csv"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr).code).toBe("BAD_ARG");
  });

  test("--track only accepts A or B", async () => {
    const result = await runCLI(["check", "--track", "C"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr).code).toBe("BAD_ARG");
  });

  test("a valueless --entry fails with BAD_ARG", async () => {
    const result = await runCLI(["check", "--entry", "--format", "json"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr).code).toBe("BAD_ARG");
  });

  test("an unknown command fails with JSON on stderr", async () => {
    const result = await runCLI(["frobnicate"]);

    expect(result.exitCode).toBe(1);
    expect(JSON.parse(result.stderr).code).toBe("BAD_CMD");
  });
});

describe("YAML subset parser", () => {
  const YAML = `
# comment
- id: alpha
  name: Alpha search firm
  url: https://example.com/jobs/?q=a#top
  org: Alpha & Co
  market: UK
  track: A
  mode: diff
  notes: "quoted: with colon"

- id: beta-deadline
  name: Beta intake
  url: https://example.com/apply
  mode: deadline
  deadline: 2027-07-15
  deadline_label: Full-time application
  lead_days: 90

- id: gamma-manual
  name: Gamma portal
  url: https://example.com/positions
  mode: manual
  recheck_days: 7
`;

  test("parses entries with URLs, quoted values, and per-mode fields", () => {
    const entries = parseWatchlist(YAML);
    expect(entries.length).toBe(3);
    expect(entries[0]).toMatchObject({
      id: "alpha",
      url: "https://example.com/jobs/?q=a#top",
      org: "Alpha & Co",
      mode: "diff",
      notes: "quoted: with colon",
    });
    expect(entries[1]).toMatchObject({
      mode: "deadline",
      deadline: "2027-07-15",
      lead_days: 90,
    });
    expect(entries[2]).toMatchObject({ mode: "manual", recheck_days: 7 });
  });

  test("quoted values keep ' # ' verbatim; unquoted trailing comments strip", () => {
    const entries = parseWatchlist(
      '- id: q\n  name: "before # after"\n  url: https://x\n  mode: diff\n  org: plain value # a comment\n',
    );
    expect(entries[0].name).toBe("before # after");
    expect(entries[0].org).toBe("plain value");
  });

  test("duplicate ids are rejected (they would cause perpetual spurious changes)", () => {
    const dup =
      "- id: x\n  name: A\n  url: https://a\n  mode: diff\n- id: x\n  name: B\n  url: https://b\n  mode: diff\n";
    expect(() => parseWatchlist(dup)).toThrow(/duplicate id/);
  });

  test("non-numeric lead_days/recheck_days are rejected instead of never firing", () => {
    expect(() =>
      parseWatchlist(
        "- id: x\n  name: X\n  url: https://x\n  mode: deadline\n  deadline: 2027-01-01\n  lead_days: soon\n",
      ),
    ).toThrow(/non-numeric lead_days/);
    expect(() =>
      parseWatchlist("- id: x\n  name: X\n  url: https://x\n  mode: manual\n  recheck_days: often\n"),
    ).toThrow(/non-numeric recheck_days/);
  });

  test("rejects missing required fields, bad modes, and dateless deadline entries", () => {
    expect(() => parseWatchlist("- id: x\n  name: X\n  mode: diff\n")).toThrow(/missing "url"/);
    expect(() =>
      parseWatchlist("- id: x\n  name: X\n  url: https://x\n  mode: wat\n"),
    ).toThrow(/unknown mode/);
    expect(() =>
      parseWatchlist("- id: x\n  name: X\n  url: https://x\n  mode: deadline\n"),
    ).toThrow(/needs deadline/);
    expect(() => parseWatchlist("just garbage\n")).toThrow(/cannot parse/);
  });

  test("the shipped watchlist.yaml parses and satisfies the schema", async () => {
    const file = Bun.file(new URL("../../watchlist.yaml", import.meta.url).pathname);
    const entries = parseWatchlist(await file.text());
    expect(entries.length).toBeGreaterThanOrEqual(10);
    expect(entries.length).toBeLessThanOrEqual(25);
    const ids = entries.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length); // unique ids
    // The two Cloudflare hosts must be manual (never fetched)
    expect(entries.find((e) => e.id === "wittkieffer-positions")?.mode).toBe("manual");
    expect(entries.find((e) => e.id === "aamc-careerconnect")?.mode).toBe("manual");
    // Consulting intakes must carry cycle deadlines (the design must)
    expect(entries.some((e) => e.mode === "deadline" && e.id.startsWith("mckinsey"))).toBe(true);
  });
});

describe("diff normalization", () => {
  test("scripts/styles/comments are volatile and excluded from the hash", () => {
    const a = `<html><script>token="abc123"</script><!-- ts: 1 --><body><p>Chair of Anesthesiology</p></body></html>`;
    const b = `<html><script>token="zzz999"</script><!-- ts: 2 --><body><p>Chair of Anesthesiology</p></body></html>`;
    expect(contentHash(normalizeContent(a))).toBe(contentHash(normalizeContent(b)));

    const c = a.replace("Chair of Anesthesiology", "Chair of Surgery");
    expect(contentHash(normalizeContent(a))).not.toBe(contentHash(normalizeContent(c)));
  });

  test("a match regex narrows the hashed region", () => {
    const page = (job: string, footer: string) =>
      `<body><a href="/position/1">${job}</a><footer>${footer}</footer></body>`;
    const pattern = `<a href="/position/[^"]*">[^<]*</a>`;
    // footer noise doesn't change the hash…
    expect(
      contentHash(normalizeContent(page("Chair", "© 2026"), pattern)),
    ).toBe(contentHash(normalizeContent(page("Chair", "© 2027"), pattern)));
    // …but a job change does
    expect(
      contentHash(normalizeContent(page("Chair", "x"), pattern)),
    ).not.toBe(contentHash(normalizeContent(page("Dean", "x"), pattern)));
  });
});

describe("deadline and manual scheduling", () => {
  const deadlineEntry: WatchEntry = {
    id: "d",
    name: "D",
    url: "https://x",
    mode: "deadline",
    deadline: "2027-07-15",
    lead_days: 90,
  };

  test("deadline emits only inside the lead window and never after the date", () => {
    expect(deadlineDue(deadlineEntry, "2027-01-01")).toBe(false); // too early
    expect(deadlineDue(deadlineEntry, "2027-04-17")).toBe(true); // inside window
    expect(deadlineDue(deadlineEntry, "2027-07-15")).toBe(true); // deadline day
    expect(deadlineDue(deadlineEntry, "2027-07-16")).toBe(false); // past
  });

  test("manual reminders follow the recheck cadence", () => {
    const entry: WatchEntry = {
      id: "m", name: "M", url: "https://x", mode: "manual", recheck_days: 14,
    };
    expect(manualDue(entry, undefined, "2026-07-24")).toBe(true); // never reminded
    expect(manualDue(entry, { lastReminded: "2026-07-20" }, "2026-07-24")).toBe(false);
    expect(manualDue(entry, { lastReminded: "2026-07-10" }, "2026-07-24")).toBe(true);
  });

  test("daysBetween is calendar-exact", () => {
    expect(daysBetween("2026-07-10", "2026-07-24")).toBe(14);
    expect(daysBetween("2026-07-24", "2026-07-10")).toBe(-14);
  });
});
