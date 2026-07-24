# Search Queries for Job Scraper

<!-- SETUP: Regenerated for the FI/SE/NO/UK/US anesthesiology-leadership retarget. Re-run `/setup --section search` to adjust. -->

Per-market location strings, portal skills, title sets, rotation, and the LinkedIn query budget live in **`markets.md`** (this directory) — that file drives the market loop. This file defines the query *categories* and the WebSearch `site:` fallback templates.

## Installed portal CLIs (primary for `/scrape`)

`/scrape` discovers every portal skill under `.agents/skills/*/SKILL.md` and runs its CLI first. Currently enabled: `linkedin-search` (all markets, location per `markets.md`), `freehire-search` (Track B, `--region eu --remote remote`), the market portals built 2026-07-24 (`platsbanken-search`, `varbi-search`, `lakarkarriar-search` SE; `kuntarekry-search`, `laakarilehti-search` FI; `legejobber-search`, `jobbnorge-search` NO; `jobsacuk-search`, `nhsjobs-search` UK; `biospace-search` Track B), and **`watchlist-check`** — not a search portal: run its `check` command once per `/scrape` run (optionally `-m <market>`) and treat its events (content-changed / deadline-upcoming / manual-check-due) like scraped jobs. The four Danish demo portals are installed but `enabled: false`. Market-specific skills are added with `/add-portal` per the plan in `docs/RETARGET_PLAN.md` §3.

The `site:` query templates below are the **WebSearch fallback** — for boards without a CLI yet, boards whose ToS forbids scraping (Finn.no, Indeed, Glassdoor), or when a CLI fails.

## Query Categories

Combine each query with the market's location strings from `markets.md`. Respect the query budget: 1-2 precise queries per market per run, `--jobage 14`.

### Priority 1: Track A — department-chief / clinical-director roles

The primary career direction: permanent senior clinical leadership in anesthesiology.

```
FI: "ylilääkäri" OR "osastonylilääkäri" (anestesiologia)
SE: "verksamhetschef" anestesi; "överläkare" "anestesi och intensivvård"
NO: "avdelingsoverlege"; "avdelingsleder" anestesi
UK: "clinical director" anaesthesia; "consultant anaesthetist" (down-weight locum)
US: "chief of anesthesiology"; "vice chair" anesthesiology
```

### Priority 2: Track A — clinical-academic leadership

Professorships and combined clinical-academic posts.

```
FI: "professori" anestesiologia
SE: "professor" anestesiologi (varbi-search CLI covers the tenants carrying professor-förenad-med-överläkare posts)
NO: "professor" anestesiologi (Jobbnorge: UiO/UiB/NTNU/UiT)
UK: "professor of anaesthesia" (jobsacuk-search CLI — the site's RSS feeds were removed)
US: "professor of anesthesiology" — professor-first posture: prefer faculty roles with AEP sponsorship potential over ABA-required chair posts
```

### Priority 3: Track B — industry roles (tech, pharma/CRO, finance/insurance)

Adjacent roles where physician expertise applies; scored against the Track B taxonomy, not the chief-role rubric. Rotates with Track A under the query budget.

```
EN (all markets + Remote-EU): "Chief Medical Officer"; "Medical Director"; "VP Medical Affairs"; "Medical Monitor"; "Pharmacovigilance Physician" OR "Drug Safety Physician"; "Clinical Development Physician"; "Medical Advisor"; "Clinical Informatics Director"; "Physician Executive"; "Medical Underwriting Director"; "Health AI Researcher"
FI: "lääketieteellinen johtaja"; "asiantuntijalääkäri"; "vakuutuslääkäri"
SE: "medicinsk chef" OR "medicinsk direktör"; "medicinsk rådgivare"; "försäkringsläkare"; "bolagsläkare"
NO: "medisinsk direktør" OR "medisinsk sjef"; "medisinsk rådgiver"; "forsikringslege"
```

Anesthesia-relevant AND-terms for device/monitoring companies: perioperative, critical care, patient monitoring, anesthesia devices, sedation, pain management, airway.

### Priority 4: Broader senior-physician net

Wider net when the top categories run dry in a market.

```
FI: "erikoislääkäri" anestesiologia johto
SE: "sektionschef" anestesi; "medicinskt ledningsansvarig"
NO: "seksjonsoverlege" anestesi
UK: "medical director" NHS trust
US: "medical director" anesthesiology OR "perioperative services"
```

## WebSearch `site:` fallback templates

Use for boards without a CLI (or ToS-blocked from scraping). Substitute the market's title terms:

```
site:kuntarekry.fi <title>                      (FI — CLI built 2026-07-24; fallback if it fails)
site:laakarilehti.fi <title>                    (FI — CLI built 2026-07-24; fallback if it fails)
site:arbetsformedlingen.se/platsbanken <title>  (SE — CLI built 2026-07-24; fallback if it fails)
site:lakarkarriar.se <title>                    (SE — CLI built 2026-07-24; the board is lakarkarriar.se, lakartidningen.se/lakarkarriar is a stub)
site:legejobber.no <title>                      (NO — CLI built 2026-07-24; fallback if it fails)
site:jobbnorge.no <title>                       (NO — CLI built 2026-07-24; fallback if it fails)
site:finn.no/job <title>                        (NO — WebSearch ONLY: restrictive ToS, never scrape)
site:jobs.nhs.uk <title>                        (UK — CLI built 2026-07-24; fallback if it fails)
site:healthjobsuk.com <title>                   (UK — WebSearch ONLY: Cloudflare bot challenge, 2026-07-24)
site:jobs.ac.uk <title>                         (UK — CLI built 2026-07-24; fallback if it fails)
site:hsjjobs.com "medical director"             (UK)
site:careerconnect.aamc.org <title>             (US — WebSearch ONLY: Cloudflare bot challenge, 2026-07-24)
site:wittkieffer.com/positions anesthesiology   (US — WebSearch ONLY: Cloudflare bot challenge, 2026-07-24)
site:careers.jamanetwork.com anesthesiology     (US)
site:jobs.biospace.com "medical director"       (Track B, US — CLI built 2026-07-24; fallback if it fails)
<!-- pharmiweb.jobs removed 2026-07-24: PharmiWeb closed down entirely (static farewell page on every path) — not a fallback candidate -->
site:indeed.com <title>                         (any — WebSearch ONLY: ToS prohibits scraping)
```

## Location Filter

Location logic is market-based (see `04-job-evaluation.md`): a job in an active market's target region passes; secondary regions pass with a note; remote-EU/global-remote passes for Track B roles; only jobs outside all active markets fail. Genuine logistics friction (split-site, on-call radius) is flagged, not excluded.

## Date Filter

Only include jobs posted within the last 14 days, or with an application deadline that has not yet passed. If a posting date cannot be determined, include it but flag as "date unknown". (Chief-level postings typically run 3-6-week application windows — a posting seen a few days late via market rotation is still actionable.)

## Adapting Queries

If the user specifies a focus area, select queries from the matching category and also generate 2-3 custom queries for that focus. A market code as focus (e.g. "/scrape FI") scopes the run to that market's queries.
