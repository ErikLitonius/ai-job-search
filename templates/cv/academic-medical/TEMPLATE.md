# Template: academic-medical

- **Type:** CV
- **Engine:** lualatex
- **Page limit:** no fixed limit (long-form; typically 6-30 pages — completeness beats brevity)
- **Fonts:** Latin Modern via moderncv (TeX-distribution fonts — no bundled files)
- **Class/packages:** moderncv (banking style) + needspace, etaremune, hyperref, geometry — all standard TeX Live/MiKTeX

## Compile command

    cd <output dir> && lualatex -interaction=nonstopmode <file>.tex

## Style rules

- Same moderncv banking base, blue color scheme, and name/section color overrides as the stock 2-page template — the two templates must look like siblings.
- **Page rule (replaces the stock "exactly 2 pages" checklist item):** no fixed page count. Never cut publications, appointments, or audit entries for length. Verify instead: no orphaned `\section` or `\cventry` titles at a page bottom (`\needspace{5\baselineskip}` before entries that orphan), and numbered lists (publications, presentations) unbroken and sequential across page breaks.
- Section order is fixed: Career Summary → Registration & Licensure → Qualifications → Current Appointment → Previous Appointments → Clinical Expertise → Leadership & Management → Teaching & Supervision → Research & Grants → Publications → Presentations → Audit/QI & Patient Safety → Memberships → Courses & CPD → Honors → References. Registration & Licensure stays near the top (shortlisting panels look for it first). Drop a section that is genuinely empty rather than padding it.
- Publications use `etaremune` (reverse numbering: newest paper = highest number, total visible at a glance) and are a **full list, never a selection** — the stock template's relevance-weighted cutting rules do not apply here.
- Appointments are a complete reverse chronology including training posts; explain any gap in one line (UK panels expect an unbroken record).
- Market adaptation (header comments in `template.tex` carry the detail): UK — UK spelling, no photo, 3 named referees with full contact details; US — US spelling, no photo/DOB/marital status/nationality, "References available upon request" acceptable. Nordic use of this template is exceptional (FI TENK / SE meritportfölj follow their own national structures — adapt section order to the university's instructions when a posting demands them).
- Non-English variants: add the matching babel line (`finnish`/`swedish`/`norsk`) and translate section headings per `05-cv-templates.md`.

## Known pitfalls

- Placeholder guidance text must be replaced with plain text: an unescaped `_` (or other LaTeX special character) in body text drops the paragraph into math mode and garbles both the rendered page and the ATS extraction (found and fixed in the registration compile test).
- moderncv's `\subsection` inside Publications renders small — acceptable, but keep subsection titles short (`Peer-reviewed articles`, `Book chapters`).
- `etaremune` requires a non-empty list; delete the whole `\begin{etaremune}...\end{etaremune}` block if a category has no entries, or the compile fails.
- Long documents make orphaned titles likelier, not less: run the compile-and-inspect loop over **every** page, not just the first two.
- ATS note: single-column layout, so extraction order matches visual order; contact details are literal text. Long-form CVs are usually read by humans (panels, search committees), but the same `pdftotext` check applies when the posting goes through an ATS portal.
