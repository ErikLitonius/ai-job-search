import { describe, expect, test } from "bun:test";
import { parseSearchResults, parseAdPage, shortDateToIso } from "../src/helpers";

const CARD = `
<div class="j-search-result__result ie-border-left" data-advert-id="1081590">
  <div class="j-search-result__text">
    <a href="/job/DSF922/specialist-nurse-anaesthesia-and-theatre">
      Specialist Nurse Anaesthesia and Theatre
    </a>
    <div class="j-search-result__department">
      Department of Veterinary Medicine, West Cambridge Site
    </div>
    <div class="j-search-result__employer">
      <b>University of Cambridge</b>
    </div>
    <div>Location: Cambridge </div>
    <div class="j-search-result__info">
      <strong>Salary: </strong> &pound;31,236 to &pound;35,608
    </div>
    <div> <strong>Date Placed: </strong>13 Jul </div>
  </div>
  <div class="j-search-result__date-logos">
    <div class="j-search-result__date">
      <span class="j-search-result__date-span j-search-result__date">Closes</span>
      <span class="j-search-result__date-span j-search-result__date--blue ">05 Aug</span>
    </div>
  </div>
</div>`;

describe("parseSearchResults", () => {
  test("parses a result card with all fields", () => {
    const cards = parseSearchResults(CARD);

    expect(cards.length).toBe(1);
    const c = cards[0];
    expect(c.id).toBe("DSF922");
    expect(c.title).toBe("Specialist Nurse Anaesthesia and Theatre");
    expect(c.company).toBe("University of Cambridge");
    expect(c.department).toContain("Veterinary Medicine");
    expect(c.location).toBe("Cambridge");
    expect(c.salary).toBe("£31,236 to £35,608");
    expect(c.date).toMatch(/^\d{4}-07-13$/);
    expect(c.deadline).toMatch(/^\d{4}-08-05$/);
    expect(c.url).toBe("https://www.jobs.ac.uk/job/DSF922/specialist-nurse-anaesthesia-and-theatre");
  });

  test("a malformed card cannot break the rest", () => {
    const html =
      '<div class="j-search-result__result ie-border-left"><b>garbage, no link</b></div>' + CARD;
    const cards = parseSearchResults(html);
    expect(cards.length).toBe(1);
    expect(cards[0].id).toBe("DSF922");
  });

  test("no results yields an empty array", () => {
    expect(parseSearchResults("<html><body>No jobs found</body></html>")).toEqual([]);
  });
});

describe("shortDateToIso", () => {
  const now = new Date("2026-07-24T12:00:00Z");

  test("posting date earlier this year stays in this year", () => {
    expect(shortDateToIso("13 Jul", false, now)).toBe("2026-07-13");
  });

  test("posting date that would be far in the future rolls back a year", () => {
    expect(shortDateToIso("01 Dec", false, now)).toBe("2025-12-01");
  });

  test("closing date that would be far in the past rolls forward a year", () => {
    expect(shortDateToIso("05 Jan", true, now)).toBe("2027-01-05");
  });

  test("closing date later this year stays in this year", () => {
    expect(shortDateToIso("05 Aug", true, now)).toBe("2026-08-05");
  });

  test("garbage returns null", () => {
    expect(shortDateToIso("soon", true, now)).toBeNull();
    expect(shortDateToIso(null, true, now)).toBeNull();
  });
});

describe("parseAdPage", () => {
  const page = `
    <html><head>
    <script type="application/ld+json">
    {"@context": "https://schema.org", "@type": "WebSite", "name": "jobs.ac.uk"}
    </script>
    <script type="application/ld+json">
    {
      "@type": "JobPosting",
      "title": "Clinical Professor of Anaesthesia",
      "description": "<p>Lead the department&rsquo;s research programme.</p><ul><li>Teaching</li></ul>",
      "datePosted": "2026-07-13T00:00:00+00:00",
      "validThrough": "2026-08-05T00:00:00+00:00",
      "employmentType": "Full Time,Permanent",
      "hiringOrganization": {"@type": "Organization", "name": "University of Cambridge",
        "department": {"@type": "Organization", "name": "School of Clinical Medicine"}},
      "jobLocation": {"@type": "Place", "address": {"@type": "PostalAddress", "addressLocality": "Cambridge"}}
    }
    </script></head><body></body></html>`;

  test("finds the JobPosting block among several ld+json scripts", () => {
    const job = parseAdPage(page, "DSF922", "https://www.jobs.ac.uk/job/DSF922");

    expect(job).not.toBeNull();
    expect(job!.title).toBe("Clinical Professor of Anaesthesia");
    expect(job!.company).toBe("University of Cambridge");
    expect(job!.department).toBe("School of Clinical Medicine");
    expect(job!.location).toBe("Cambridge");
    expect(job!.date).toBe("2026-07-13");
    expect(job!.deadline).toBe("2026-08-05");
    expect(job!.description).toContain("department’s research programme");
    expect(job!.description).toContain("Teaching");
    expect(job!.description).not.toContain("<p>");
  });

  test("returns null when no JobPosting JSON-LD exists", () => {
    expect(parseAdPage("<html><body>gone</body></html>", "X", "u")).toBeNull();
  });
});
