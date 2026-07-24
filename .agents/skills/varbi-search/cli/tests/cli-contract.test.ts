import { describe, expect, test } from "bun:test";
import { runCLI } from "./helpers";
import {
  parseFeed,
  pubDateToIso,
  employerFromChannelTitle,
  matchesQuery,
  normalizeDetailDate,
  decodeEntitiesDeep,
} from "../src/helpers";
import { normalizeId } from "../src/commands/detail";

// All CLI cases fail validation before any network request — the suite is
// network-free except live-smoke.test.ts.

describe("Varbi CLI error contract", () => {
  test("search without a query fails with JSON on stderr", async () => {
    const result = await runCLI(["search"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr)).toEqual({
      error: "--query is required",
      code: "MISSING_REQUIRED",
    });
  });

  test("search with an unknown tenant fails before making a request", async () => {
    const result = await runCLI(["search", "-q", "test", "--tenant", "not-a-tenant"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    const error = JSON.parse(result.stderr);
    expect(error.code).toBe("BAD_ARG");
    expect(error.error).toContain("not-a-tenant");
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

  test("--tenant without a value fails with BAD_ARG instead of silently searching all", async () => {
    const result = await runCLI(["search", "-q", "test", "--tenant"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr).code).toBe("BAD_ARG");
  });

  test("an unknown --format fails with BAD_ARG instead of silently using json", async () => {
    const result = await runCLI(["search", "-q", "test", "--format", "csv"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    expect(JSON.parse(result.stderr).code).toBe("BAD_ARG");
  });

  test("detail with a bare numeric ID fails with BAD_ID (tenant is required)", async () => {
    const result = await runCLI(["detail", "953001"]);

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

describe("Varbi CLI flag validation", () => {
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
  test("accepts tenant:jobID", () => {
    expect(normalizeId("ki:953001")).toEqual({ tenant: "ki", jobId: "953001" });
  });

  test("accepts a varbi job URL in any language variant", () => {
    expect(normalizeId("https://ki.varbi.com/en/what:job/jobID:953001/")).toEqual({
      tenant: "ki",
      jobId: "953001",
    });
    expect(normalizeId("https://regionstockholm.varbi.com/se/what:job/jobID:956332/")).toEqual({
      tenant: "regionstockholm",
      jobId: "956332",
    });
  });

  test("rejects bare numbers and garbage", () => {
    expect(normalizeId("953001")).toBeNull();
    expect(normalizeId("not an id")).toBeNull();
  });
});

describe("feed parsing (offline fixture)", () => {
  const FIXTURE = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>Nya lediga jobb hos Karolinska Institutet (KI)</title>
<link>https://ki.varbi.com</link>
<item>
<title>Professor i anestesiologi &amp; intensivvård</title>
<link>https://ki.varbi.com/en/what:job/jobID:953001/</link>
<description>Vill du bidra? Anestesiologi vid Karolinska.</description>
<pubDate>Mon, 20 Jul 2026 00:00:00 +0200</pubDate>
<guid>https://ki.varbi.com/en/what:job/jobID:953001/</guid>
</item>
<item>
<title>Forskningsassistent</title>
<link>https://ki.varbi.com/en/what:job/jobID:953002/</link>
<description>Psykiatrisk forskning.</description>
<pubDate>Tue, 21 Jul 2026 00:00:00 +0200</pubDate>
<guid>https://ki.varbi.com/en/what:job/jobID:953002/</guid>
</item>
<item>
<title>Broken item without link</title>
</item>
</channel></rss>`;

  test("parses items, decodes entities, derives employer from channel title", () => {
    const items = parseFeed(FIXTURE, "ki", "SE");
    expect(items.length).toBe(2);
    expect(items[0].card).toEqual({
      id: "ki:953001",
      title: "Professor i anestesiologi & intensivvård",
      company: "Karolinska Institutet (KI)",
      location: null,
      date: "2026-07-20",
      url: "https://ki.varbi.com/en/what:job/jobID:953001/",
      tenant: "ki",
      market: "SE",
    });
  });

  test("a malformed item is skipped without breaking the rest", () => {
    const items = parseFeed(FIXTURE, "ki", "SE");
    expect(items.map((i) => i.card.id)).toEqual(["ki:953001", "ki:953002"]);
  });

  test("query matching requires all tokens across title+description", () => {
    const items = parseFeed(FIXTURE, "ki", "SE");
    expect(matchesQuery(items[0], "professor anestesiologi")).toBe(true);
    expect(matchesQuery(items[0], "PROFESSOR karolinska")).toBe(true);
    expect(matchesQuery(items[0], "professor psykiatri")).toBe(false);
  });

  test("pubDate parses without a UTC day-shift (midnight +0200)", () => {
    expect(pubDateToIso("Mon, 20 Jul 2026 00:00:00 +0200")).toBe("2026-07-20");
  });

  test("double-escaped feed entities decode to fixpoint", () => {
    expect(decodeEntitiesDeep("&amp;quot;Rätt vård&amp;quot;")).toBe('"Rätt vård"');
    expect(decodeEntitiesDeep("A &amp; B")).toBe("A & B");
    expect(decodeEntitiesDeep("plain")).toBe("plain");
  });

  test("detail dates normalize across tenant locales", () => {
    expect(normalizeDetailDate("2026-08-09")).toBe("2026-08-09");
    expect(normalizeDetailDate("03.Aug.2026")).toBe("2026-08-03");
    expect(normalizeDetailDate("2.maj.2026")).toBe("2026-05-02");
    expect(normalizeDetailDate("14.okt.2026")).toBe("2026-10-14");
    expect(normalizeDetailDate(null)).toBeNull();
    expect(normalizeDetailDate("weird")).toBe("weird");
  });

  test("Finnish channel-title prefix is stripped too", () => {
    expect(employerFromChannelTitle("Avoimet työpaikat: Itä-Suomen yliopisto")).toBe(
      "Itä-Suomen yliopisto",
    );
  });
});
