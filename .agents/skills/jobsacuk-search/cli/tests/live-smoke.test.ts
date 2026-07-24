import { describe, expect, test } from "bun:test";
import { parseJSON, runCLI } from "./helpers";

interface SearchPayload {
  meta: { count: number; page: number };
  results: Array<{
    id: string | null;
    title: string | null;
    company: string | null;
    location: string | null;
    date: string | null;
    url: string | null;
  }>;
}

// One live search against jobs.ac.uk. Kept to a single request;
// "lecturer" is broad enough to always have hits.
describe("jobs.ac.uk live smoke", () => {
  test("search returns at least one complete result", async () => {
    const result = await runCLI(["search", "-q", "lecturer", "--limit", "3"]);

    expect(result.exitCode).toBe(0);
    const payload = parseJSON<SearchPayload>(result);
    expect(payload.meta.page).toBe(1);
    expect(payload.results.length).toBeGreaterThanOrEqual(1);
    expect(payload.meta.count).toBe(payload.results.length);

    for (const job of payload.results) {
      expect(job.id).toBeTruthy();
      expect(job.title).toBeTruthy();
      expect(job.url).toMatch(/^https:\/\/www\.jobs\.ac\.uk\/job\/[A-Z0-9]+\//);
    }
  });
});
