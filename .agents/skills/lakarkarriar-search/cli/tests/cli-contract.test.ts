import { describe, expect, test } from "bun:test";
import { runCLI } from "./helpers";
import {
  parseCards,
  parseFeed,
  pubDateToIso,
  employerFromUrl,
  joinKey,
  slugOf,
  matchesQuery,
  jobageCutoff,
} from "../src/helpers";
import { normalizeId, parseDetailPage } from "../src/commands/detail";

// All CLI cases fail validation before any network request — the suite is
// network-free except live-smoke.test.ts.

describe("Läkarkarriär CLI error contract", () => {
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

  test("detail with an external ATS URL fails with EXTERNAL_LISTING before any request", async () => {
    const result = await runCLI(["detail", "https://lu.varbi.com/se/what:job/jobID:940928/"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    const error = JSON.parse(result.stderr);
    expect(error.code).toBe("EXTERNAL_LISTING");
    expect(error.error).toContain("lu.varbi.com");
  });

  test("detail with a numeric outbound id fails with EXTERNAL_LISTING before any request", async () => {
    const result = await runCLI(["detail", "1864"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toBe("");
    const error = JSON.parse(result.stderr);
    expect(error.code).toBe("EXTERNAL_LISTING");
    expect(error.error).toContain("1864");
  });

  test("detail with garbage fails with BAD_ID", async () => {
    const result = await runCLI(["detail", "not a slug!"]);

    expect(result.exitCode).toBe(1);
    expect(JSON.parse(result.stderr).code).toBe("BAD_ID");
  });

  test("an unknown command fails with JSON on stderr", async () => {
    const result = await runCLI(["frobnicate"]);

    expect(result.exitCode).toBe(1);
    expect(JSON.parse(result.stderr).code).toBe("BAD_CMD");
  });
});

describe("Läkarkarriär CLI flag validation", () => {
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
  test("accepts slugs and internal URLs, routes external URLs to EXTERNAL_LISTING", () => {
    expect(normalizeId("forma-framtidens-radiologi-2")).toEqual({
      slug: "forma-framtidens-radiologi-2",
    });
    expect(normalizeId("https://lakarkarriar.se/jobb/nagon-annons/")).toEqual({
      slug: "nagon-annons",
    });
    expect(normalizeId("https://lu.varbi.com/se/what:job/jobID:940928/")).toEqual({
      externalUrl: "https://lu.varbi.com/se/what:job/jobID:940928/",
    });
    expect(normalizeId("not a slug!")).toBeNull();
  });
});

describe("parsing (offline fixtures)", () => {
  const CARDS_HTML = `
<li class="ContentItemList-item">
  <a class="Teaser Teaser--listing Teaser--boosted" rel="sponsored noopener noreferrer"
     href="https://lu.varbi.com/se/what:job/jobID:940928/" data-event-data='{"listingId":1960}'>
    <h3 class="Teaser-heading">Professor i epidemiologi, Lund</h3>
    <span class="Teaser-contextItem">Epidemiologi</span>
    <span class="Teaser-contextItem">Sverige, Region Skåne</span>
    <time class="Teaser-timestamp Teaser-timestamp--expiration" datetime="2026-08-27T23:59:00+02:00">tor 27 aug 2026</time>
  </a>
</li>
<li class="ContentItemList-item">
  <a class="Teaser Teaser--listing" data-content-item-id="1936"
     href="https://lakarkarriar.se/jobb/radiolog-med-ai-fokus/">
    <h3 class="Teaser-heading">Radiolog med AI-fokus &amp; kvalitetsansvar</h3>
    <span class="Teaser-contextItem">Radiologi</span>
    <span class="Teaser-contextItem">Sverige, Region Stockholm</span>
    <time class="Teaser-timestamp Teaser-timestamp--expiration" datetime="2026-08-31T23:59:00+02:00">mån 31 aug 2026</time>
  </a>
</li>
<li class="ContentItemList-item"><a class="Teaser Teaser--listing" href="https://x.se/">no heading — malformed</a></li>`;

  const FEED_XML = `<?xml version="1.0"?><rss><channel><title>Läkarkarriar » Job ads Feed</title>
<item>
<title>Professor i epidemiologi, Lund</title>
<link>https://lu.varbi.com/se/what:job/jobID:940928/</link>
<guid isPermaLink="false">https://lakarkarriar.se/jobb/professor-epidemiologi-lund/</guid>
<pubDate>Wed, 22 Jul 2026 22:01:00 +0000</pubDate>
<content:encoded><![CDATA[<p>Lunds universitet söker professor i epidemiologi med anestesi-relevans.</p>]]></content:encoded>
</item>
<item>
<title>Radiolog med AI-fokus</title>
<link>https://lakarkarriar.se/jobb/radiolog-med-ai-fokus/</link>
<guid isPermaLink="false">https://lakarkarriar.se/jobb/radiolog-med-ai-fokus/</guid>
<pubDate>Mon, 20 Jul 2026 08:00:00 +0000</pubDate>
<content:encoded><![CDATA[<p>Vi söker radiolog.</p>]]></content:encoded>
</item>
</channel></rss>`;

  test("cards parse: outbound card carries apply URL, internal card gets slug id", () => {
    const cards = parseCards(CARDS_HTML);
    expect(cards.length).toBe(2);

    expect(cards[0].title).toBe("Professor i epidemiologi, Lund");
    expect(cards[0].id).toBe("1960");
    expect(cards[0].specialty).toBe("Epidemiologi");
    expect(cards[0].location).toBe("Sverige, Region Skåne");
    expect(cards[0].deadline).toBe("2026-08-27");
    expect(cards[0].company).toBe("Lunds universitet");
    expect(cards[0].applyUrl).toBe("https://lu.varbi.com/se/what:job/jobID:940928/");
    expect(cards[0].boosted).toBe(true);

    expect(cards[1].id).toBe("radiolog-med-ai-fokus");
    expect(cards[1].title).toBe("Radiolog med AI-fokus & kvalitetsansvar");
    expect(cards[1].applyUrl).toBeNull();
    expect(cards[1].boosted).toBe(false);
  });

  test("feed parses with CDATA bodies and both join keys", () => {
    const items = parseFeed(FEED_XML);
    expect(items.length).toBe(2);
    expect(items[0].date).toBe("2026-07-22");
    expect(items[0].slug).toBe("professor-epidemiologi-lund");
    expect(items[0].keys).toContain(joinKey("https://lu.varbi.com/se/what:job/jobID:940928/"));
    expect(items[0].body).toContain("professor i epidemiologi");
  });

  test("query matching spans card fields + feed body", () => {
    const cards = parseCards(CARDS_HTML);
    const items = parseFeed(FEED_XML);
    expect(matchesQuery(cards[0], items[0].body, "professor epidemiologi")).toBe(true);
    expect(matchesQuery(cards[0], items[0].body, "anestesi")).toBe(true); // body-only hit
    expect(matchesQuery(cards[0], items[0].body, "skåne professor")).toBe(true);
    expect(matchesQuery(cards[0], items[0].body, "psykiatri")).toBe(false);
  });

  test("detail page parses: deck+body description, MetaBox deadline/specialty, no label leak", () => {
    const DETAIL = `
<article data-content-item-id="1936">
<h1 class="ContentHead-heading">Radiolog med AI-fokus</h1>
<div class="ContentHead-deck">Framtidens teleradiologi.</div>
<dl class="MetaBox-details">
  <dt class="MetaBox-detailsTerm">Specialitet</dt><dd class="MetaBox-detailsDefinition">Radiologi</dd>
  <dt class="MetaBox-detailsTerm">Sista ansökningsdag</dt><dd class="MetaBox-detailsDefinition"><time datetime="2026-08-31T23:59:00+02:00">mån 31 aug 2026</time></dd>
</dl>
<div class="Body"><p>Vi söker en radiolog med intresse för AI &amp; kvalitet.</p>
<a href="https://careers.example-ats.com/apply?x=1&amp;y=2"><img src="logo.png"></a></div>
<dl class="MetaBox-details">
  <dt class="MetaBox-detailsTerm">Specialitet</dt><dd class="MetaBox-detailsDefinition">Radiologi</dd>
</dl>
</article>`;
    const job = parseDetailPage(DETAIL, "radiolog-med-ai-fokus", "https://lakarkarriar.se/jobb/radiolog-med-ai-fokus/");
    expect(job).not.toBeNull();
    expect(job!.title).toBe("Radiolog med AI-fokus");
    expect(job!.deadline).toBe("2026-08-31");
    expect(job!.specialty).toBe("Radiologi");
    expect(job!.description).toContain("Framtidens teleradiologi.");
    expect(job!.description).toContain("radiolog med intresse för AI & kvalitet");
    expect(job!.description).not.toContain("Sista ansökningsdag");
    expect(job!.applyUrl).toBe("https://careers.example-ats.com/apply?x=1&y=2");
    expect(parseDetailPage("<html>404 shell</html>", "x", "u")).toBeNull();
  });

  test("date/url/employer helpers", () => {
    expect(pubDateToIso("Wed, 22 Jul 2026 22:01:00 +0000")).toBe("2026-07-22");
    expect(employerFromUrl("https://lu.varbi.com/se/what:job/jobID:1/")).toBe("Lunds universitet");
    expect(employerFromUrl("https://unknown-ats.example.com/x")).toBeNull();
    expect(employerFromUrl("https://regionsormland.varbi.com/what:job/jobID:1/")).toBe(
      "regionsormland (varbi)",
    );
    expect(slugOf("https://lakarkarriar.se/jobb/nagon-annons/")).toBe("nagon-annons");
    expect(slugOf("https://lakarkarriar.se/jobb/feed/")).toBeNull();
    // External ATSes also use /jobb/ paths — must NOT be treated as internal.
    expect(slugOf("https://jobbsafari.se/jobb/overlakare-x-sksee")).toBeNull();
    expect(joinKey("HTTPS://X.se/a/?utm=1")).toBe("https://x.se/a");
    const cutoff = jobageCutoff(14, new Date("2026-07-24T18:30:00Z"));
    expect(cutoff).toBe(Date.parse("2026-07-10T00:00:00Z"));
  });
});
