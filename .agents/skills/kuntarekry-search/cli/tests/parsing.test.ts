import { describe, expect, test } from "bun:test";
import { parseSearchResults, parseAdPage, finnishDateToIso } from "../src/helpers";
import { normalizeId } from "../src/commands/detail";

const PAGE = `
<html><body>
<job-list variant="grid" ariaLabel="avointa työpaikkaa">
  <li><job-card profit-center="Lapin hyvinvointialue"
    title="Lastenneurologian ylil&auml;&auml;k&auml;ri, Lapin keskussairaala, Rovaniemi"
    publication-date="17.7.2026" publication-time="15:00"
    publication-end="31.7.2026" publication-end-time="15:00"
    ext-id="732401" url="/fi/tyopaikat/lastenneurologian-ylilaakari-lapin-keskussairaala-rovaniemi-732401/"
    job-id="1903001" job-key="732401"></job-card></li>
  <li><job-card title="broken card without ext-id or url"></job-card></li>
</job-list>
<job-list variant="col-2" ariaLabel="Mainostetut työpaikat">
  <li><job-card profit-center="Promo Oy" title="Promoted job that must be excluded"
    publication-date="1.7.2026" publication-end="1.9.2026"
    ext-id="PROMO-1" url="/fi/tyopaikat/promoted-1/"></job-card></li>
</job-list>
</body></html>`;

describe("parseSearchResults", () => {
  test("parses grid cards and excludes the promoted job-list", () => {
    const cards = parseSearchResults(PAGE);

    expect(cards.length).toBe(1);
    const c = cards[0];
    expect(c.id).toBe("732401");
    expect(c.title).toBe("Lastenneurologian ylilääkäri, Lapin keskussairaala, Rovaniemi");
    expect(c.company).toBe("Lapin hyvinvointialue");
    expect(c.date).toBe("2026-07-17");
    expect(c.deadline).toBe("2026-07-31");
    expect(c.url).toBe(
      "https://kuntarekry.fi/fi/tyopaikat/lastenneurologian-ylilaakari-lapin-keskussairaala-rovaniemi-732401/",
    );
  });

  test("returns empty on a page without the grid job-list", () => {
    expect(parseSearchResults("<html><body>ei tuloksia</body></html>")).toEqual([]);
  });
});

describe("finnishDateToIso", () => {
  test("converts d.m.yyyy", () => {
    expect(finnishDateToIso("24.7.2026")).toBe("2026-07-24");
    expect(finnishDateToIso("1.12.2026")).toBe("2026-12-01");
  });
  test("garbage returns null", () => {
    expect(finnishDateToIso("soon")).toBeNull();
    expect(finnishDateToIso(null)).toBeNull();
  });
});

describe("normalizeId", () => {
  test("full URL yields the slug", () => {
    expect(
      normalizeId("https://kuntarekry.fi/fi/tyopaikat/lastenneurologian-ylilaakari-732401/"),
    ).toEqual({ slug: "lastenneurologian-ylilaakari-732401" });
  });

  // Ext-ids emitted by live search come in every casing shape — all must
  // resolve via the lookup API, never be misread as slugs (reviewer finding).
  for (const extId of ["732401", "ESPOO-03-1210-26", "Pirha-01-4517-26", "siso-10205"]) {
    test(`bare id "${extId}" yields extId for the lookup API`, () => {
      expect(normalizeId(extId)).toEqual({ extId });
    });
  }

  test("a slug-shaped token is still an extId candidate first (slug is the runtime fallback)", () => {
    expect(normalizeId("luokanopettaja-eestinkallion-koulu-espoo-03-1210-26")).toEqual({
      extId: "luokanopettaja-eestinkallion-koulu-espoo-03-1210-26",
    });
  });

  test("garbage yields null", () => {
    expect(normalizeId("!!!not/valid!!!")).toBeNull();
  });
});

describe("parseAdPage", () => {
  const page = `
    <html><head>
    <script type="application/ld+json">
    {"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[]}
    </script>
    <script type="application/ld+json">
    {
      "@type": "JobPosting",
      "title": "Lastenneurologian ylilääkäri",
      "description": "<p>Haemme ylilääkäriä.</p><ul><li>Johtaminen</li></ul>",
      "datePosted": "2026-07-17T15:00:00+03:00",
      "validThrough": "2026-07-31T15:00:00+03:00",
      "employmentType": "Kokoaikatyö, Vakinainen",
      "hiringOrganization": "LKS Lastenneurologian yksikkö",
      "jobLocation": {"@type": "Place", "address": {"@type": "PostalAddress",
        "addressRegion": "Lappi", "addressLocality": "Rovaniemi"}}
    }
    </script></head><body></body></html>`;

  test("finds JobPosting among blocks and handles string hiringOrganization", () => {
    const job = parseAdPage(page, "732401", "https://kuntarekry.fi/fi/tyopaikat/x-732401/");

    expect(job).not.toBeNull();
    expect(job!.title).toBe("Lastenneurologian ylilääkäri");
    expect(job!.company).toBe("LKS Lastenneurologian yksikkö");
    expect(job!.location).toBe("Rovaniemi");
    expect(job!.region).toBe("Lappi");
    expect(job!.date).toBe("2026-07-17");
    expect(job!.deadline).toBe("2026-07-31");
    expect(job!.description).toContain("Haemme ylilääkäriä.");
    expect(job!.description).toContain("Johtaminen");
    expect(job!.description).not.toContain("<p>");
  });

  test("returns null when no JobPosting JSON-LD exists", () => {
    expect(parseAdPage("<html><body>poistettu</body></html>", "X", "u")).toBeNull();
  });
});
