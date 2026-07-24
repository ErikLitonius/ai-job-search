import { describe, expect, test } from "bun:test";
import { join } from "path";

const CLI_PATH = join(import.meta.dir, "../src/cli.ts");

// Hermetic live smoke: a temp watchlist (1 diff entry against a stable host
// + 1 deadline entry inside its window) and a temp state file, so the run
// never touches the real job_scraper state and performs exactly 1 fetch.
// Run twice: first run records a baseline (no change event) but must emit
// the deadline event; second run on unchanged content emits no change.
describe("watchlist live smoke", () => {
  test("check emits the contract shape; deadline fires; baseline is silent", async () => {
    const dir = process.env.TMPDIR || "/tmp";
    const watchlist = join(dir, `watchlist-test-${process.pid}.yaml`);
    const state = join(dir, `watchlist-state-${process.pid}.json`);
    await Bun.write(
      watchlist,
      [
        "- id: smoke-diff",
        "  name: Stable diff target (IANA)",
        "  url: https://www.iana.org/help/example-domains",
        "  market: UK",
        "  track: A",
        "  mode: diff",
        "- id: smoke-deadline",
        "  name: Example intake",
        "  url: https://example.com/apply",
        "  org: Example Org",
        "  market: Remote-EU",
        "  track: B",
        "  mode: deadline",
        "  deadline: 2999-01-01",
        "  deadline_label: far-future cycle",
        "  lead_days: 999999",
        "",
      ].join("\n"),
    );

    const run = async () => {
      const proc = Bun.spawn(["bun", "run", CLI_PATH, "check", "--format", "json"], {
        stdout: "pipe",
        stderr: "pipe",
        env: { ...process.env, WATCHLIST_FILE: watchlist, WATCHLIST_STATE_FILE: state },
      });
      const [stdout, stderr, exitCode] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
        proc.exited,
      ]);
      return { stdout: stdout.trim(), stderr: stderr.trim(), exitCode };
    };

    const first = await run();
    expect(first.exitCode).toBe(0);
    const payload1 = JSON.parse(first.stdout) as {
      meta: { count: number; page: number; errors: unknown[] };
      results: Array<Record<string, unknown>>;
    };
    expect(payload1.meta.page).toBe(1);
    expect(payload1.meta.count).toBe(payload1.results.length);
    expect(payload1.meta.errors.length).toBe(0);
    // deadline event fires even on the baseline run
    const deadline = payload1.results.find((r) => r.reason === "deadline-upcoming");
    expect(deadline).toBeDefined();
    expect(deadline!.company).toBe("Example Org");
    expect(deadline!.deadline).toBe("2999-01-01");
    // baseline run must NOT emit a change event
    expect(payload1.results.some((r) => r.reason === "content-changed")).toBe(false);
    for (const r of payload1.results) {
      for (const key of ["id", "title", "company", "location", "date", "url"]) {
        expect(Object.keys(r)).toContain(key);
      }
    }

    const second = await run();
    expect(second.exitCode).toBe(0);
    const payload2 = JSON.parse(second.stdout) as typeof payload1;
    // the IANA help page is stable — still no change event on the second pass
    expect(payload2.results.some((r) => r.reason === "content-changed")).toBe(false);
  }, 30000);
});
