# Retargeting Plan: Denmark → Finland, Sweden, Norway, UK, US

**Candidate domain:** anesthesiology physician; permanent department-chief (ylilääkäri / verksamhetschef / avdelingsoverlege / clinical director / department chair) and senior clinical-academic leadership roles (professor, docent-track, hospital management).
**Secondary track (Track B):** adjacent industry roles where physician expertise applies — tech/health-tech (CMO, medical director, clinical AI), pharma/CRO medical affairs, and finance/insurance (medical officer, consulting, VC/PE advisory). See §7.
**Status:** Phases 0–2 implemented (2026-07-23, branch `claude/retarget-job-search-impl-71dn9g`): relocation logic inverted + regulated-profession gate + seniority rubric (§4.3); `markets.md` + `/scrape` market loop + query budget/rotation + Danish portals disabled + Track A/B `search-queries.md` (§4.1, §7.3); FI/SV/NO/EN language plumbing + `seen_jobs.json` `market` field + tracker `market`-column migration (§4.2, §4.5). **Phase 3 deferred to a local environment:** the remote sandbox's egress proxy policy-denies CONNECT to every P1 portal host (jobsearch.api.jobtechdev.se, legejobber.no, jobs.ac.uk, healthjobsuk.com, kuntarekry.fi, careerconnect.aamc.org, wittkieffer.com — verified 2026-07-23), so no portal CLI can be smoke-tested or built from it. Build-locally list = the full Phase 3 P1 set, starting with `platsbanken-search`. Also local-only: per-language compile smoke tests (no TeX in the sandbox) and the long-form academic CV template registration via `/add-template`. Decisions taken: US = professor-first; one shared long-form academic template. **Update 2026-07-24 (branch `claude/retarget-job-search-markets-bcxqca-yzfo09`):** Phase 2 is now **complete**. TeX Live installed in a fresh remote session — per-language compile smoke tests **passed** (FI/SV/NO × CV/lualatex + cover/xelatex, babel loaded, diacritics `å ä ö æ ø é` extract cleanly via pdftotext with no `�`/`(cid:*)`, incl. the cover letter's Raleway bullet font); test artifacts deleted. Long-form `academic-medical` CV template registered via the `/add-template` machinery (`templates/cv/academic-medical/`, compile test passed; per-application selection table in `05-cv-templates.md`, deliberately no global ACTIVE-TEMPLATE block); UK Trac supporting-information drafting rules + US search-committee 2-page letter exception added to `06-cover-letter-templates.md` (§4.4). Per-market credential/language status user-confirmed and filled in `markets.md` (FI licence granted; SE/NO/UK not started; US ECFMG only). **Connectivity gate re-run 2026-07-24: all 7 Phase 3 P1 hosts still policy-denied** (proxy answers 403 to CONNECT for jobsearch.api.jobtechdev.se, legejobber.no, jobs.ac.uk, healthjobsuk.com, kuntarekry.fi, careerconnect.aamc.org, wittkieffer.com; WebFetch equally blocked) — Phase 3 portal CLIs remain **build-locally**, starting with `platsbanken-search`. **Update 2026-07-24 (local machine, same branch): Phase 3 executed.** Local connectivity gate: 4/7 hosts reachable; healthjobsuk.com, careerconnect.aamc.org, and wittkieffer.com answer `403 cf-mitigated: challenge` (real Cloudflare bot protection, not a proxy artifact) → all three **dropped to WebSearch-fallback per plan rule §6.1**, recorded in `markets.md` + `search-queries.md`. **Built, reviewer-verified (11/11 each), and pushed: `platsbanken-search`** (SE — JobTech API as planned, keyless), **`legejobber-search`** (NO — via the site's `POST /api/webadsearch` JSON endpoint + JSON-LD ad pages; robots.txt allows), **`jobsacuk-search`** (UK — the plan's RSS feed is dead, all /feeds paths 404; built as HTML scrape of the server-rendered /search/ page + JSON-LD), **`kuntarekry-search`** (FI — no LAURA client-id needed: current frontend renders results server-side, free-text param is `desc`, ext-id→slug lookup via `/fi/api/fetch-job-language-version/`). Every ad-detail parser rides schema.org JSON-LD JobPosting blocks (legejobber/jobs.ac.uk/kuntarekry). Remaining for Phases 4–5 unchanged, plus: healthjobsuk/aamc/wittkieffer stay fallback-only unless their bot posture changes; `nhsjobs-search` (P2) inherits the UK gap left by healthjobsuk. **Update 2026-07-24 (local machine, same branch): Phase 4 executed.** Pipeline per skill: parallel read-only recon subagents → build → fresh-context reviewer → fix findings → gates → commit. **Built, reviewer-verified, and pushed:** `varbi-search` (SE+FI shared, 7 tenant RSS feeds — uef confirmed as UEF's tenant; no server-side search, client-side filtering; detail joins the ad page's quick-info table with the feed item), `jobbnorge-search` (NO — public API v3, no auth; employer IDs verified live: UiO 1741, UiB 724, NTNU 688, UiT 617; **hospitals are absent from Jobbnorge** — health trusts use Webcruiter → watchlist; the API exposes no full ad text and the only full-text route, the PDF path, is robots-disallowed, so `detail` is summary-only by documented design), `nhsjobs-search` (UK — jobs.nhs.uk is NOT bot-protected: server-rendered behind CloudFront, stable data-test anchors; no posted-within param, so newest-first sort + client-side cutoff), `lakarkarriar-search` (SE — the board lives at **lakarkarriar.se**, the lakartidningen.se path is a stub; whole board on one page + RSS, joined; robots `Crawl-delay: 10` honored → ~11 s per search; robots' AI-training-crawler block disclosed in SKILL.md), `laakarilehti-search` (FI — anonymous Django-REST JSON API behind the Vue SPA; **tiny premium board (2 ads at build) — empty results are documented-normal** and a first-hop API failure exits FETCH_FAILED instead of masquerading as zero hits), `biospace-search` (Track B — Madgex, passive CloudFront; JSON-LD + dataLayer join on detail incl. unescaping the JSON-escaped ApplicationURL; no dates in search HTML and no date filter → `--jobage` documented no-op), and the **new-pattern `watchlist-check` skill**: curated `watchlist.yaml` (22 entries) with three modes — diff (normalize+SHA-256 vs `job_scraper/watchlist_state.json`, gitignored), **deadline** (consulting-intake cycle dates in the YAML, emitted inside a lead window — McKinsey APD/Insight dates are labeled ESTIMATED pending verification), and **manual** (never-fetched reminders for bot-protected/JS-only hosts). Pre-park probe re-confirmed AAMC + WittKieffer as watchlist-only: AAMC's Cloudflare challenge is zone-wide **including robots.txt**; WittKieffer serves robots.txt but challenges its own declared sitemap, WP-JSON, and feeds, and its Salesforce candidate portal is auth-gated. **Dropped permanently: `pharmiweb-search`** — PharmiWeb (jobs + com) closed down entirely June 2026; every path serves a static farewell page (200 catch-all), removed from fallbacks rather than parked. Additional bot-posture facts recorded in the watchlist YAML from live runs: AdvaMed 403s, BMJ Careers confirmed hostile (mismatched TLS cert on www.bmjcareers.com, 403 on bmj.com/careers), McKinsey pages time out for plain fetches, tuni.rekrytointi.com serves empty 200 bodies to non-browser clients, and Rock Health's /jobs/ now redirects to its Advisory arm (board home unclear — verify). **Remaining for Phase 5:** `nav-feed` consumer (NO stateful pattern — decide on observed gap evidence), Adzuna key, Greenhouse/Lever company-watchlist CLI + pharma-recruiter registrations, per-market salary datasets, and second-wave boards per observed gaps (Duunitori/Valtiolle/Laura FI; HSJ/Scotland UK; HigherEdJobs/PracticeLink/ASA/JAMA US — HSJ partially covered by a watchlist diff entry).

**Verification note.** Every board, URL, and API claim below was checked against the live web during analysis (2026-07). However, this analysis environment's egress proxy blocked *direct* page fetches to most job-board hosts, so URL structures, APIs, and coverage were verified via search-index evidence, official docs, and public consumer code — while **robots.txt files and raw response bodies could not be fetched and are marked UNVERIFIED**. Before building any portal CLI, run a smoke test (list page + one detail + robots.txt) per source from a normal machine. Sandbox 403s (e.g. on AAMC, ASA, PracticeLink) may be proxy artifacts or real bot protection — distinguish them at build time.

---

## 1. Current architecture and what stays untouched

### Architecture

- **Portal skills** live in `.agents/skills/<name>/` as zero-dependency bun CLIs honoring one contract: commands `search` and `detail <id|url>`; flags `--query`, `--jobage <days>`, `--page`, `--limit`, `--format json|table|plain`; output `{meta:{count,page}, results:[{id,title,company,location,date,url}]}`; errors to stderr as JSON; `enabled:` toggle in SKILL.md frontmatter.
- **`/scrape`** auto-discovers every `.agents/skills/*/SKILL.md`, runs each enabled portal's CLI using queries from `.claude/skills/job-scraper/search-queries.md`, dedupes against `job_scraper/seen_jobs.json` + `job_search_tracker.csv`, and falls back to WebSearch `site:` queries for portals without a CLI. **New portals require zero orchestrator changes.**
- **`/rank`** batch-scores scraped jobs against `04-job-evaluation.md`; **`/apply`** runs the drafter-reviewer pipeline with mandatory PDF compile + ATS text-layer verification; **`/setup`** populates the profile and search config; **`/add-portal`** scaffolds new portal skills from the canonical pattern.

### Stays untouched (country-agnostic core)

| Component | Why it survives |
|---|---|
| `/setup` onboarding paths A/B/C | Profile ingestion is market-neutral; only Section 9 (search config) gains a per-market loop |
| `/apply` drafter-reviewer pipeline, PDF compile/inspect loop, ATS text-layer check | Mechanism is language-neutral; only language *selection* logic changes |
| `/rank`, `/outcome`, `/interview`, `/expand`, `/upskill`, `/gmail-sync`, `/html-report`, `/notion-sync` | Consume the shared schemas, which extend additively |
| Portal auto-discovery + `enabled:` toggle in `/scrape` | The exact mechanism the retarget rides on |
| `/add-portal` generator | The tool that builds the five markets' new skills |
| `linkedin-search` CLI | Already multi-market via required free-text `--location`; **no code change** — parameterization is pure config |
| Dedup state (`seen_jobs.json`), tracker CSV, LaTeX toolchain, verification checklists | Additive field/rule changes only (§4) |
| Eligibility gate *mechanism* in `04-job-evaluation.md` (hard filter before scoring, verbatim-quote reporting) | Right mechanism; gains regulated-profession content (§4.3) |

### Danish-specific components (the retarget surface)

- Four Danish portal skills: `jobindex-search`, `jobnet-search`, `jobbank-search`, `jobdanmark-search`.
- `freehire-search` (tech-only faceting — near-zero yield for medicine).
- `apply.md` Step 0 language enumeration "(Danish or English)"; `06-cover-letter-templates.md` Danish closing example; `05-cv-templates.md` single CV-language pointer; `salary_lookup.py` Danish company-suffix stripping; `setup.md`/`README.md` naming Danish demos.
- Single-home-location assumptions: `CLAUDE.md` Identity block, `search-queries.md` location tiers, `04-job-evaluation.md` "Requires relocation: FAIL", `/scrape` Rule 3, `/rank` location veto.

---

## 2. Per-market source table

Legend — **Access**: API = public JSON/REST; HTML = server-rendered scrape; RSS = feed; LI = covered by existing `linkedin-search`; WL = manual watchlist / WebSearch `site:` fallback. **Effort**: L/M/H to bring to the portal-CLI contract. **Priority**: P1 = build first, P2 = second wave, P3 = fallback-only/skip.

### Finland

| Source | URL | Access | Auth | ToS / rate-limit risk | Effort | Priority |
|---|---|---|---|---|---|---|
| Kuntarekry (municipal + hyvinvointialueet; carries live ylilääkäri/osastonylilääkäri ads) | kuntarekry.fi — LAURA portal API `/portal-api/recruitment/open-jobs?client=<id>` → `{jobAdvertisements:[]}` (verified from public consumer code) | API | Client-id param harvested from site JS (no login) | robots/ToS UNVERIFIED; low volume fine | M | **P1** |
| Lääkärilehti työpaikat (Finnish Medical Assoc. journal board; where senior physician ads concentrate) | laakarilehti.fi/tyopaikat + tyopaikat.laakarilehti.fi (note: "laakarintyopaikat.fi" does **not** exist) | HTML | None | Structure UNVERIFIED (403 in sandbox); Finnish-only UI | M | **P1** |
| LinkedIn Finland | `-l "Finland"` / `"Helsinki, Uusimaa, Finland"` — 12 live ylilääkäri jobs verified on LinkedIn's own SEO pages | LI | None | Existing personal-use caveat | Zero | **P1** |
| Laura.fi per-employer boards (HUS — largest physician employer; Tampere Uni) | laura.fi/avoimet-tyopaikat/hus-…/ (live HUS ylilääkäri ad verified) | HTML | None | Per-employer pages = tight, low-volume scrape | L-M | P2 |
| Duunitori (largest aggregator; has anestesia-ja-tehohoito and osastonylilääkäri categories) | duunitori.fi/tyopaikat/ammatti/… `?haku=&alue=` | HTML | None | robots UNVERIFIED | L | P2 |
| Valtiolle.fi (state: THL, STM, Valvira ylilääkäri posts) | valtiolle.fi — RSS advertised in official brochure, feed URL to confirm | RSS | None | Low volume | L | P2 |
| Varbi tenants (Oulu, UEF med faculties) | oulunyliopisto.varbi.com, UEF via Varbi | HTML/RSS (shared with SE Varbi skill) | None | Professorships are rare; shared-ATS pattern | M | P2 |
| Helsinki/Turku/Tampere university career pages | jobs.helsinki.fi, utu.fi, tuni.fi | WL | None | Rare high-stakes posts → watchlist + `site:` queries | — | P3 |
| Työmarkkinatori (official national board) | API exists but **credential-gated** (KEHA-keskus registration) | WL | Yes | Not worth registration for one candidate | — | P3 |
| Oikotie, Lääkäritöihin.fi | overlap aggregators; leadership coverage unproven | WL | None | — | — | P3 |
| Duodecim, Mediuutiset | **not job boards** (verified) | — | — | — | — | Drop |

### Sweden

| Source | URL | Access | Auth | ToS / rate-limit risk | Effort | Priority |
|---|---|---|---|---|---|---|
| **JobTech JobSearch API** (Platsbanken — near-total national coverage incl. all 21 regions; best public API of all five markets) | `jobsearch.api.jobtechdev.se/search?q=…` + occupation-taxonomy conceptId filters; open license "free for everyone, regardless of purpose" (verified official GitLab docs) | API | Current official examples keyless (key registration being phased out; keep optional env passthrough) | Explicitly open data; 429 on excess | **L** | **P1** |
| Läkarkarriär / Läkartidningen jobb ("Sveriges största jobbsajt för läkare"; specialty + geography facets) | lakartidningen.se/lakarkarriar | HTML | None | robots UNVERIFIED | M | **P1** |
| LinkedIn Sweden | `-l "Stockholm, Stockholm County, Sweden"` (string verified verbatim on LinkedIn SEO pages; ~261 verksamhetschef jobs Stockholm, ~509 överläkare nationally) | LI | None | Existing caveat | Zero | **P1** |
| Varbi tenant RSS (regionstockholm, vgregion incl. Sahlgrenska, ki, uu, lu) | `<tenant>.varbi.com/what:rssfeed/`; detail `…/what:job/jobID:<n>` (live professor-förenad-med-överläkare ads verified) | RSS | None | Per-tenant feeds; catches combined clinical-academic posts at source | M | P2 |
| JobTech JobStream (delta feed for standing watch) | jobstream.api.jobtechdev.se | API (stateful) | Same as JobSearch | 1 req/min limit; needs cursor state — new pattern | M-H | P3 (JobSearch covers content) |
| Academic Positions | academicpositions.com (carries KI professor ads) | WL | None | Redundant with Varbi RSS | — | P3 |
| Offentligajobb, Vakanser, läkarjobb.nu, Region Skåne portal | redundant with Platsbanken / ATS unverified | WL | None | — | — | P3 |

### Norway

| Source | URL | Access | Auth | ToS / rate-limit risk | Effort | Priority |
|---|---|---|---|---|---|---|
| Legejobber.no (Medical Association physician board; pre-filtered `/spesialitet/anestesiologi/`) | legejobber.no | HTML | None | robots UNVERIFIED; no API/RSS found | **L** | **P1** |
| Jobbnorge (universities + public sector; combined professor+overlege posts — UiO/UiB/NTNU/UiT all post here) | `publicapi.jobbnorge.no/v3/Jobs?employer=<id>` — free, no auth (response shape verified from open-source consumer); employer IDs to discover at build time | API | None | Employer-ID filter, not keyword — minor twist | L-M | **P1** |
| NAV stilling-feed (coverage backbone: majority of all Norwegian ads incl. hospital-ATS imports; **Finn.no excluded**) | `pam-stilling-feed.nav.no/api/v1/feed` — official docs verified. **Old pam-public-feed is dead (May 2025) — do not build against it** | API (event **feed**, no search) | JWT: rotating public token at `/api/publicToken`, or free email registration | Official ToS at arbeidsplassen.nav.no/vilkar-api (UNVERIFIED body); ~2-min poll etiquette | **H** (new stateful feed-consumer pattern + client-side title filtering) | P2 |
| LinkedIn Norway | `-l "Oslo, Norway"` — avdelingsleder ads verified present, but hospital physician-leadership coverage thin | LI | None | Existing caveat | Zero | **P1** (supplementary) |
| Webcruiter trust pages (OUS `companyLock=241110`, UNN `1555937200`, Helse Nord `8038`, Helse Vest aggregate) | candidate.webcruiter.com SPA | WL | None | JS-rendered SPA, no documented API; content flows into NAV feed anyway | — | P3 (watchlist) |
| Finn.no (the one NAV-feed gap) | finn.no/job | WL | None to browse | Restrictive ToS, partner-only API → **do not scrape**; `site:finn.no/job` WebSearch fallback | — | P3 |

### United Kingdom

| Source | URL | Access | Auth | ToS / rate-limit risk | Effort | Priority |
|---|---|---|---|---|---|---|
| HealthJobsUK / Trac (England+Wales trusts; dedicated `Medical_and_Dental/…/Medical_Anaesthesia` category verified live with consultant listings) | healthjobsuk.com/job_list/… | HTML | None | robots UNVERIFIED; Welsh boards are Trac skins → one skill covers both | **L-M** | **P1** |
| jobs.ac.uk (clinical-academic channel: chairs, professorships) | **Public RSS**: `/feeds/subject-areas/health-and-medical` (verified live) + HTML search | RSS | None | Lowest-effort integration in the whole project | **L** | **P1** |
| LinkedIn UK | `-l "London, England, United Kingdom"` etc.; 1,000+ consultant-anaesthetist ads verified (many locum — `/rank` should down-weight "locum") | LI | None | Existing caveat | Zero | **P1** |
| NHS Jobs England (canonical source incl. clinical-director ads) | jobs.nhs.uk/candidate/search/results?keyword=… (verified). Partner API is **gated** (org registration via NHSBSA) — not anonymously usable | HTML | None for search UI | Possible WAF/bot protection UNVERIFIED; commercial scrapers succeed → likely scrapeable | M | P2 |
| HSJ Jobs (medical-director / NHS exec track) | hsjjobs.com (live Medical Director posting verified); low volume (tens of ads) | HTML or WL | None | Small board — watchlist may suffice | L-M | P2 |
| NHS Scotland (Jobtrain) | apply.jobs.scot.nhs.uk `Job/JobDetail?JobId=<n>` verified; search params UNVERIFIED | HTML | None | Geography-dependent value | M | P2 |
| Adzuna API (aggregator safety net) | `api.adzuna.com/v1/api/jobs/gb/search/1` — free registered app_id/app_key (verified docs) | API | Free key | Official API, clean ToS | L | P2 |
| Find a Job (GOV.UK), HSCNI | findajob.dwp.gov.uk (clean GET URLs verified), jobs.hscni.net | HTML | None | Overlaps NHS Jobs / NI-only | L | P3 |
| BMJ Careers | bmjcareers.com (598 live vacancies; claims 55% of consultant vacancies E+W — self-reported) | HTML (structure UNVERIFIED) | None | Try scrape at build time; else `site:` fallback | M? | P3 |
| Guardian Jobs; RCoA / Assoc. of Anaesthetists | Guardian unverified; colleges have **no clinical vacancy boards** (verified) | WL / Drop | — | Exec-search firms (GatenbySanderson, Odgers) → watchlist for medical-director roles | — | P3 |

### United States

| Source | URL | Access | Auth | ToS / rate-limit risk | Effort | Priority |
|---|---|---|---|---|---|---|
| AAMC CareerConnect (best single academic source — live Chair-of-Anesthesiology and CMO postings verified) | careerconnect.aamc.org/jobs/?keywords=…&location=…&max=25; detail `/job/<slug>/<id>/` | HTML | None to browse | Sandbox 403 → possible CDN bot protection, test with real headers | M | **P1** |
| WittKieffer positions page (retained academic-medicine chair searches, salary ranges published — e.g. Univ. of Maryland Chair $650–800k) | wittkieffer.com/positions, detail `/positions/<id>` (verified live) | HTML (small page) or WL | None | Single list page — ideal lightweight scrape | **L** | **P1** |
| LinkedIn US | `-l "United States"` + 2-3 target metros; LinkedIn's own SEO page reports 298 Chair-of-Anesthesiology jobs | LI | None | Existing caveat; avoid national keyword sweeps | Zero | **P1** |
| HigherEdJobs (academic chairs; multiple live anesthesiology chair searches verified) | higheredjobs.com `details.cfm?JobCode=<id>`; search params UNVERIFIED | HTML | None | ColdFusion-era params need discovery | M | P2 |
| PracticeLink (~1,318 anesthesiology listings; few chair roles) | jobs.practicelink.com/jobs/anesthesiology, SEO path pages + numeric detail IDs | HTML | None to browse | robots UNVERIFIED | L-M | P2 |
| ASA Career Center (specialty society; some leadership) | careers.asahq.org/jobs/?keywords=… (likely YM Careers platform — inferred, UNVERIFIED) | HTML | None to browse | 403 in sandbox → bot-protection test needed | M | P2 |
| JAMA Career Center (correct domain: **careers.jamanetwork.com**, not jamacareercenter.com) | careers.jamanetwork.com/jobs/anesthesiology/ | HTML | None | Path-based pages | L | P2 |
| PracticeMatch | practicematch.com/physicians/jobs/anesthesiology (heavy PracticeLink overlap) | HTML | None | — | L-M | P3 |
| Korn Ferry public portal | jobs.candidate.kornferry.com (verified CMO listing; subset of assignments only) | WL | None | Many chair searches off-portal | — | P3 (watchlist) |
| Health eCareers | healthecareers.com — unindexed + unfetchable; structure unknown | WL | Unknown | Treat as watchlist until fetch-tested | — | P3 |
| Doximity | Auth-walled (clinician verification). **Manual only** — advise user to set Doximity job alerts | Manual | Yes | Cannot be a CLI | — | Manual |
| Indeed / Glassdoor | ToS prohibits scraping; Indeed Publisher API discontinued | WL | — | **Flag, do not integrate** — `site:` WebSearch fallback only | — | P3 |
| AcademicKeys | Thin anesthesiology inventory | WL | None | Low yield | — | Skip |

---

## 3. New and modified skills

### Retire / disable (keep as reference — do not delete)

| Skill | Action | Rationale |
|---|---|---|
| `jobindex-search`, `jobnet-search`, `jobbank-search`, `jobdanmark-search` | `enabled: false` in each SKILL.md frontmatter | Purpose-built toggle exists; **`/add-portal` copies its test helpers from `jobindex-search`** (`add-portal.md:69,90`) — deleting it breaks the generator this fork needs ~10 times; the four are also the only worked examples of the HTML-scrape contract variant. Cost: a recurring `skipped (disabled):` report line + their aggressive generic trigger phrases ("find me a job") remain — note both in fork README |
| `freehire-search` | **Keep `enabled: true`** (revised for Track B) | Tech-scoped faceting means near-zero yield for clinical-leadership roles, and `site:freehire.me medical` returns zero indexed results — so nothing is *built* on it. But with the industry track in scope it costs nothing to keep it in the `/scrape` rotation with "medical director"/"chief medical officer" queries and `--region eu --remote remote`. Re-probe its corpus locally once (`search -q "medical director"`) — the sandbox proxy blocked that check |

### Reuse as-is (config only)

| Skill | Change |
|---|---|
| `linkedin-search` | **Zero code change.** Per-market location strings live in the new `markets.md` (§4.1); `/scrape` iterates active markets × their strings. Verified strings: `"Finland"`/`"Helsinki, Uusimaa, Finland"`, `"Stockholm, Stockholm County, Sweden"`, `"Oslo, Norway"`, `"London, England, United Kingdom"`, `"United States"` + 2-3 metros. Chief-level titles post rarely → 1-2 precise queries per market with `--jobage 14` suffices. Global query budget ~12-15 LinkedIn searches per run + market rotation (§4.1) keeps volume inside the personal-use posture |

### New portal skills (scaffolded via `/add-portal`, honoring the existing contract)

| New skill | Market | Pattern | Notes |
|---|---|---|---|
| `platsbanken-search` | SE | JSON API (existing pattern) | JobTech JobSearch; resolve Specialistläkare/chef conceptIds once via keyless Taxonomy API and hard-code; optional `--api-key` env passthrough |
| `lakarkarriar-search` | SE | HTML scrape (existing pattern) | Läkartidningen board; specialty + geography facets |
| `varbi-search` | SE + FI (shared) | RSS, multi-tenant (mild new twist) | One skill, tenant list as config: regionstockholm, vgregion, ki, uu, lu (SE) + oulunyliopisto, UEF (FI); `/what:rssfeed/` per tenant |
| `kuntarekry-search` | FI | JSON API (existing pattern) | LAURA portal API; harvest `client` id from frontend once; client-side title regex `ylilääkäri\|osastonylilääkäri\|johtajaylilääkäri\|professori\|anestesiolog` |
| `laakarilehti-search` | FI | HTML scrape | Structure discovery at build time (unfetchable from sandbox) |
| `legejobber-search` | NO | HTML scrape (existing pattern) | `/spesialitet/anestesiologi/` pre-filter; highest signal-per-effort in NO |
| `jobbnorge-search` | NO | JSON API (existing pattern, employer-filter twist) | `publicapi.jobbnorge.no/v3/Jobs?employer=<id>`; discover UiO/UiB/NTNU/UiT employer IDs at build time; HTML search fallback for keywords |
| `healthjobsuk-search` | UK | HTML scrape (existing pattern) | Trac network; `Medical_Anaesthesia` category page; covers England + Wales |
| `jobsacuk-search` | UK | RSS (existing pattern) | `/feeds/subject-areas/health-and-medical` + client-side keyword filter — lowest-effort build in the project |
| `nhsjobs-search` | UK | HTML scrape | jobs.nhs.uk candidate search; bot-protection test first; partner API not anonymously usable |
| `aamc-search` | US | HTML scrape | careerconnect.aamc.org querystring search + slug/ID details; bot-protection test first |
| `wittkieffer-search` | US | HTML scrape (tiny) or watchlist | One list page + `/positions/<id>` |

Second wave (P2, only if the P1 set under-delivers): `duunitori-search`, `valtiolle-rss`, `laura-search` (FI); `nav-feed` consumer (NO — see new pattern below); `hsj-search`, `scotnhs-search`, `adzuna-search` (UK); `higheredjobs-search`, `practicelink-search`, `asa-search`, `jama-search` (US).

### Two genuinely new patterns

1. **Watchlist skill** (`watchlist-check`): a curated YAML of ~10–25 URLs (WittKieffer positions, Korn Ferry portal, Webcruiter trust pages, university professor pages, hyvinvointialue career pages, exec-search firms) polled by `/scrape` via fetch-and-diff, emitting the standard `{results:[]}` shape. Solves the "chair searches never hit a board" problem (US especially) with one skill instead of a dozen micro-scrapers.
2. **Feed-consumer skill** (`nav-feed`, NO — deferred to P2): stateful event-feed cursor (`next_url` pagination, `If-Modified-Since`), JWT public-token handling, client-side title-regex filtering. Different enough from the stateless search contract that it should be designed once, deliberately, and possibly reused later for JobTech JobStream (SE).

---

## 4. Shared changes

### 4.1 Multi-market configuration — new file `.claude/skills/job-scraper/markets.md`

One entry per market; referenced from `search-queries.md` and CLAUDE.md's Identity block (which drops the single `Location:`/`CV language:` lines in favor of a home-base line + pointer). Each entry carries:

```markdown
## Market: Finland (FI)
- Status: active | rotation-only | paused
- LinkedIn location strings: "Helsinki, Uusimaa, Finland", "Finland"
- Portal skills: kuntarekry-search, laakarilehti-search
- Posting languages: Finnish, Swedish, English
- Application/CV language: Finnish (Swedish acceptable in bilingual districts)
- Cover-letter closing: "Ystävällisin terveisin,"
- Credential status: Valvira/LVV licence — [granted / in progress / not started]
- Language credential: [level]
- Search titles: ylilääkäri, osastonylilääkäri, johtajaylilääkäri, professori anestesiologia
- Notes: public-sector chief posts require Finnish; JulkiTerhikki register check
```

Consumption (minimal-invasive):
- **`/scrape`**: one added Step 1 sub-step — read `markets.md`, loop *active* markets (per-market portals + LinkedIn location strings). **Query budget** ~12-15 LinkedIn searches/run; **market rotation** default 2-3 markets round-robin (persist `last_scraped` per market), `/scrape all` overrides — mirrors the existing `broad` argument pattern.
- **`/rank`**: agents additionally return `market`; shortlist table shows it. Supports `/rank FI` via the existing focus-area filter.
- **`/apply`** Step 0: resolve the posting's market from location/portal, then read that market's CV language, closing convention, and credential gate.
- **`/setup`** Section 9: loop the geographic/portal/language questions per market; write `markets.md` alongside `search-queries.md`. `--section search` already covers re-runs.

### 4.2 Language handling (FI / SV / NO / EN)

- **Model: per-market CV language, not English-everywhere.** Nordic public-healthcare chief posts are posted in the national language and committees expect applications in it. Preserve the spirit of the "never switch per posting" rule at market granularity: FI→Finnish (Swedish per posting for bilingual employers), SE→Swedish, NO→Norwegian (Scandinavian mutual intelligibility accepted in NO healthcare — record the actual choice explicitly in the market entry), UK/US→English. Result: up to 4 maintained master-CV language variants deriving from the single factual master `cv/main_example.tex`.
- **`apply.md:20`**: change "(Danish or English)" → detect Finnish / Swedish / Norwegian / English.
- **`06-cover-letter-templates.md`**: replace the Danish closing example with a per-market closings/salutations table: `Ystävällisin terveisin` (FI), `Med vänliga hälsningar` (SE), `Med vennlig hilsen` (NO), `Kind regards / Yours sincerely` (UK), `Sincerely` (US) + "Dear Hiring Manager" equivalents.
- **`05-cv-templates.md`**: extend the section-heading translation rule with FI/SV/NO heading sets; point the CV-language lookup at the market entry.
- **LaTeX**: lualatex is natively UTF-8 and Latin Modern covers å ä ö æ ø — **no font change needed for the CV**. Missing piece: no babel/polyglossia is loaded → add per-language `\usepackage[finnish|swedish|norsk]{babel}` guidance (Finnish especially — long compounds hyphenate badly). Cover letter: Lato/Raleway cover Latin Extended-A, but smoke-test each language once (missing OTF glyphs fail silently). ATS check: call out Nordic diacritics explicitly in the pdftotext pass (no `�`).
- **Verification checklist**: add "CV language matches the posting's market mapping" and "Nordic diacritics extract cleanly".

### 4.3 Fit-evaluation updates (`04-job-evaluation.md`)

- **(Critical, first change) Invert the relocation rule.** "Requires relocation: FAIL (deal-breaker)" — plus `/scrape` Rule 3 and `/rank`'s location veto — would silently discard essentially every job in a five-country search. Replace with: in an active market's target region = PASS; secondary region of an active market = PASS w/ note; outside all five markets = FAIL; FLAG for genuine logistics (split-site, on-call radius).
- **Regulated-profession gate** (additive subsection reading credential status from `markets.md`):

| Market | Credential gate | Language gate (public healthcare) |
|---|---|---|
| FI | Valvira/LVV licence + specialist registration (EU/EEA near-automatic; JulkiTerhikki public register) | Finnish for public chief posts; Swedish sufficient in bilingual counties; licensing floor YKI 3/B1, practice B2+ |
| SE | Socialstyrelsen legitimation + specialistbevis (EU auto-recognition; anesthesiology is a listed specialty) | Swedish C1 / SVA3 for foreign-trained; verksamhetschef has **no statutory** physician requirement — "läkare krävs" is ad-specific |
| NO | Helsedirektoratet autorisasjon + spesialistgodkjenning (EU/EEA conversion: ~3 months, 5 000 kr, via Altinn) | Norwegian B2/C1 typical; effectively native for leadership (employer policy, not statute) |
| UK | GMC full registration + **Specialist Register** entry (Portfolio Pathway, ex-CESR, for non-UK CCT); post-Brexit EEA recognition no longer automatic; Health & Care Worker visa | English (GMC: IELTS 7.5 / OET B typical) |
| US | ECFMG certification + USMLE, state licence, **ABA board certification** — the true hard stop: nearly all chair posts require it; the ABA Alternate Entry Path (incl. 2025 Exceptional Clinician Pathway) requires an *existing* US academic appointment with chair sponsorship | English |

  Verdicts: licence granted = PASS; recognition in progress = PROCEED-flagged with date; statutory retraining required = FAIL with quoted basis. **US implication for scoring:** downgrade "chair, ABA-required" postings; upgrade "professor/faculty with AEP sponsorship potential" — a US chair is typically a *second* step.
- **Seniority calibration.** Chief/professor postings state responsibilities and scope, not keyword lists. Reinterpret Technical Skills as clinical + governance scope match (subspecialty coverage, patient-safety/quality systems, education mandate); Experience as leadership-scope match (budget, FTE count, units, line-management level); add academic-output signals (docentur/professor qualification, publications, grants, supervision). Add the rubric note: "derive requirements from the responsibilities paragraph; never score low merely because no keyword list exists" — without it `/rank` systematically underscores the most senior postings. `/rank` should also down-weight locum/agency ads (heavy on LinkedIn UK).
- **Salary benchmark**: per-market `salary_data_<cc>.json` or one dataset with country/currency fields — low priority, tool already degrades gracefully. If populated, extend `salary_lookup.py` suffix stripping with `oy, ab, as(a), ltd, plc, inc, llc, NHS (Foundation) Trust` (the Nordic character map already covers FI/SE/NO).

### 4.4 CV-format divergence (the biggest content-side change)

- The stock "exactly 2 pages" moderncv rule fits Nordic clinical-leadership applications (2-3 pages acceptable in NO) but is **wrong for UK consultant/chair and US academic applications**: UK medical CVs run ~10+ pages (GMC number, posts, management, teaching, audit/QI, full publications); US academic-medicine CVs 10-30+ pages; Finland's academic standard is the **TENK researcher-CV template** (national standard; auto-generatable from Research.fi from April 2026); Sweden requires a **meritportfölj** per university template with pedagogical competence weighted equally with scientific (Högskoleförordningen).
- Plan: register a **long-form medical/academic CV template** via the existing `/add-template` machinery (that's exactly what it's for), make the 2-page/orphan checklist items **template-conditional**, and keep the 2-page template for Nordic clinical roles and US hospital-system (non-academic) roles. US outputs: no photo, no DOB/marital status/nationality; US spelling ("anesthesiology"); UK/EU: no photo by convention.
- **UK Trac reality**: NHS substantive posts apply via a structured online form with a person-spec-mapped "supporting information" statement, not a free CV upload — repoint the cover-letter machinery to also draft supporting-information text scored against the person specification's essential/desirable criteria. US chair applications: letter of interest to the search committee (often c/o a named search consultant), may run 2 pages — relax the 1-page rule for that document class; tracker should model "search firm contact" as a channel.

### 4.5 State & tracker

- `seen_jobs.json`: add additive `"market": "FI|SE|NO|UK|US"` per entry (portal no longer implies market once LinkedIn serves five countries). No backfill — same rule as the existing `portal` field.
- `job_search_tracker.csv`: either (a) zero-change convention — market tag in `sector`/`notes` — or (b) one-time fork migration adding a `market` column, propagated to `/outcome`, `/gmail-sync`, `/html-report`, `/notion-sync`, and the dedup readers. Recommendation: **(b)** — five markets and the dashboard will want per-market breakdowns; do it once, early.
- Cross-market dedup needs no change (URL/company+title keys); the mass-posting consolidation step becomes more valuable, not less.

---

## 5. Phased roadmap

Effort scale: S < ½ day, M ≈ 1 day, L ≈ 2-3 days of focused Claude Code sessions.

| Phase | Work | Effort | Depends on |
|---|---|---|---|
| **0. Un-brick the search space** | Invert relocation FAIL in `04-job-evaluation.md` + `/scrape` Rule 3 + `/rank` veto; add regulated-profession gate table; seniority-calibration rubric | S-M | — |
| **1. LinkedIn across all five markets** | Create `markets.md` (5 entries + `Remote-EU` pseudo-market, credential status, location strings, Finnish/Swedish/Norwegian/English title keywords, **per-market track flags — Track A clinical, Track B industry, §7**); `/setup --section search` per-market loop; `/scrape` market loop + query budget + rotation (rotate tracks like markets); `enabled: false` on 4 Danish skills (freehire stays enabled per §3/§7); regenerate `search-queries.md` incl. Track B titles | M | Phase 0 |
| **2. Language & template plumbing** | `apply.md` language detection; closings/salutations table in `06`; FI/SV/NO heading sets + babel guidance in `05`; per-language compile smoke tests; verification-checklist additions; long-form academic CV template via `/add-template` + template-conditional page rules; `market` field in `seen_jobs.json`; tracker `market` column migration | M-L | Phase 1 |
| **3. Highest-value native board per market** | `/add-portal` builds, one per market: SE `platsbanken-search` (API, easiest — do first), NO `legejobber-search`, UK `jobsacuk-search` (RSS) **and** `healthjobsuk-search`, FI `kuntarekry-search`, US `aamc-search`. Each starts with the smoke test (list + detail + robots.txt) from a normal machine | L (≈½-1 day per portal) | Phase 1; Phase 2 for non-English handling |
| **4. Second boards + watchlist skill** | `lakarkarriar-search`, `laakarilehti-search`, `jobbnorge-search`, `nhsjobs-search`, `wittkieffer-search`; **Track B: `pharmiweb-search`, `biospace-search`**; the generic **watchlist skill** (Webcruiter trusts, Korn Ferry, university chairs pages, exec-search firms, + Track B entries: Swiss Re/Munich Re, McKinsey APD with cycle dates, Rock Health/digital.health, AdvaMed); `varbi-search` multi-tenant RSS | L | Phase 3 learnings (bot-protection reality) |
| **5. Long tail & optional** | `nav-feed` consumer (new stateful pattern); Adzuna key (serves both tracks); **Track B: Greenhouse/Lever company-watchlist CLI, pharma-recruiter registrations**; Duunitori/Valtiolle/Laura/HSJ/Scotland/HigherEdJobs/PracticeLink/ASA/JAMA per observed gaps; per-market salary datasets | as needed | Phase 4 |

Rationale for the order: Phase 0 is a hard prerequisite (without it every result is vetoed); Phase 1 delivers a working five-market search in a day using zero new scrapers; Phase 3 deliberately starts with Sweden's open API (guaranteed win, calibrates the pattern) before the scrape-based builds whose bot-protection risk is unverified.

---

## 6. Risks and open questions

1. **Sandbox-unverified fetches.** All robots.txt and most raw page structures could not be fetched from this environment. Every P1/P2 build begins with a local smoke test; a source that turns out bot-protected drops to WebSearch-fallback status rather than being fought.
2. **Anti-bot exposure.** AAMC, ASA, PracticeLink returned 403 in-sandbox (possibly proxy-side); NHS Jobs WAF status unknown. Mitigation: browser UA + backoff already in the CLI pattern; keep volume personal-use; accept degradation to `site:` fallback.
3. **ToS red lines.** Finn.no (restrictive ToS, partner-only API), Indeed/Glassdoor (scraping prohibited, API discontinued), Doximity (auth wall), Työmarkkinatori API (registration-gated), NHS Jobs partner API (org-gated): **flagged, not planned around** — covered by WebSearch fallback, watchlist, or manual alerts only. LinkedIn stays within the existing skill's documented personal-use, low-volume posture; the query budget + market rotation exist to keep 5-market usage inside it.
4. **Coverage gap: senior roles that never hit boards.** US chairs (and some UK medical-director posts) run through retained search firms and networks. The watchlist skill + "search firm contact" as a tracker channel mitigate; the framework should also surface proactive-outreach advice at this seniority rather than pretending boards are the whole market.
5. **US eligibility cliff.** Without ABA certification, US chair postings are largely out of reach on paper (AEP requires a prior US academic appointment). Open question for the user: treat the US as (a) professor-first market (AEP-sponsorship-potential roles scored up), (b) already-certified (update profile), or (c) deprioritized?
6. **CV-format divergence.** 2-page moderncv vs 10+-page UK/US academic CVs vs TENK template (FI) vs meritportfölj (SE) — the framework's page-count verification becomes template-conditional, which touches a core invariant. Open question: build one "long-form academic CV" LaTeX template, or per-market variants (TENK-structured for FI, person-spec-mapped for UK)?
7. **Language production quality.** Finnish/Swedish/Norwegian cover letters and CVs will be LLM-drafted in languages the reviewer agent must also critique; the drafter-reviewer loop mitigates but a native-speaker read before submission is advisable — worth a checklist line.
8. **Kuntarekry/LAURA API stability.** The portal API is verified only from public consumer code, is not officially documented for third parties, and the client-id must be harvested from the frontend. Fallback: the WP `json-jobs` endpoint or HTML scrape.
9. **Norway feed-pattern cost.** The NAV stilling-feed's stateful consumer is the priciest single build; Legejobber + Jobbnorge may cover the need. Decision deferred to Phase 5 on observed gap evidence.
10. **Rotation vs freshness.** Market rotation cuts per-run volume but can delay seeing a posting by a few days; chief-level postings typically run 3-6-week application windows, so the trade-off is acceptable — worth stating in `markets.md` so expectations are set.

---

## 7. Track B: adjacent-industry roles (tech, pharma/CRO, finance)

Added at the candidate's request: openness to fields outside clinical practice where physician expertise applies. Verified 2026-07 (same sandbox caveat as above: several hosts unfetchable directly; verification via search-index evidence and official API docs, method noted per claim in the underlying research).

### 7.1 Role taxonomy

| Category | Roles | Local medical license? | Remote-friendliness | Comp culture |
|---|---|---|---|---|
| Health-tech / tech | CMO, VP/Director Medical Affairs, Medical Director (digital health, telemedicine, devices, clinical AI), clinical informatics leadership | **Yes** if the company delivers care (e.g. a Swedish telehealth CMO ad implies läkarlegitimation); **no** for pure software/device/AI advisory | Hybrid-local for care delivery; high for advisory | Startup: below-market cash + **equity** — surface equity share in fit eval |
| AI-lab medical roles | Health AI researcher, clinical model evaluation/safety (OpenAI live "Researcher, Health AI" $310–460k; Anthropic careers active) | No license requirement observed — MD + clinical judgment is the asset | Mixed; US-centric, some remote | Very high cash |
| Pharma / CRO | Medical Director, medical monitor, pharmacovigilance/drug-safety physician, medical affairs (perioperative/critical-care relevant) | **Usually not local/active** — typical bar is MD + evidence of past licensed practice | High — "Remote, Europe" Medical Director ads verified on PharmiWeb | Base + bonus + LTI |
| Insurance / reinsurance | Medical officer, medical underwriting director (Swiss Re, Munich Re, national insurers) | **Effectively yes** — good standing + current license required for AAIM certification track | Hybrid | Corporate base + bonus (US example $91–201k) |
| Consulting | McKinsey APD track (explicit MD pipeline, ~$262k yr 1); BCG/Bain analogues (UNVERIFIED individually) | No — the MD credential, not a license | Travel-heavy | High cash + bonus; **deadline-driven intake cycles** — watchlist must track dates |
| Finance | VC/PE healthcare due diligence, MD-preferred equity research | No | Office-anchored (London/NYC/Stockholm) | Carry/bonus-heavy; **no job board — network + LinkedIn only** |

### 7.2 Track B source table

| Source | Scope | Access | Auth | Effort | Priority |
|---|---|---|---|---|---|
| LinkedIn (existing skill) | All 5 markets — the only source live-verified everywhere (96 CMO jobs Sweden, 9,000+ US; CMO ads seen in FI) | LI | None | Zero | **P1** |
| PharmiWeb.Jobs | "Europe's largest pharma job board"; Medical Affairs + Director facets; remote-EU Medical Director ads verified | HTML scrape or free-account email alerts | None to browse | L-M | **P1** |
| BioSpace (jobs.biospace.com) | US pharma/biotech; live Senior/Executive Medical Director ads (BioMarin, Regeneron, Amgen); clean faceted URLs | HTML | None | L-M | **P1** |
| Greenhouse/Lever job-board APIs | One generic CLI + company watchlist config covers AI labs, digital-health startups, CROs (`boards-api.greenhouse.io/v1/boards/{token}/jobs`, `api.lever.co/v0/postings/{company}`) — public JSON, no auth | API | None | M | P2 |
| Adzuna API | Keyword sweep UK/US/SE (no FI/NO endpoints) — serves both tracks | API | Free key | L | P2 |
| JobTech (SE) / NAV feed (NO) | Industry medical-director postings flow through the same national APIs already planned in §2 — add Track B keywords, no new skill | API | (as §2) | Zero extra | P1 (rides Track A) |
| EPM Scientific, Only Medics (+ TriNet Pharma, Barrington James, Planet Pharma) | Specialist pharma-physician recruiters own the senior PV/medical-affairs market ("DHI" could not be verified — dropped) | Watchlist + registration | Account | — | P2 (manual) |
| Nature Careers | Industry Medical Director roles (Biogen etc.), faceted URLs | HTML | None | L | P3 |
| Swiss Re / Munich Re careers, McKinsey APD/Insight, Rock Health portfolio board, digital.health, AdvaMed, BMJ Careers industry section | Corporate/portfolio pages | Watchlist (fits the §3 watchlist skill) | None | — | P2 (watchlist entries) |
| Wellfound, The Hub (thehub.io) | Startup boards — platforms verified, **physician-role density UNVERIFIED** | JS-heavy | Account helpful | — | P3 (check before investing) |
| MedTech Europe | **Not a job board** (association's own vacancies only) — verified negative | — | — | — | Drop |

### 7.3 Framework implications

- **markets.md gains a track dimension.** Each market entry lists which tracks are active there; Track B adds a pseudo-market entry `Remote-EU` (pharma/CRO and advisory roles are advertised EU-remote, outside any commute geography). The §4.3 location logic gains one more tier: "remote-EU/global remote = PASS for Track B roles".
- **Eligibility gate becomes per-track.** The §4.3 credential table applies fully to Track A; Track B roles are tagged by license requirement per the §7.1 taxonomy — a market where the clinical license is *in progress* can still be fully open for its pharma/consulting/AI roles. This materially widens the searchable space during any credential-recognition waiting period.
- **Fit evaluation additions:** equity vs cash split for startups, bonus/carry culture for finance, travel load for consulting; `/rank` should tag results with track and license-requirement so Track B roles aren't penalized by clinical-scope scoring dimensions (score them against the §7.1 taxonomy instead of the chief-role rubric).
- **Query expansion** (added to `search-queries.md` / LinkedIn queries): EN — Chief Medical Officer, VP Medical Affairs, Medical Director, Medical Monitor, Pharmacovigilance/Drug Safety Physician, Clinical Development Physician, Medical Advisor, Clinical Informatics Director, Physician Executive, Medical Underwriting Director, Health AI Researcher. FI — lääketieteellinen johtaja, asiantuntijalääkäri, vakuutuslääkäri. SV — medicinsk chef/direktör/rådgivare, försäkringsläkare, bolagsläkare. NO — medisinsk direktør/sjef/rådgiver, forsikringslege. Anesthesia-relevant AND-terms for device/monitoring companies: perioperative, critical care, patient monitoring, anesthesia devices, sedation, pain management, airway.
- **Roadmap placement:** Track B's P1 slice (LinkedIn queries + JobTech/NAV keywords + markets.md track flags) rides Phases 1–2 at near-zero extra cost; PharmiWeb + BioSpace CLIs join Phase 4; Greenhouse/Lever watchlist CLI and recruiter registrations join Phase 5. Query-budget note: Track B adds ~4-6 LinkedIn queries per run — keep the global cap by rotating tracks the same way markets rotate.
- **New risk items:** Wellfound/The Hub physician-density unverified (check before building); consulting intake deadlines are calendar-driven (a watchlist that only diffs postings will miss them — add cycle dates to the watchlist YAML); VC/PE roles have no board at all (set expectations: networking channel, tracker models it as a channel like "search firm contact").

---

## Sources

Per-market verification evidence (live URLs checked 2026-07) is embedded in the Phase 2 analysis reports; headline anchors: JobTech docs (gitlab.com/arbetsformedlingen), NAV pam-stilling-feed (github.com/navikt), Jobbnorge public API (dss-web/jobbnorge-block), Kuntarekry LAURA API (Jankku/kuntarekry-mobile), jobs.ac.uk `/feeds`, NHSBSA NHS-Jobs API FAQ, ABA Alternate Entry Path (theaba.org), Helsedirektoratet EU/EEA specialist pages, Socialstyrelsen legitimation pages, Valvira/LVV JulkiTerhikki, TENK CV template (tenk.fi), Högskoleförordningen (riksdagen.se), gov.uk Health & Care Worker visa, RCoA Portfolio Pathway.
