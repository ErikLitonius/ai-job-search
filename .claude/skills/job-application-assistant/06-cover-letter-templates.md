---
framework_version: 1.2.0
---

# Cover Letter Templates and Tailoring Guide

## Template: Custom cover.cls (XeLaTeX)

Cover letters use a custom LaTeX document class (`cover.cls`) with Lato/Raleway fonts.

**Output file:** `cover_letters/cover_<company>_<role>.tex`
**Compile with:** XeLaTeX (cover.cls requires fontspec)
**Font directory:** `cover_letters/OpenFonts/fonts/`

### Compile command

```bash
cd cover_letters && xelatex -interaction=nonstopmode cover_<company>_<role>.tex
```

Expected output: `Output written on cover_<company>_<role>.pdf (1 page, ...)`. Any page count other than 1 is a failure that must be fixed before presenting to the user.

## Compile-and-Inspect Loop (MANDATORY)

After writing the cover letter and before presenting to the user, always compile and visually inspect the PDF. Iterate until the layout is clean:

1. Run `xelatex -interaction=nonstopmode cover_<company>_<role>.tex`
2. Confirm page count is exactly 1 and compile succeeded
3. Read the PDF via the Read tool and visually check: signature fits at the bottom, no text cut off, bullet font matches body

### Known template pitfall: itemize inside `\lettercontent{}`

The `\lettercontent{}` macro appends `\\` to its argument. This breaks when the argument ends in `\end{itemize}` because `\\` has no line to break after the environment closes, producing `! LaTeX Error: There's no line here to end.` and no PDF output.

**Wrong (breaks compile):**
```latex
\lettercontent{Here is how my experience maps:
\begin{itemize}
    \item ...
\end{itemize}}
```

**Correct — close `\lettercontent{}` before the list and wrap the list in the matching Raleway-Medium font so typography stays consistent:**
```latex
\lettercontent{Here is how my experience maps:}

{\raggedright\fontspec[Path = OpenFonts/fonts/raleway/]{Raleway-Medium}\fontsize{11pt}{13pt}\selectfont
\begin{itemize}
    \item ...
\end{itemize}\par}
\vspace{6pt}

\lettercontent{[next paragraph]}
```

The font wrapper is mandatory — if you just move `\begin{itemize}` outside `\lettercontent{}` without the `\fontspec` block, bullets render in the default body font (Lato) and visually mismatch the rest of the letter.

## Document Structure

```latex
%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%
% Cover Letter - [Company], [Role]
%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%

\documentclass[]{cover}
\usepackage{fancyhdr}

\pagestyle{fancy}
\fancyhf{}

\rfoot{Page \thepage \hspace{0pt}}
\thispagestyle{empty}
\renewcommand{\headrulewidth}{0pt}
\begin{document}

%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%
%     TITLE NAME
%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%
\namesection{}{\Huge{[YOUR_NAME]}}{  \href{mailto:[YOUR_EMAIL]}{[YOUR_EMAIL]} | [YOUR_PHONE] |  \urlstyle{same}\href{[YOUR_LINKEDIN_URL]}{LinkedIn}
}

%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%
%     MAIN COVER LETTER CONTENT
%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%

\currentdate{\today}
\lettercontent{Dear [Name/Team],}

\lettercontent{[Opening paragraph - role, connection to background, 2-3 sentences]}

\lettercontent{[Body paragraph - most relevant experience, introducing the bullet list]}

{\raggedright\fontspec[Path = OpenFonts/fonts/raleway/]{Raleway-Medium}\fontsize{11pt}{13pt}\selectfont
\begin{itemize}
    \item [Concrete achievement/skill 1]
    \item [Concrete achievement/skill 2]
    \item [Concrete achievement/skill 3]
\end{itemize}\par}

\lettercontent{[Connection to company - why this role, why this company specifically]}

\lettercontent{[Personal fit paragraph - behavioral strengths, team contribution, 2-3 sentences]}

\lettercontent{I look forward to hearing from you.}

\begin{flushright}
% No trailing \\ inside \closing{} - cover.cls appends its own \\, and a
% doubled break triggers "! LaTeX Error: There's no line here to end."
\closing{Kind regards,}

\signature{[YOUR_NAME]}
\end{flushright}
\end{document}
```

## Key Commands Reference

| Command | Purpose |
|---------|---------|
| `\namesection{}{Name}{contact info}` | Header with name and contact |
| `\currentdate{date}` | Date field (use `\today` or explicit date) |
| `\lettercontent{text}` | Body paragraph (adds spacing after) |
| `\closing{text}` | Closing line |
| `\signature{name}` | Printed name below signature |

## Tailoring Guidelines

### Salutation
- If you know the hiring manager's name: "Dear [First Last],"
- If you know the team: "Dear [Company] hiring team,"
- Generic: "Dear [Company]," (avoid "To whom it may concern")

### Length - Hard 1-Page Limit
- Target: 1 page including signature block
- Maximum: **never exceed 1 page**
- **Exception — US academic search-committee letters:** a letter of interest for a US professor/chair application (addressed to the search committee, often c/o a named search consultant) may run up to **2 pages**; it must cover leadership vision, not just fit. This is the only document class exempt from the 1-page rule.
- **Word budget: 250-300 words** of body text (not counting LaTeX markup). This is the safe maximum. 350 words will overflow.
- **Always count**: opening paragraph + bullet list paragraph + closing paragraph = 3 blocks. Add a 4th only if the others are short.
- When adding company-specific content, trim other content to compensate rather than adding net length

### Line Spacing
- Add `\usepackage{setspace}` and `\setstretch{1.0}` if the letter is long and needs to fit on one page
- Use `\vspace{.5cm}` between major sections for readability (only if space permits)

### Bullet Lists
- Place `\begin{itemize}...\end{itemize}` **outside** a `\lettercontent{}` block (see "Known template pitfall" above), wrapped in the matching Raleway-Medium `\fontspec` so the bullet font matches the body
- 3-5 bullets is ideal
- Start each bullet with bold label or action verb
- Use `\textbf{Label:}` for category-style bullets

### LaTeX Special Characters
- Underscore: `\_`
- Ampersand: `\&`

### Non-English Cover Letters
- Same template structure, just write content in the posting's language
- Adjust date format to local convention
- Use the market's closing and salutation conventions:

| Market / language | Closing | "Dear Hiring Manager" equivalent |
|---|---|---|
| Finland (Finnish) | `Ystävällisin terveisin,` | `Hyvä rekrytoija,` (or the named person: `Hyvä [Etunimi Sukunimi],`) |
| Sweden (Swedish) | `Med vänliga hälsningar,` | `Hej,` / `Till rekryterande chef,` (Swedish convention is informal; a bare `Hej [Förnamn],` is normal) |
| Norway (Norwegian) | `Med vennlig hilsen,` | `Til ansettelseskomiteen,` / `Hei,` |
| UK (English) | `Yours sincerely,` (named addressee) / `Kind regards,` | `Dear Hiring Manager,` |
| US (English) | `Sincerely,` | `Dear Hiring Manager,` / `Dear Search Committee,` (US academic chair/faculty applications address the search committee, often c/o a named search consultant) |

The per-market choice is recorded in each market's `Cover-letter closing:` line in `.claude/skills/job-scraper/markets.md` — prefer that line when it differs from this table. Nordic letters written by an LLM in FI/SV/NO should get a native-speaker read before submission (see the verification checklist).

## UK NHS (Trac) applications: Supporting Information statement

NHS substantive posts (consultant, clinical director, SAS) on Trac-based portals (healthjobsuk.com and trust careers pages) are applied for through a **structured online form**, not a free CV upload. The scored free-text field is the **"Supporting Information" statement**, and shortlisting panels score it directly against the posting's **person specification** (a table of *essential* and *desirable* criteria, published with the job pack). For these applications, draft a supporting-information statement **instead of** a cover letter; produce a cover.cls letter only if the trust separately asks for one.

Drafting rules:

- **Get the person specification first.** It is in the job pack (a PDF or a tab on the advert). If the user has not provided it, ask — drafting without it means guessing the scoring rubric.
- **Mirror its structure.** Use the person spec's own criteria headings (e.g. Qualifications, Clinical Experience, Management & Leadership, Teaching, Audit & QI, Research) as the statement's headings, in the person spec's order — assessors score criterion by criterion, and making each criterion findable is most of the game.
- **Address every essential criterion** with named, concrete evidence (post, year, outcome — the same evidence base as the CV). An essential criterion with no evidence is normally an automatic shortlisting fail: if one genuinely cannot be evidenced, say so to the user rather than papering over it.
- **Cover desirable criteria where true**, briefly; never fabricate to hit one.
- **Length:** typically 1-2 pages / 500-1500 words unless the advert states a limit (some Trac forms cap characters — check the advert). The cover letter's 250-300-word budget does **not** apply.
- **Output:** plain text or minimal formatting (the Trac form is a web text field — LaTeX is not used). Save the draft as `cover_letters/supporting_info_<company>_<role>.md` so it is tracked and reviewable like any other application document.
- The drafter-reviewer loop, factual-accuracy rules, and verification checklist apply exactly as for cover letters (minus the PDF-compile items). UK spelling throughout (anaesthesia, anaesthetist).
- Tracker note: these applications go through the trust's Trac portal; record the person-spec mapping in the application notes so `/interview` can reuse it — interview panels ask along the same criteria.

## Checklist Before Finalizing
- [ ] No em-dashes (use commas or periods instead)
- [ ] No cliches or empty filler
- [ ] Every claim backed by specific example
- [ ] Forward-looking framing: focuses on tasks you'll solve, not just past duties
- [ ] Motivation section references this specific company's mission/values
- [ ] Company name and role are correct throughout
- [ ] Date is current
- [ ] Fits on one page
- [ ] Language matches the job posting language
- [ ] Salutation is appropriate (named person if possible)
- [ ] Headline is engaging and specific, not generic

## Submission Guidelines (Best Practice)
- Submit only the documents the employer requests
- Export as PDF to preserve formatting
- Name files clearly: "[Your Name] CV" and "[Your Name] Cover Letter"
- Follow all employer instructions regarding anonymity or specific materials
