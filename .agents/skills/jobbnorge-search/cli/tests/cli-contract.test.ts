import { describe, expect, test } from "bun:test";
import { runCLI } from "./helpers";
import {
  noDateToIso,
  deadlineOf,
  toJobCard,
  toJobDetail,
  matchesQuery,
  matchesLocation,
  jobageCutoff,
  resolveEmployers,
} from "../src/helpers";
import { normalizeId } from "../src/commands/detail";
import { buildUrl } from "../src/commands/search";

// All CLI cases fail validation before any network request — the suite is
// network-free except live-smoke.test.ts.

describe("Jobbnorge CLI error contract", () => {
  test("search without a query fails with JSON on stderr", async () => {
    const result = await runCLI(["search"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr)).toEqual({
      error: "--query is required",
      code: "MISSING_REQUIRED",
    });
  });

  test("search with an unknown employer alias fails before making a request", async () => {
    const result = await runCLI(["search", "-q", "test", "--employer", "hogwarts"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    const error = JSON.parse(result.stderr);
    expect(error.code).toBe("BAD_ARG");
    expect(error.error).toContain("hogwarts");
  });

  test("detail without an ID fails before making a request", async () => {
    const result = await runCLI(["detail"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr)).toEqual({
      error: "Job ID or URL is required",
      code: "MISSING_REQUIRED",
    });
  });

  test("detail with an unparseable ID fails before making a request", async () => {
    const result = await runCLI(["detail", "not-an-id"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr).code).toBe("BAD_ID");
  });

  test("a valueless numeric flag fails with BAD_ARG instead of becoming 1", async () => {
    const result = await runCLI(["search", "-q", "test", "--jobage", "--format", "json"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    const error = JSON.parse(result.stderr);
    expect(error.code).toBe("BAD_ARG");
    expect(error.error).toContain("jobage");
  });

  test("an unknown --format fails with BAD_ARG instead of silently using json", async () => {
    const result = await runCLI(["search", "-q", "test", "--format", "tabel"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr).code).toBe("BAD_ARG");
  });

  test("detail rejects --format table (only json|plain)", async () => {
    const result = await runCLI(["detail", "12345", "--format", "table"]);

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

describe("Jobbnorge CLI flag validation", () => {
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
  test("accepts a numeric ID and a stilling URL", () => {
    expect(normalizeId("305695")).toBe("305695");
    expect(
      normalizeId("https://www.jobbnorge.no/ledige-stillinger/stilling/305695/researcher"),
    ).toBe("305695");
  });

  test("rejects garbage", () => {
    expect(normalizeId("not an id")).toBeNull();
  });
});

describe("payload mapping (offline fixtures)", () => {
  const RAW = {
    id: 305695,
    title: "Overlege i anestesiologi",
    employer: "Universitetet i Oslo",
    employerID: 1741,
    department: "Det medisinske fakultet",
    locations: [
      { municipality: "Bergen", county: "Vestland", isPrimary: false },
      { municipality: "Oslo", county: "Oslo", isPrimary: true },
    ],
    publicationDate: "22.07.2026",
    deadline: "11.08.2026",
    link: "https://www.jobbnorge.no/ledige-stillinger/stilling/305695",
    summary: "Vi søker overlege …",
    jobScope: "Heltid",
    jobDuration: "Fast",
    positionCount: 1,
    jobType: { name: "Overlege" },
  };

  test("dates convert from DD.MM.YYYY; 'Løpende' deadlines survive verbatim", () => {
    expect(noDateToIso("22.07.2026")).toBe("2026-07-22");
    expect(noDateToIso("Løpende")).toBeNull();
    expect(deadlineOf("11.08.2026")).toBe("2026-08-11");
    expect(deadlineOf("Løpende")).toBe("Løpende");
    expect(deadlineOf(null)).toBeNull();
  });

  test("toJobCard picks the primary location and maps contract fields", () => {
    const card = toJobCard(RAW);
    expect(card).toEqual({
      id: "305695",
      title: "Overlege i anestesiologi",
      company: "Universitetet i Oslo",
      location: "Oslo",
      date: "2026-07-22",
      url: "https://www.jobbnorge.no/ledige-stillinger/stilling/305695",
      deadline: "2026-08-11",
      department: "Det medisinske fakultet",
      jobType: "Overlege",
    });
  });

  test("empty jobType object and missing fields don't crash", () => {
    const card = toJobCard({ id: 1, title: "X", jobType: {} });
    expect(card?.jobType).toBeNull();
    expect(card?.company).toBeNull();
    expect(card?.location).toBeNull();
    expect(card?.url).toBe("https://www.jobbnorge.no/ledige-stillinger/stilling/1");
  });

  test("toJobDetail joins jobScope+jobDuration and keeps the summary as description", () => {
    const detail = toJobDetail(RAW);
    expect(detail?.employmentType).toBe("Heltid, Fast");
    expect(detail?.description).toBe("Vi søker overlege …");
    expect(detail?.positionCount).toBe(1);
  });

  test("query matching spans title/summary/department/employer/jobType", () => {
    expect(matchesQuery(RAW, "overlege anestesiologi")).toBe(true);
    expect(matchesQuery(RAW, "OVERLEGE oslo")).toBe(true); // "oslo" via employer name
    expect(matchesQuery(RAW, "overlege bergen")).toBe(false); // locations not matched — by design
    expect(matchesQuery(RAW, "medisinske fakultet")).toBe(true);
    expect(matchesQuery(RAW, "sykepleier")).toBe(false);
  });

  test("location filter matches locations[] only, tolerating malformed records", () => {
    expect(matchesLocation(RAW, "oslo")).toBe(true);
    expect(matchesLocation(RAW, "bergen")).toBe(true); // secondary location still matches
    expect(matchesLocation(RAW, "tromsø")).toBe(false);
    expect(matchesLocation({ id: 1, title: "X" }, "oslo")).toBe(false);
    expect(matchesQuery(null as unknown as typeof RAW, "x")).toBe(false);
  });

  test("jobage cutoff anchors to midnight UTC so day-N ads survive all day", () => {
    const now = new Date("2026-07-24T18:30:00Z");
    const cutoff = jobageCutoff(14, now);
    expect(cutoff).toBe(Date.parse("2026-07-10T00:00:00Z"));
    expect(Date.parse("2026-07-10T00:00:00Z") >= cutoff).toBe(true);
  });

  test("resolveEmployers maps aliases and passes numeric IDs through", () => {
    expect(resolveEmployers("uio,uib,ntnu,uit")).toEqual([1741, 724, 688, 617]);
    expect(resolveEmployers("1984")).toEqual([1984]);
    expect(() => resolveEmployers("hogwarts")).toThrow(/Unknown employer/);
  });

  test("buildUrl maps jobage to the API's coarse period filter and repeats employer", () => {
    const base = { query: "x", page: 1, format: "json" as const };
    expect(buildUrl({ ...base, employers: [], jobage: 9999 })).toBe(
      "https://publicapi.jobbnorge.no/v3/Jobs?orderby=Published",
    );
    expect(buildUrl({ ...base, employers: [1741, 688], jobage: 7 })).toContain(
      "period=Week",
    );
    expect(buildUrl({ ...base, employers: [1741, 688], jobage: 7 })).toContain(
      "employer=1741&employer=688",
    );
    expect(buildUrl({ ...base, employers: [], jobage: 1 })).toContain("period=Day");
  });
});
