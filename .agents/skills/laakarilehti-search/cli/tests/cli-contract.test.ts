import { describe, expect, test } from "bun:test";
import { runCLI } from "./helpers";
import {
  toJobCard,
  toJobDetail,
  matchesQuery,
  matchesLocation,
  jobageCutoff,
  htmlToText,
  type RawPosition,
} from "../src/helpers";
import { normalizeId } from "../src/commands/detail";

// All CLI cases fail validation before any network request — the suite is
// network-free except live-smoke.test.ts.

describe("Lääkärilehti CLI error contract", () => {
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
    const result = await runCLI(["search", "-q", "test", "--jobage", "--format", "json"]);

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

describe("Lääkärilehti CLI flag validation", () => {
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

describe("normalizeId", () => {
  test("accepts numeric IDs and tyopaikat URLs", () => {
    expect(normalizeId("1544")).toBe("1544");
    expect(normalizeId("https://tyopaikat.laakarilehti.fi/tyopaikat/1544")).toBe("1544");
    expect(normalizeId("not-an-id")).toBeNull();
  });
});

describe("payload mapping (offline fixtures)", () => {
  const RAW: RawPosition = {
    id: 1544,
    title: "Ylilääkäri, Tyks Operatiivisten alojen tulosryhmä, Turku",
    subtitle: "Anestesiologian ja tehohoidon johtotehtävä",
    company: { name: "", parent: { name: "Varsinais-Suomen hyvinvointialue" } },
    locationCity1: "Turku",
    locationCity2: null,
    createdAt: "2026-07-06T12:56:29+03:00",
    startDate: "2026-07-20",
    endDate: "2026-08-18",
    specialities: [],
    wellbeingArea: "Varsinais-Suomen hyvinvointialue",
    employmentType: "Kokoaikainen",
    salary: "",
    remoteWork: false,
    status: "open",
    description: "<p>Haemme ylilääkäriä anestesiologian &amp; tehohoidon tulosryhmään.</p><ul><li>Johtaminen</li></ul>",
    externalReceiveUrl: "https://rekry.varha.fi/apply/1544",
    // Present in the real payload but deliberately never surfaced by the CLI —
    // cast in because RawPosition intentionally omits these fields.
    ...({
      contactPerson: "Matti Meikäläinen",
      contactPersonEmail: "matti@example.fi",
      contactPersonPhone: "+358 40 123 4567",
    } as Record<string, unknown>),
  };

  test("toJobCard maps contract fields; employer comes from company.parent", () => {
    const card = toJobCard(RAW);
    expect(card).toEqual({
      id: "1544",
      title: "Ylilääkäri, Tyks Operatiivisten alojen tulosryhmä, Turku",
      company: "Varsinais-Suomen hyvinvointialue",
      location: "Turku",
      date: "2026-07-06",
      url: "https://tyopaikat.laakarilehti.fi/tyopaikat/1544",
      deadline: "2026-08-18",
      employmentType: "Kokoaikainen",
      remote: false,
    });
  });

  test("toJobDetail converts HTML description to text and picks the apply URL", () => {
    const detail = toJobDetail(RAW);
    expect(detail?.description).toContain("ylilääkäriä anestesiologian & tehohoidon");
    expect(detail?.description).toContain("Johtaminen");
    expect(detail?.applyUrl).toBe("https://rekry.varha.fi/apply/1544");
    expect(detail?.salary).toBeNull();
    expect(detail?.specialties).toEqual([]);
    // contact-person fields must never surface (the fixture carries them)
    const serialized = JSON.stringify(detail);
    expect(serialized).not.toContain("contactPerson");
    expect(serialized).not.toContain("matti@example.fi");
    expect(serialized).not.toContain("+358 40 123 4567");
  });

  test("malformed records don't crash the mappers or matchers", () => {
    expect(toJobCard({} as RawPosition)).toBeNull();
    expect(toJobCard(null as unknown as RawPosition)).toBeNull();
    expect(matchesQuery(null as unknown as RawPosition, "x")).toBe(false);
    expect(matchesLocation(null as unknown as RawPosition, "x")).toBe(false);
  });

  test("query matches across title/subtitle/employer/description; location separately", () => {
    expect(matchesQuery(RAW, "ylilääkäri anestesiologian")).toBe(true);
    expect(matchesQuery(RAW, "tehohoidon johtaminen")).toBe(true);
    expect(matchesQuery(RAW, "psykiatria")).toBe(false);
    expect(matchesLocation(RAW, "turku")).toBe(true);
    expect(matchesLocation(RAW, "varsinais-suomen")).toBe(true);
    expect(matchesLocation(RAW, "helsinki")).toBe(false);
  });

  test("date helpers", () => {
    expect(htmlToText("<p>a&nbsp;&amp;&ouml;</p>")).toBe("a &ö");
    const cutoff = jobageCutoff(14, new Date("2026-07-24T18:30:00Z"));
    expect(cutoff).toBe(Date.parse("2026-07-10T00:00:00Z"));
  });
});
