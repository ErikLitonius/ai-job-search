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

// One live API request. IMPORTANT: this board is tiny (2 open ads at build
// time) and can legitimately be empty — the smoke test asserts the CONTRACT
// SHAPE on exit 0, and only checks field quality when results exist.
describe("Lääkärilehti live smoke", () => {
  test("search returns a valid contract shape (results may be empty — small board)", async () => {
    const result = await runCLI(["search", "-q", "a", "--limit", "5"]);

    expect(result.exitCode).toBe(0);
    const payload = parseJSON<SearchPayload>(result);
    expect(payload.meta.page).toBe(1);
    expect(Array.isArray(payload.results)).toBe(true);
    expect(payload.meta.count).toBe(payload.results.length);

    for (const job of payload.results) {
      expect(job.id).toMatch(/^\d+$/);
      expect(job.title).toBeTruthy();
      expect(job.url).toMatch(/^https:\/\/tyopaikat\.laakarilehti\.fi\/tyopaikat\/\d+$/);
      expect(Object.keys(job)).toEqual(
        expect.arrayContaining(["id", "title", "company", "location", "date", "url"]),
      );
    }
  });
});
