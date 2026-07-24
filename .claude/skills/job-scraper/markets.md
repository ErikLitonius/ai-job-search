# Markets Configuration

<!-- SETUP: Run `/setup --section search` to update credential status, tracks, and rotation. -->

This file defines the active job-search markets. It is consumed by:

- **`/scrape`** — loops the *active* markets: runs each market's portal skills plus `linkedin-search` with that market's location strings and search titles, within the query budget and rotation rules below.
- **`/rank`** — passes the active-market list to scoring agents for the location PASS/FAIL/FLAG classification.
- **`/apply`** — resolves a posting's market from its location/portal, then reads that market's CV language, cover-letter closing, and credential gate.
- **`04-job-evaluation.md`** — the regulated-profession gate reads each market's `Credential status:` / `Language credential:` lines.

## Tracks

- **Track A (clinical):** permanent department-chief and senior clinical-academic leadership roles (ylilääkäri / verksamhetschef / avdelingsoverlege / clinical director / department chair; professor).
- **Track B (industry):** adjacent roles where physician expertise applies — health-tech/tech (CMO, medical director, clinical AI), pharma/CRO medical affairs, insurance/finance medical officer, consulting. Track B roles are scored against the Track B taxonomy (`docs/RETARGET_PLAN.md` §7.1), not the clinical chief-role rubric, and carry their own (usually laxer) license requirements.

## Query budget and rotation

- **Global LinkedIn budget: ~12-15 searches per `/scrape` run** — a hard cap that keeps five-market usage inside the linkedin-search skill's personal-use, low-volume posture. Portal-skill CLI calls are outside this cap but stay low-volume per portal.
- **Market rotation:** by default each run covers 2-3 markets round-robin, picking the least-recently-scraped active markets (`Last scraped:` below — update it after each run). `/scrape all` overrides and runs every active market.
- **Track rotation:** alternate Track A and Track B query sets the same way when the budget would otherwise be exceeded (Track B adds ~4-6 LinkedIn queries per run).
- **Freshness trade-off:** rotation can delay first sight of a posting by a few days. Chief-level postings typically run 3-6-week application windows, so this is acceptable — do not "fix" it by exceeding the budget.
- A market set to `rotation-only` is skipped by default runs and only included by `/scrape all` or when named explicitly (e.g. `/scrape UK`). `paused` markets are never scraped but keep their config.

---

## Market: Finland (FI)

- Status: active
- Tracks: A, B
- LinkedIn location strings: "Helsinki, Uusimaa, Finland", "Finland"
- Portal skills: kuntarekry-search (built 2026-07-24), varbi-search (built 2026-07-24, shared with SE — tenants oulunyliopisto/uef), laakarilehti-search (built 2026-07-24 — small premium board, empty results are normal)
- WebSearch fallback: `site:duunitori.fi` (kuntarekry.fi and laakarilehti.fi now have CLIs)
- Posting languages: Finnish, Swedish, English
- Application/CV language: Finnish (Swedish acceptable in bilingual districts)
- Cover-letter closing: "Ystävällisin terveisin,"
- Credential status: Valvira/LVV licence — granted (specialist registration held; verifiable in JulkiTerhikki)
- Language credential: Finnish — native/fluent (no YKI certificate needed)
- Search titles (Track A): ylilääkäri, osastonylilääkäri, johtajaylilääkäri, professori anestesiologia
- Search titles (Track B): lääketieteellinen johtaja, asiantuntijalääkäri, vakuutuslääkäri, Chief Medical Officer
- Last scraped: never
- Notes: public-sector chief posts require Finnish; JulkiTerhikki register check. Kuntarekry carries the live ylilääkäri/osastonylilääkäri ads; Lääkärilehti is where senior physician ads concentrate.

## Market: Sweden (SE)

- Status: active
- Tracks: A, B
- LinkedIn location strings: "Stockholm, Stockholm County, Sweden", "Sweden"
- Portal skills: platsbanken-search (built 2026-07-24), varbi-search (built 2026-07-24, shared with FI — tenants regionstockholm/vgregion/ki/uu/lu), lakarkarriar-search (built 2026-07-24 — board lives at lakarkarriar.se, not lakartidningen.se)
- WebSearch fallback: `site:arbetsformedlingen.se/platsbanken`, `site:lakarkarriar.se`
- Posting languages: Swedish, English
- Application/CV language: Swedish
- Cover-letter closing: "Med vänliga hälsningar,"
- Credential status: Socialstyrelsen legitimation + specialistbevis — not started (EU auto-recognition route available)
- Language credential: Swedish — native/fluent (no formal certificate recorded)
- Search titles (Track A): verksamhetschef anestesi, överläkare anestesi och intensivvård, professor anestesiologi
- Search titles (Track B): medicinsk chef, medicinsk direktör, medicinsk rådgivare, försäkringsläkare, bolagsläkare
- Last scraped: never
- Notes: Platsbanken (JobTech) has near-total national coverage via an explicitly open API; verksamhetschef has no statutory physician requirement — "läkare krävs" is ad-specific.

## Market: Norway (NO)

- Status: active
- Tracks: A, B
- LinkedIn location strings: "Oslo, Norway", "Norway"
- Portal skills: legejobber-search (built 2026-07-24), jobbnorge-search (built 2026-07-24 — universities/public sector only; hospitals recruit via Webcruiter → watchlist)
- WebSearch fallback: `site:legejobber.no`, `site:jobbnorge.no`, `site:finn.no/job` (Finn.no is WebSearch-only — restrictive ToS, never scrape)
- Posting languages: Norwegian, English
- Application/CV language: Norwegian (confirmed choice — Swedish would be accepted via Scandinavian mutual intelligibility, but applications are drafted in Norwegian bokmål)
- Cover-letter closing: "Med vennlig hilsen,"
- Credential status: Helsedirektoratet autorisasjon + spesialistgodkjenning — not started (EU/EEA conversion ~3 months when filed)
- Language credential: Norwegian — working level (B2+, supported by native Swedish)
- Search titles (Track A): avdelingsoverlege, avdelingsleder anestesi, overlege anestesiologi, professor anestesiologi
- Search titles (Track B): medisinsk direktør, medisinsk sjef, medisinsk rådgiver, forsikringslege
- Last scraped: never
- Notes: LinkedIn physician-leadership coverage is thin in NO — the native boards matter more here. NAV stilling-feed is the P2 coverage backbone (stateful feed pattern, deferred). Hospitals do NOT post on Jobbnorge — the Webcruiter trust pages (OUS/UNN/Helse Nord/Helse Vest) are watchlist-check manual entries (`check -m NO`).

## Market: United Kingdom (UK)

- Status: active
- Tracks: A, B
- LinkedIn location strings: "London, England, United Kingdom", "United Kingdom"
- Portal skills: jobsacuk-search (built 2026-07-24), nhsjobs-search (built 2026-07-24 — covers the NHS England gap left by healthjobsuk); healthjobsuk-search **dropped to WebSearch-fallback** (Cloudflare bot challenge on healthjobsuk.com, verified 2026-07-24)
- WebSearch fallback: `site:jobs.nhs.uk`, `site:healthjobsuk.com` (fallback-only — Cloudflare), `site:hsjjobs.com`
- Posting languages: English
- Application/CV language: English (UK spelling: anaesthesia, anaesthetist)
- Cover-letter closing: "Yours sincerely," (named addressee) / "Kind regards,"
- Credential status: GMC full registration + Specialist Register entry — not started
- Language credential: English — no IELTS 7.5 / OET B certificate yet (needed for GMC registration unless an exemption applies)
- Search titles (Track A): clinical director anaesthesia, consultant anaesthetist, professor of anaesthesia, medical director NHS
- Search titles (Track B): Chief Medical Officer, VP Medical Affairs, Medical Director, Medical Monitor, Pharmacovigilance Physician
- Last scraped: never
- Notes: down-weight locum/agency ads (heavy on LinkedIn UK). NHS substantive posts apply via Trac's structured form with a person-spec-mapped supporting-information statement, not a free CV upload. Post-Brexit: EEA specialist recognition is no longer automatic; Health & Care Worker visa route.

## Market: United States (US)

- Status: active
- Tracks: A, B
- LinkedIn location strings: "United States", "Boston, Massachusetts, United States", "New York, New York, United States"
- Portal skills: biospace-search (Track B, built 2026-07-24); aamc-search and wittkieffer-search **dropped to WebSearch-fallback** (Cloudflare bot challenges on careerconnect.aamc.org and wittkieffer.com, verified 2026-07-24 incl. a side-door probe: AAMC challenges even robots.txt, WittKieffer challenges its own sitemap/feeds). watchlist-check carries both as manual-reminder entries plus Korn Ferry/Rock Health/digital.health/AdvaMed (`check -m US`)
- WebSearch fallback: `site:careerconnect.aamc.org` (fallback-only — Cloudflare), `site:wittkieffer.com/positions` (fallback-only — Cloudflare), `site:careers.jamanetwork.com`, `site:higheredjobs.com`
- Posting languages: English
- Application/CV language: English (US spelling: anesthesiology; no photo, no DOB/marital status/nationality)
- Cover-letter closing: "Sincerely,"
- Credential status: ECFMG certified; USMLE not complete; no state licence; no ABA board certification
- Language credential: English
- Search titles (Track A): professor of anesthesiology, vice chair anesthesiology, chief of anesthesiology, chair of anesthesiology
- Search titles (Track B): Chief Medical Officer, Physician Executive, Medical Director, Clinical Informatics Director, Health AI Researcher
- Last scraped: never
- Notes: **professor-first posture** — without ABA certification nearly all chair posts are out of reach on paper; score up faculty roles with Alternate-Entry-Path sponsorship potential, score down "chair, ABA required" (see `04-job-evaluation.md`). Avoid national keyword sweeps on LinkedIn; use 2-3 target metros. Retained search firms run many chair searches — watchlist + proactive outreach matter more here than boards.

## Market: Remote-EU (pseudo-market, Track B only)

- Status: active
- Tracks: B
- LinkedIn location strings: "European Union" (with `--remote remote`), "Remote"
- Portal skills: freehire-search (`--region eu --remote remote`); biospace-search (built 2026-07-24 — US board but EU postings appear; `--facet doctorate-phd-md` pre-filters the physician tier). pharmiweb-search **dropped permanently** — PharmiWeb closed down entirely in June 2026 (whole domain serves a static farewell page; verified 2026-07-24), no fallback useful
- WebSearch fallback: `site:jobs.biospace.com`
- Posting languages: English
- Application/CV language: English
- Cover-letter closing: "Kind regards,"
- Credential status: n/a — Track B roles are gated by their own license requirement (§7.1 taxonomy), typically MD + past licensed practice, not a current local licence
- Language credential: n/a
- Search titles (Track B): Medical Director, Medical Monitor, Pharmacovigilance Physician, Drug Safety Physician, Clinical Development Physician, Medical Advisor
- Last scraped: never
- Notes: pharma/CRO and advisory roles are advertised EU-remote, outside any commute geography. Anesthesia-relevant AND-terms for device/monitoring companies: perioperative, critical care, patient monitoring, anesthesia devices, sedation, pain management, airway. Per the multi-market location logic, remote-EU/global-remote = PASS for Track B roles.
