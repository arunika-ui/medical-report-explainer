// Builds the "what to do next" part of the summary from the parsed results.
// It never prescribes treatment. It points to the kind of doctor to see, how soon,
// and questions worth asking, and always shows which results each point is based on.

import { LabResult } from "./parser";
import { Panel, PANEL_ORDER } from "./tests";

export type Urgency = "soon" | "routine" | "checkup";

export interface DoctorAdvice {
  doctor: string;
  urgency: Urgency;
  because: LabResult[];
}

export const URGENCY_TEXT: Record<Urgency, string> = {
  soon: "Contact a doctor soon (within a day or two)",
  routine: "Book a regular appointment",
  checkup: "Mention it at your next check-up",
};

const isOut = (r: LabResult) => r.status === "low" || r.status === "high";
const isBorder = (r: LabResult) => r.status === "borderline-low" || r.status === "borderline-high";

export function statusWord(r: LabResult): string {
  return { low: "low", "borderline-low": "slightly low", normal: "normal", "borderline-high": "slightly high", high: "high" }[r.status];
}

// The specialist a general physician may refer you to, by area. Electrolytes, vitamins and
// inflammation markers are usually handled by the general physician alone.
const SPECIALIST: Partial<Record<Panel, { who: string; area: string }>> = {
  "Blood count": { who: "Hematologist", area: "blood disorders" },
  "Blood sugar": { who: "Diabetologist / endocrinologist", area: "diabetes and hormones" },
  "Cholesterol (lipids)": { who: "Cardiologist", area: "heart health" },
  Kidney: { who: "Nephrologist", area: "kidneys" },
  Liver: { who: "Gastroenterologist / hepatologist", area: "liver and digestion" },
  Thyroid: { who: "Endocrinologist", area: "thyroid and hormones" },
};

const rank: Record<Urgency, number> = { soon: 0, routine: 1, checkup: 2 };
const urgencyOf = (r: LabResult): Urgency => (r.critical ? "soon" : isOut(r) ? "routine" : "checkup");

/**
 * First step is always a general physician (with the most urgent level among flagged results).
 * Then the specialists they may refer you to, one per area with values outside range.
 */
export function doctorAdvice(results: LabResult[]): DoctorAdvice[] {
  const flagged = results.filter((r) => r.status !== "normal" || r.critical);
  if (!flagged.length) return [];
  const gp: DoctorAdvice = {
    doctor: "General physician (family doctor)",
    urgency: flagged.map(urgencyOf).sort((a, b) => rank[a] - rank[b])[0],
    because: flagged,
  };
  const specialists = new Map<string, DoctorAdvice>();
  for (const r of flagged) {
    const s = SPECIALIST[r.test.panel];
    if (!s || !(isOut(r) || r.critical)) continue;
    const cur = specialists.get(s.who);
    if (cur) cur.because.push(r);
    else specialists.set(s.who, { doctor: `${s.who} — if your doctor wants a specialist view on ${s.area}`, urgency: "checkup", because: [r] });
  }
  return [gp, ...[...specialists.values()].sort((a, b) => b.because.length - a.because.length)];
}

// Follow-up tests a doctor commonly considers, keyed by test id and direction.
const FOLLOW_UP: Record<string, { low?: string; high?: string }> = {
  hb: { low: "iron studies (ferritin), vitamin B12 and folate" },
  mcv: { low: "iron studies (ferritin) or a thalassemia screen", high: "vitamin B12, folate and thyroid tests" },
  plt: { low: "a repeat platelet count, and a dengue test if you have fever" },
  wbc: { high: "a repeat count after the infection settles" },
  fbs: { high: "HbA1c (3-month sugar average)" },
  ppbs: { high: "HbA1c (3-month sugar average)" },
  rbs: { high: "fasting sugar and HbA1c" },
  hba1c: { high: "a repeat HbA1c in 3 months and a kidney and eye check" },
  ldl: { high: "a heart-risk assessment (blood pressure, family history, smoking)" },
  tc: { high: "a full lipid profile if not already done" },
  creat: { high: "eGFR and a urine test for protein" },
  urea: { high: "creatinine and a repeat test after drinking enough water" },
  alt: { high: "a liver ultrasound and hepatitis B/C tests" },
  ast: { high: "a liver ultrasound" },
  tbil: { high: "direct bilirubin and liver enzymes" },
  tsh: { low: "Free T4 and T3", high: "Free T4 and thyroid antibodies (anti-TPO)" },
  vitd: { low: "a repeat test after 2–3 months of treatment" },
  b12: { low: "a repeat test after treatment" },
  ferritin: { low: "checking for a cause of iron loss" },
  tsat: { low: "ferritin and checking for a cause of iron loss" },
  iron: { low: "ferritin and transferrin saturation" },
};

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** Questions the user can take to their doctor: one per area, then follow-up tests worth asking about. */
export function doctorQuestions(results: LabResult[]): string[] {
  const qs: string[] = [];
  const follow: string[] = [];
  for (const panel of PANEL_ORDER) {
    const flagged = results.filter((r) => r.test.panel === panel && r.status !== "normal");
    if (!flagged.length) continue;
    const items = flagged.map((r) => `${r.test.name} is ${statusWord(r)} (${fmt(r.value)} ${r.unitText})`);
    qs.push(`In my ${panel.toLowerCase()} results, ${list(items)}. What could be causing this, and does it need treatment or just a repeat test?`);
    for (const r of flagged) {
      const f = FOLLOW_UP[r.test.id]?.[r.status.includes("low") ? "low" : "high"];
      if (f) follow.push(f);
    }
  }
  const uniq = [...new Set(follow)];
  if (uniq.length) qs.push(`Do I need any further tests, such as ${list(uniq.slice(0, 4))}?`);
  if (results.some(isOut) || results.some(isBorder)) {
    qs.push("Could any of my current medicines or supplements be affecting these results?");
    qs.push("When should I repeat these tests?");
  }
  return [...new Set(qs)];
}

export function fmt(v: number): string {
  if (v >= 1000) return v.toLocaleString("en-IN");
  return String(Math.round(v * 100) / 100);
}

export function counts(results: LabResult[]) {
  return {
    normal: results.filter((r) => r.status === "normal").length,
    borderline: results.filter(isBorder).length,
    out: results.filter(isOut).length,
    critical: results.filter((r) => r.critical).length,
  };
}
