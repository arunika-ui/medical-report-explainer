# Report Explainer

**Upload a blood test report and understand every value in plain language.**

**Live website: https://medical-report-explainer-self.vercel.app**

Most people get their lab report as a page of numbers, short forms (SGPT, MCV, TSH) and red "H" and "L" marks.
Report Explainer reads the report and gives four things, in this order:

1. **Your test results**: every test with your value, the lab's own normal range, a low/normal/high flag and a
   plain-language explanation.
2. **What your results point to**: deficiencies and problems found from patterns in the results (for example low
   iron from hemoglobin, MCV, iron and transferrin saturation together), each with the exact results it is based on.
3. **Your recommendations**: a few questions about diet and habits (vegetarian or not, tea with meals, sunlight,
   dairy, periods, supplements ...) feed a recommendation model that suggests foods from the USDA food database that
   fit the person's diet, with the amount per serving and % of daily need, plus habit changes, follow-up tests and
   the kind of doctor to see.
4. **Doctors near you**: clinics, hospitals and specialists near the user's location or city, from OpenStreetMap.

The report is read **inside your browser**. The file is never uploaded to a server.

> This project gives general health information only. It does not diagnose and is not a substitute for a doctor.

## Features

| | |
| --- | --- |
| Upload | PDF from the lab, a photo of a printed report (JPG/PNG), or pasted text |
| Reading | PDF text layer with pdf.js (lines rebuilt from text positions); photos and scanned PDFs with OCR (tesseract.js) |
| Tests covered | 54 common tests: full blood count, sugar, lipid profile, kidney, liver, thyroid, prolactin, vitamin D, B12, iron studies, electrolytes, ESR, CRP |
| Ranges | Uses the range printed on **your** report; falls back to standard adult ranges (by sex) only if none is printed |
| Findings | Iron, B12, vitamin D, calcium and protein deficiency; high sugar, cholesterol, thyroid, prolactin, liver, kidney and uric acid |
| Questions | Only the questions that matter for the findings (diet, dairy, tea with meals, vitamin C, sunlight, sweets, fried food, exercise, periods, pregnancy, supplements, symptoms) |
| Food data | 65 everyday foods with nutrients per serving from **USDA FoodData Central** (public domain), filtered by diet |
| Daily needs | NIH Office of Dietary Supplements values, with iron × 1.8 for vegetarians |
| Doctors near you | OpenStreetMap (Nominatim search around the person); matching specialists first, plus Google Maps search links |
| AI meal plan (optional) | A one-day Indian meal plan written by an LLM from the findings and answers (needs `OPENAI_API_KEY`) |
| Evidence | Every flag and finding shows the results it came from |
| Print | Clean printable copy (Print / save as PDF) |

## The recommendation model

`src/lib/model.ts` takes the parsed results, sex and answers and returns a list of findings. It is a transparent,
rule-based model: each rule is a published clinical pattern, so every recommendation can be traced to a result or
an answer (there is no labelled dataset of reports and outcomes to train a statistical model on, and a black box
would be hard to trust for health advice). For example:

- **Low iron** is *likely* when iron, ferritin or transferrin saturation is low, or when hemoglobin is low together
  with small red cells (low MCV/MCH); *possible* when only two red-cell values are off.
- **B12** is *possible* even inside the range when the value is in the bottom 10% of it, or when red cells are large.
- **Vitamin D** below 20 ng/mL is a deficiency, 20–29 is insufficient.

For each finding it ranks the foods in the USDA table by that nutrient per serving, keeps only foods that fit the
diet, and shows the % of daily need. Answers switch habit advice on and off (for example the "tea with meals" tip
only appears if the person drinks tea with meals). It never suggests medicines or doses.

## Why it shows the evidence

The design follows a finding from human–AI interaction research in health care. Sivaraman et al. (CHI 2023)
studied 24 ICU clinicians using an AI treatment-recommendation tool and found that **explanations and evidence made
the AI more useful and increased confidence**, while people rarely accepted a recommendation as a whole: they
picked the parts they could check ("negotiation"). So this app does not give one verdict. Each flag shows the
value, the range and its source, and the original line, and every finding and recommendation lists the exact results it is
based on, so the user (and their doctor) can check every point.

## Tech stack

- React 18 + TypeScript, built with Vite
- pdf.js (`pdfjs-dist`) for PDFs, tesseract.js for photos
- Vitest for tests
- OpenStreetMap (Nominatim) for doctors near you
- Optional Vercel serverless function (`api/plan.js`) for the AI meal plan

## Project structure

```
src/
  App.tsx            Page layout: results, findings, questions, recommendations, doctors
  RangeBar.tsx       Bar showing the value against the normal range
  lib/tests.ts       Knowledge base: 54 tests with names, ranges, explanations and doctor type
  lib/parser.ts      Finds tests, values, units and printed ranges in the report text
  lib/advice.ts      Formatting helpers (and the earlier doctor-guidance rules)
  lib/extract.ts     PDF / image / text → plain text, all in the browser
  lib/sample.ts      Made-up sample report (not real data)
  lib/model.ts       Recommendation model: findings, foods, habits, tests, doctor type
  lib/doctors.ts     Nearby doctors from OpenStreetMap
  data/foods.json    65 foods with nutrients per serving (USDA FoodData Central)
  Questions.tsx      Diet and lifestyle questions
  Doctors.tsx        Doctors near you
  AiPlan.tsx         Optional AI meal plan
  lib/*.test.ts      Tests
api/plan.js          Optional AI meal plan (needs OPENAI_API_KEY)
scripts/build_foods.py  Rebuilds data/foods.json from the USDA download
```

## How it works

1. **Read the file.** PDFs are read with pdf.js; text pieces on the same printed line are joined back into a line.
   Photos and scanned PDFs go through OCR.
2. **Find the tests.** Each line is matched against the names and short forms of 54 tests (for example
   "SGPT", "S.G.P.T." and "ALT" are the same test). The earliest, longest match wins, so "HbA1c" is never read as
   "Hemoglobin" and "VLDL" is never read as "LDL".
3. **Read the value and range.** The first number after the test name is the value (Indian digit grouping like
   2,45,000 is handled). A range printed on the line (`12.0 - 15.0`, `< 200`, `Upto 40`, `> 50`) is used when present.
4. **Judge it.** Low / normal / high against that range. With standard ranges, borderline zones are used where
   medicine defines them (for example fasting sugar 100–125 = prediabetes). Values beyond critical limits
   (for example potassium above 6, hemoglobin below 7) trigger an urgent warning.
5. **Explain.** Each test has a plain-language explanation of what it measures and what low or high can be linked to.
6. **Recommend.** The model in `src/lib/model.ts` turns the results and the answers into findings and
   recommendations (see "The recommendation model" above).

## Run it locally

```bash
npm install
npm run dev        # open http://localhost:5173
npm test           # run the tests (parser and model)
npm run build      # production build in dist/
```

## Deploy

1. Import this repository on [vercel.com](https://vercel.com) (framework: Vite). No settings are needed.
2. Optional: to switch on the AI meal plan, add `OPENAI_API_KEY` in **Project → Settings → Environment Variables**
   and redeploy. Without it, everything else works and the button explains that the plan is off.

## Privacy

- The report file is processed only in the browser.
- The optional AI meal plan sends only the findings, food names and answers. No name, file or lab details.
- The doctor search sends the location (or typed place) to OpenStreetMap only when the user presses the button.
- No accounts, no database, no tracking.

## Limitations

- Explanations are general and written for adults; they are not tailored to children, pregnancy or existing conditions.
- Unusual report layouts or blurry photos can be misread. The app shows the text it read so it can be corrected.
- Tests outside the 54 covered are listed as "not matched" and not explained.
- Doctor listings depend on OpenStreetMap coverage, which is patchy in some areas; Google Maps links are given as a fallback.
- Food values are from the USDA database; Indian dishes are matched to the closest USDA food.

## References

- U.S. Department of Agriculture, Agricultural Research Service. FoodData Central, SR Legacy (2018). https://fdc.nal.usda.gov
- NIH Office of Dietary Supplements, fact sheets for health professionals (iron, vitamin B12, vitamin D, calcium, folate). https://ods.od.nih.gov
- OpenStreetMap contributors. https://www.openstreetmap.org/copyright
- V. Sivaraman, L. A. Bukowski, J. Levin, J. M. Kahn and A. Perer. *Ignore, Trust, or Negotiate: Understanding Clinician
Acceptance of AI-Based Treatment Recommendations in Health Care.* CHI 2023. https://doi.org/10.1145/3544548.3581075

## Author

Arunika Jain, Manipal University Jaipur. Built with help from AI tools (Anthropic Claude) for code and writing.
