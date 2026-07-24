import { describe, expect, test } from "bun:test";
import { runCLI } from "./helpers";
import { parseSearchResults, ukDateToIso, parseAdPage } from "../src/helpers";
import { normalizeId } from "../src/commands/detail";
import { buildUrl } from "../src/commands/search";

// All CLI cases fail validation before any network request — the suite is
// network-free except live-smoke.test.ts.

describe("NHS Jobs CLI error contract", () => {
  test("search without a query fails with JSON on stderr", async () => {
    const result = await runCLI(["search"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr)).toEqual({
      error: "--query is required",
      code: "MISSING_REQUIRED",
    });
  });

  test("--distance without --location fails with BAD_ARG", async () => {
    const result = await runCLI(["search", "-q", "test", "--distance", "10"]);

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

  test("detail without an ID fails before making a request", async () => {
    const result = await runCLI(["detail"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr)).toEqual({
      error: "Job reference or URL is required",
      code: "MISSING_REQUIRED",
    });
  });

  test("detail with an unparseable ID fails before making a request", async () => {
    const result = await runCLI(["detail", "not an id!"]);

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

describe("NHS Jobs CLI flag validation", () => {
  const badNumeric = [
    ["--limit", "-1"],
    ["--limit", "0"],
    ["--limit", "1.5"],
    ["--page", "0"],
    ["--page", "not-a-number"],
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

describe("normalizeId", () => {
  test("accepts a job reference and a jobadvert URL", () => {
    expect(normalizeId("C9210-26-0313")).toBe("C9210-26-0313");
    expect(normalizeId("U0043-238")).toBe("U0043-238");
    expect(
      normalizeId("https://www.jobs.nhs.uk/candidate/jobadvert/C9210-26-0313?keyword=x"),
    ).toBe("C9210-26-0313");
  });

  test("rejects garbage", () => {
    expect(normalizeId("not an id!")).toBeNull();
    expect(normalizeId("nodigits")).toBeNull();
  });
});

describe("buildUrl", () => {
  const base = { query: "anaesthetics", jobage: 9999, page: 1, format: "json" as const };

  test("always sorts newest-first and pins English", () => {
    const url = buildUrl({ ...base });
    expect(url).toContain("keyword=anaesthetics");
    expect(url).toContain("sort=publicationDateDesc");
    expect(url).toContain("language=en");
    expect(url).not.toContain("page=");
  });

  test("location, distance, and page map to the site's params", () => {
    const url = buildUrl({ ...base, location: "London", distance: 20, page: 3 });
    expect(url).toContain("location=London");
    expect(url).toContain("distance=20");
    expect(url).toContain("page=3");
  });
});

describe("HTML parsing (offline fixtures)", () => {
  // Mirrors the live markup (2026-07-24): href BEFORE data-test on the title
  // anchor, salary unit inside <strong>, label text before each <strong>.
  const CARD = (id: string, title: string) => `
<li class="nhsuk-list-panel search-result" data-test="search-result">
  <h2><a href="/candidate/jobadvert/${id}?keyword=x&amp;sort=publicationDateDesc"
      id="first-result-title" data-test="search-result-job-title">${title}</a></h2>
  <div class="nhsuk-u-margin-bottom-4" data-test="search-result-location">
    <h3 class="nhsuk-u-font-weight-bold">
      Countess of Chester Hospital NHS Foundation Trust
      <div class="location-font-size">
        Chester CH2 1UL
      </div>
    </h3></div>
  <ul>
    <li data-test="search-result-salary" class="marginBt">
      Salary:
      <strong class="nhsuk-u-font-weight-bold">
        £67,325
        a year
      </strong>
    </li>
    <li data-test="search-result-jobType">Contract type: <strong>Fixed term</strong></li>
    <li data-test="search-result-workingPattern">Working pattern: <strong>Full-time</strong></li>
    <li data-test="search-result-publicationDate">Date posted: <strong>24 July 2026</strong></li>
    <li data-test="search-result-closingDate">Closing date: <strong>3 August 2026</strong></li>
  </ul>
</li>`;

  const PAGE = `<ul class="nhsuk-list search-results">${CARD("C9210-26-0313", "Anaesthetic Fellow")}${CARD(
    "U0043-238",
    "Theatre Practitioner &amp; ODP",
  )}<li data-test="search-result">malformed, no link</li></ul>`;

  test("parses cards with all contract + extra fields", () => {
    const cards = parseSearchResults(PAGE);
    expect(cards.length).toBe(2);
    expect(cards[0]).toEqual({
      id: "C9210-26-0313",
      title: "Anaesthetic Fellow",
      company: "Countess of Chester Hospital NHS Foundation Trust",
      location: "Chester CH2 1UL",
      date: "2026-07-24",
      url: "https://www.jobs.nhs.uk/candidate/jobadvert/C9210-26-0313",
      deadline: "2026-08-03",
      salary: "£67,325 a year",
      contractType: "Fixed term",
      workingPattern: "Full-time",
    });
  });

  test("entities decode and a malformed card is skipped", () => {
    const cards = parseSearchResults(PAGE);
    expect(cards[1].title).toBe("Theatre Practitioner & ODP");
  });

  test("UK dates parse in both card and detail-page paddings", () => {
    expect(ukDateToIso("9 August 2026")).toBe("2026-08-09");
    expect(ukDateToIso("The closing date is 03 August 2026")).toBe("2026-08-03");
    expect(ukDateToIso(null)).toBeNull();
    expect(ukDateToIso("no date here")).toBeNull();
  });

  test("range_salary is picked up when fixed_salary is absent", () => {
    const DETAIL = `
<h1 id="heading">Support Worker</h1>
<div id="range_salary">£28,392 to £31,157 a year</div>`;
    const job = parseAdPage(DETAIL, "C9413-26-0566");
    expect(job!.salary).toBe("£28,392 to £31,157 a year");
  });

  test("leaked Details/Date-posted labels are stripped from the description tail", () => {
    const DETAIL = `
<h1 id="heading">X</h1>
<div id="about_organisation"><p>We are a large trust.</p><h2>Details</h2></div><div id="date_posted">24 July 2026</div>`;
    const job = parseAdPage(DETAIL, "X1-1");
    expect(job!.description).toBe("We are a large trust.");
  });

  test("detail page parses by element id, first occurrence wins", () => {
    const DETAIL = `
<h1 id="heading">Anaesthetic Fellow</h1>
<div id="employer_name">Countess of Chester Hospital NHS Foundation Trust</div>
<p id="closing_date">The closing date is 03 August 2026</p>
<p id="date_posted">24 July 2026</p>
<div id="fixed_salary">£67,325 a year</div>
<div id="contract_type">Fixed term (12 months)</div>
<div id="trac-job-reference">210-2026-327-A</div>
<div id="job_overview"><p>An exciting fellowship in anaesthesia &amp; critical care.</p></div>
<div id="job_description"><p>Main duties include theatre lists.</p></div>
<h1 id="heading">Anaesthetic Fellow (duplicate mobile copy)</h1>
<a id="apply-ats-direct" href="/candidate/jobadvert/C9210-26-0313/ats-direct-apply">Apply</a>`;
    const job = parseAdPage(DETAIL, "C9210-26-0313");
    expect(job).not.toBeNull();
    expect(job!.title).toBe("Anaesthetic Fellow");
    expect(job!.company).toBe("Countess of Chester Hospital NHS Foundation Trust");
    expect(job!.deadline).toBe("2026-08-03");
    expect(job!.date).toBe("2026-07-24");
    expect(job!.salary).toBe("£67,325 a year");
    expect(job!.employerReference).toBe("210-2026-327-A");
    expect(job!.description).toContain("fellowship in anaesthesia & critical care");
    expect(job!.description).toContain("Main duties");
    expect(job!.applyUrl).toBe(
      "https://www.jobs.nhs.uk/candidate/jobadvert/C9210-26-0313/ats-direct-apply",
    );
  });
});
