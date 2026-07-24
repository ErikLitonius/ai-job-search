import { describe, expect, test } from "bun:test";
import { parseAdPage, toJobCard, htmlToText } from "../src/helpers";

describe("toJobCard", () => {
  test("maps a search result and builds the canonical ad URL", () => {
    const card = toJobCard({
      id: "59645",
      title: "Fagansvarlig overlege",
      customerName: "Helse Stavanger HF ",
      county: "Rogaland",
      publishDateUnixEpoch: 1784886465070,
      applyByDateUnixEpoch: 1787522399000,
      typeJob: "Midlertidig",
      specialityNames: ["Anestesiologi"],
    });

    expect(card).not.toBeNull();
    expect(card!.id).toBe("59645");
    expect(card!.company).toBe("Helse Stavanger HF");
    expect(card!.url).toBe("https://www.legejobber.no/Annonse/?wid=59645");
    expect(card!.date).toBe("2026-07-24");
    expect(card!.deadline).toBe("2026-08-23");
    expect(card!.specialities).toEqual(["Anestesiologi"]);
  });

  test("returns null for a malformed hit instead of crashing", () => {
    expect(toJobCard({})).toBeNull();
    expect(toJobCard(null)).toBeNull();
    expect(toJobCard({ id: "1" })).toBeNull(); // no title
  });
});

describe("parseAdPage", () => {
  const page = `
    <html><head>
    <script type="application/ld+json">
    {
      "@context": "http://schema.org",
      "@type": "JobPosting",
      "datePosted": "2026-07-24",
      "title": "Overlege anestesiologi",
      "description": "<p>F&oslash;rste avsnitt.</p><h2>Arbeidsoppgaver</h2><ul><li>Vaktarbeid</li></ul>",
      "hiringOrganization": {"@type": "Organization", "name": "Helse Nord"},
      "jobLocation": {"@type": "Place", "address": {"@type": "PostalAddress", "addressLocality": "Tromsø"}},
      "validThrough": "2026-08-26",
      "employmentType": "FULL_TIME"
    }
    </script></head><body>
    <div class="specialities">Anestesiologi, Intensivmedisin</div>
    <a class="button tm__apply-job-trigger" href="https://www.webcruiter.no/apply?x=1&amp;y=2">Søk</a>
    </body></html>`;

  test("extracts the JSON-LD JobPosting fields", () => {
    const job = parseAdPage(page, "12345");

    expect(job).not.toBeNull();
    expect(job!.title).toBe("Overlege anestesiologi");
    expect(job!.company).toBe("Helse Nord");
    expect(job!.location).toBe("Tromsø");
    expect(job!.date).toBe("2026-07-24");
    expect(job!.deadline).toBe("2026-08-26");
    expect(job!.employmentType).toBe("FULL_TIME");
    expect(job!.specialities).toEqual(["Anestesiologi", "Intensivmedisin"]);
    expect(job!.applyUrl).toBe("https://www.webcruiter.no/apply?x=1&y=2");
    expect(job!.description).toContain("Første avsnitt.");
    expect(job!.description).toContain("Vaktarbeid");
    expect(job!.description).not.toContain("<p>");
  });

  test("returns null when there is no JobPosting JSON-LD", () => {
    expect(parseAdPage("<html><body>expired</body></html>", "1")).toBeNull();
  });
});

describe("htmlToText", () => {
  test("keeps paragraph breaks and decodes entities", () => {
    const text = htmlToText("<p>a&nbsp;&amp;&#160;b</p><ul><li>c</li></ul>");
    expect(text).toContain("a & b");
    expect(text.split("\n").map((l) => l.trim())).toContain("c");
  });
});
