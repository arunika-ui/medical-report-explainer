# Report Explainer

**Upload a blood test report and understand every value in plain language.**

**Live website: https://medical-report-explainer-self.vercel.app**

Most people get their lab report as a page of numbers, short forms (SGPT, MCV, TSH) and red "H" and "L" marks,
and have to wait days to ask a doctor what it means. Report Explainer reads the report, finds each test, compares
your value with the lab's own normal range, and explains:

- **what each test measures**, in everyday words
- **whether your value is low, normal or high**, with a small bar showing where it sits
- **what a low or high result can be linked to** (general information, never a diagnosis)
- **which doctor to talk to and how soon**: a general physician first, and the specialist they may refer you to
- **questions to ask your doctor**, ready to copy
- an **urgent warning** when a value is far outside the safe range

The report is read **inside your browser**. The file is never uploaded to a server.

> This project gives general health information only. It does not diagnose and is not a substitute for a doctor.

## Features

| | |
| --- | --- |
| Upload | PDF from the lab, a photo of a printed report (JPG/PNG), or pasted text |
| Reading | PDF text layer with pdf.js (lines rebuilt from text positions); photos and scanned PDFs with OCR (tesseract.js) |
| Tests covered | 53 common tests: full blood count, sugar (fasting, PP, random, HbA1c), lipid profile, kidney, liver, thyroid, vitamin D, B12, iron studies, electrolytes, ESR, CRP |
| Ranges | Uses the range printed on **your** report; falls back to standard adult ranges (by sex) only if none is printed |
| Evidence | Every result shows the range used, where it came from, and the exact line it was read from |
| Correction | If a photo is misread, you can fix the text and explain again |
| Doctor guidance | General physician first, with urgency (soon / regular appointment / next check-up), then specialists by area |
| Print | Clean printable summary (Print / save as PDF) |
| AI summary (optional) | A short plain-English summary written by an LLM. Only test names, values and ranges are sent |

## Why it shows the evidence

The design follows a finding from human–AI interaction research in health care. Sivaraman et al. (CHI 2023)
studied 24 ICU clinicians using an AI treatment-recommendation tool and found that **explanations and evidence made
the AI more useful and increased confidence**, while people rarely accepted a recommendation as a whole: they
picked the parts they could check ("negotiation"). So this app does not give one verdict. Each flag shows the
value, the range and its source, and the original line, and the doctor guidance lists the exact results it is
based on, so the user (and their doctor) can check every point.

## Tech stack

- React 18 + TypeScript, built with Vite
- pdf.js (`pdfjs-dist`) for PDFs, tesseract.js for photos
- Vitest for tests
- Optional Vercel serverless function (`api/summary.js`) for the AI summary

## Project structure

```
src/
  App.tsx            Page layout: upload, summary, doctor guidance, questions, results by panel
  RangeBar.tsx       Bar showing the value against the normal range
  lib/tests.ts       Knowledge base: 53 tests with names, ranges, explanations and doctor type
  lib/parser.ts      Finds tests, values, units and printed ranges in the report text
  lib/advice.ts      Doctor guidance, urgency and questions to ask
  lib/extract.ts     PDF / image / text → plain text, all in the browser
  lib/sample.ts      Made-up sample report (not real data)
  lib/parser.test.ts Tests
api/summary.js       Optional AI summary (needs OPENAI_API_KEY)
```

## How it works

1. **Read the file.** PDFs are read with pdf.js; text pieces on the same printed line are joined back into a line.
   Photos and scanned PDFs go through OCR.
2. **Find the tests.** Each line is matched against the names and short forms of 53 tests (for example
   "SGPT", "S.G.P.T." and "ALT" are the same test). The earliest, longest match wins, so "HbA1c" is never read as
   "Hemoglobin" and "VLDL" is never read as "LDL".
3. **Read the value and range.** The first number after the test name is the value (Indian digit grouping like
   2,45,000 is handled). A range printed on the line (`12.0 - 15.0`, `< 200`, `Upto 40`, `> 50`) is used when present.
4. **Judge it.** Low / normal / high against that range. With standard ranges, borderline zones are used where
   medicine defines them (for example fasting sugar 100–125 = prediabetes). Values beyond critical limits
   (for example potassium above 6, hemoglobin below 7) trigger an urgent warning.
5. **Explain and guide.** Each test has a plain-language explanation, what low or high can be linked to, general
   tips, and the doctor who usually handles it.

## Run it locally

```bash
npm install
npm run dev        # open http://localhost:5173
npm test           # run the parser tests
npm run build      # production build in dist/
```

## Deploy

1. Import this repository on [vercel.com](https://vercel.com) (framework: Vite). No settings are needed.
2. Optional: to switch on the AI summary, add `OPENAI_API_KEY` in **Project → Settings → Environment Variables**
   and redeploy. Without it, everything else works and the button explains that the summary is off.

## Privacy

- The report file is processed only in the browser.
- The optional AI summary sends only test names, values, units and ranges. No name, age, file or lab details.
- No accounts, no database, no tracking.

## Limitations

- Explanations are general and written for adults; they are not tailored to children, pregnancy or existing conditions.
- Unusual report layouts or blurry photos can be misread. The app shows the text it read so it can be corrected.
- Tests outside the 53 covered are listed as "not matched" and not explained.

## Reference

V. Sivaraman, L. A. Bukowski, J. Levin, J. M. Kahn and A. Perer. *Ignore, Trust, or Negotiate: Understanding Clinician
Acceptance of AI-Based Treatment Recommendations in Health Care.* CHI 2023. https://doi.org/10.1145/3544548.3581075

## Author

Arunika Jain, Manipal University Jaipur. Built with help from AI tools (Anthropic Claude) for code and writing.
