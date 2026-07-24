import { describe, expect, test } from "bun:test";
import { runCLI } from "./helpers";
import { parseSearchResults, parseDetailPage, dataLayerValue, unescapeJs } from "../src/helpers";
import { normalizeId } from "../src/commands/detail";
import { buildUrl } from "../src/commands/search";

// All CLI cases fail validation before any network request — the suite is
// network-free except live-smoke.test.ts.

describe("BioSpace CLI error contract", () => {
  test("search without a query fails with JSON on stderr", async () => {
    const result = await runCLI(["search"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr)).toEqual({
      error: "--query is required",
      code: "MISSING_REQUIRED",
    });
  });

  test("a valueless numeric flag fails with BAD_ARG instead of becoming 1", async () => {
    const result = await runCLI(["search", "-q", "test", "--page", "--format", "json"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr).code).toBe("BAD_ARG");
  });

  test("an unknown --format fails with BAD_ARG", async () => {
    const result = await runCLI(["search", "-q", "test", "--format", "csv"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr).code).toBe("BAD_ARG");
  });

  test("a malformed --facet fails with BAD_ARG", async () => {
    const result = await runCLI(["search", "-q", "test", "--facet", "not a slug!"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr).code).toBe("BAD_ARG");
  });

  test("detail without an ID fails before making a request", async () => {
    const result = await runCLI(["detail"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr).code).toBe("MISSING_REQUIRED");
  });

  test("detail with an unparseable ID fails before making a request", async () => {
    const result = await runCLI(["detail", "not-an-id"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr).code).toBe("BAD_ID");
  });

  test("an unknown command fails with JSON on stderr", async () => {
    const result = await runCLI(["frobnicate"]);

    expect(result.exitCode).toBe(1);
    expect(JSON.parse(result.stderr).code).toBe("BAD_CMD");
  });
});

describe("BioSpace CLI flag validation", () => {
  const badNumeric = [
    ["--limit", "-1"],
    ["--limit", "0"],
    ["--page", "0"],
    ["--jobage", "-7"],
  ];

  for (const [flag, value] of badNumeric) {
    test(`${flag}=${value} is rejected with BAD_ARG`, async () => {
      const result = await runCLI(["search", "--query", "test", `${flag}=${value}`]);

      expect(result.exitCode).toBe(1);
      expect(result.stdout).toBe("");
      const error = JSON.parse(result.stderr);
      expect(error.code).toBe("BAD_ARG");
      expect(error.error).toContain(flag.replace(/^--/, ""));
    });
  }
});

describe("normalizeId and buildUrl", () => {
  test("accepts numeric IDs and /job/ URLs", () => {
    expect(normalizeId("3058007")).toBe("3058007");
    expect(
      normalizeId("https://jobs.biospace.com/job/3058007/medical-director-medical-affairs/"),
    ).toBe("3058007");
    expect(normalizeId("not-an-id")).toBeNull();
  });

  test("buildUrl: keywords in query string, facet and page as path segments", () => {
    const base = { query: "medical director", page: 1, format: "json" as const };
    expect(buildUrl({ ...base })).toBe(
      "https://jobs.biospace.com/jobs/?keywords=medical%20director",
    );
    expect(buildUrl({ ...base, page: 3 })).toBe(
      "https://jobs.biospace.com/jobs/3/?keywords=medical%20director",
    );
    expect(buildUrl({ ...base, facet: "doctorate-phd-md", page: 2 })).toBe(
      "https://jobs.biospace.com/jobs/doctorate-phd-md/2/?keywords=medical%20director",
    );
  });
});

describe("parsing (offline fixtures)", () => {
  const CARD = (id: string, title: string) => `
<li class="lister__item cf js-clickable" id="item-${id}">
  <h3 class="lister__header">
    <a href="
        /job/${id}/medical-director-x/
    "><span>${title}</span></a>
  </h3>
  <ul class="lister__meta">
    <li class="lister__meta-item lister__meta-item--recruiter">Regeneron Pharmaceuticals, Inc.</li>
    <li class="lister__meta-item lister__meta-item--location">Munich, Bavaria</li>
  </ul>
  <p class="lister__description">Build our future together &amp; grow…</p>
</li>`;

  const PAGE = `<ul>${CARD("3058007", "Medical Director, Medical Affairs - Neurology")}${CARD(
    "3060529",
    "Senior Medical Director",
  )}<li class="lister__item" id="item-999">malformed, no header</li></ul>`;

  test("cards parse with whitespace-padded hrefs; malformed card skipped; date always null", () => {
    const cards = parseSearchResults(PAGE);
    expect(cards.length).toBe(2);
    expect(cards[0]).toEqual({
      id: "3058007",
      title: "Medical Director, Medical Affairs - Neurology",
      company: "Regeneron Pharmaceuticals, Inc.",
      location: "Munich, Bavaria",
      date: null,
      url: "https://jobs.biospace.com/job/3058007/medical-director-x/",
      salary: null,
      snippet: "Build our future together & grow…",
    });
  });

  // ApplicationURL mirrors the live page's JSON-escaped form (\\u002F for "/").
  const DETAIL = `
<script>
  dataLayer.push({"JobId": 3058007, "LocationDescription": "Munich, Bavaria",
    "SalaryDescription": "", "ApplicationURL": "https:\\u002F\\u002Fcareers.regeneron.com\\u002Fen\\u002Fjobs\\u002Fr48689\\u002F?source=BioSpace"});
</script>
<script type="application/ld+json">
{"@type":"JobPosting","title":"Medical Director, Medical Affairs - Neurology",
 "datePosted":"2026-06-30T03:54:03.967Z","validThrough":"2026-07-30T03:59:59.000Z",
 "hiringOrganization":{"@type":"Organization","name":"Regeneron Pharmaceuticals, Inc."},
 "jobLocation":[{"@type":"Place","address":{"@type":"PostalAddress","addressCountry":"DE"}}],
 "employmentType":"[\\"FULL_TIME\\"]",
 "description":"<p>Build our future together.</p><ul><li>Lead medical affairs</li></ul>"}
</script>`;

  test("detail joins JSON-LD with dataLayer (location, apply URL); double-encoded employmentType decoded", () => {
    const job = parseDetailPage(DETAIL, "3058007", "https://jobs.biospace.com/job/3058007/");
    expect(job).not.toBeNull();
    expect(job!.title).toBe("Medical Director, Medical Affairs - Neurology");
    expect(job!.company).toBe("Regeneron Pharmaceuticals, Inc.");
    expect(job!.location).toBe("Munich, Bavaria"); // dataLayer beats country code
    expect(job!.date).toBe("2026-06-30");
    expect(job!.deadline).toBe("2026-07-30");
    expect(job!.employmentType).toBe("FULL_TIME");
    expect(job!.salary).toBeNull(); // empty string → null
    expect(job!.description).toContain("Lead medical affairs");
    expect(job!.applyUrl).toBe("https://careers.regeneron.com/en/jobs/r48689/?source=BioSpace");
  });

  test("dataLayer escapes decode; embedded apostrophes survive double-quoted values", () => {
    expect(unescapeJs("https:\\u002F\\u002Fx.com\\u002Fa\\u002F")).toBe("https://x.com/a/");
    expect(unescapeJs("St. John\\u0027s")).toBe("St. John's");
    const html = `{"LocationDescription": "St. John's, NL"}`;
    expect(dataLayerValue(html, "LocationDescription")).toBe("St. John's, NL");
  });

  test("detail without JSON-LD returns null; dataLayer extraction is per-key", () => {
    expect(parseDetailPage("<html>challenge or shell</html>", "1", "u")).toBeNull();
    expect(dataLayerValue(DETAIL, "LocationDescription")).toBe("Munich, Bavaria");
    expect(dataLayerValue(DETAIL, "SalaryDescription")).toBeNull();
    expect(dataLayerValue(DETAIL, "NoSuchKey")).toBeNull();
  });
});
