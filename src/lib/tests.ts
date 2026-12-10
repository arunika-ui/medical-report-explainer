// Knowledge base of common blood tests.
// Ranges are typical adult reference ranges. Labs differ, so when a report prints its own
// range we always use that one instead. Explanations are general information, not a diagnosis.

export type Sex = "female" | "male";
export type Panel =
  | "Blood count"
  | "Blood sugar"
  | "Cholesterol (lipids)"
  | "Kidney"
  | "Liver"
  | "Thyroid"
  | "Hormones"
  | "Vitamins and iron"
  | "Salts (electrolytes)"
  | "Inflammation";

export interface Range {
  low?: number;
  high?: number;
}

export interface TestInfo {
  id: string;
  name: string;
  panel: Panel;
  aliases: RegExp[];
  unit: string;
  range: Range | Record<Sex, Range>;
  /** values between range.high and borderHigh are called "borderline high" */
  borderHigh?: number;
  /** values between borderLow and range.low are called "borderline low" */
  borderLow?: number;
  /** values beyond these need prompt medical attention */
  critical?: Range;
  /** how to bring a printed value to the default unit when the report has no range (e.g. 7.2 thousand -> 7200) */
  scale?: (v: number) => number;
  what: string;
  low?: string;
  high?: string;
  doctor: string;
  tips?: { low?: string; high?: string };
}

const r = (low?: number, high?: number): Range => ({ low, high });

export const TESTS: TestInfo[] = [
  // ---------------- Blood count
  {
    id: "hb", name: "Hemoglobin", panel: "Blood count", unit: "g/dL",
    aliases: [/\bha?emoglobin\b(?!\s*a1c)/i, /^\s*hb\b(?!\s*a1c)/i, /^\s*hgb\b/i],
    range: { female: r(12, 15), male: r(13, 17) }, borderLow: 11, critical: r(7, 20),
    what: "The protein in red blood cells that carries oxygen around the body.",
    low: "Low hemoglobin is called anaemia. Common reasons are low iron, low vitamin B12 or folate, blood loss (for example heavy periods) or a long-term illness. It can cause tiredness, breathlessness and pale skin.",
    high: "High hemoglobin can happen with dehydration, smoking, living at high altitude, or less commonly a bone-marrow condition.",
    doctor: "General physician (and a hematologist if it stays abnormal)",
    tips: { low: "Iron-rich foods (green leafy vegetables, lentils, jaggery, eggs, meat) with vitamin C help absorption. Don't start iron tablets without a doctor's advice.", high: "Drink enough water and avoid smoking." },
  },
  {
    id: "rbc", name: "RBC count", panel: "Blood count", unit: "million/µL",
    aliases: [/\b(total\s+)?r\.?b\.?c\.?\s*(count)?\b/i, /\bred\s+blood\s+cell(s)?(\s+count)?\b/i, /\berythrocyte(s)?(\s+count)?\b/i],
    range: { female: r(3.8, 4.8), male: r(4.5, 5.5) },
    what: "The number of red blood cells, which carry oxygen.",
    low: "Usually goes along with low hemoglobin (anaemia).",
    high: "Can be seen with dehydration, smoking, or some lung, heart or bone-marrow conditions.",
    doctor: "General physician",
  },
  {
    id: "hct", name: "Hematocrit (PCV)", panel: "Blood count", unit: "%",
    aliases: [/\bha?ematocrit\b/i, /\bp\.?c\.?v\.?\b/i, /\bpacked\s+cell\s+volume\b/i, /^\s*hct\b/i],
    range: { female: r(36, 46), male: r(40, 50) },
    what: "The share of your blood made up of red blood cells.",
    low: "Usually matches low hemoglobin (anaemia).",
    high: "Often due to dehydration; sometimes seen in smokers or with lung or bone-marrow conditions.",
    doctor: "General physician",
  },
  {
    id: "mcv", name: "MCV", panel: "Blood count", unit: "fL",
    aliases: [/\bm\.?c\.?v\.?\b/i, /\bmean\s+corpuscular\s+volume\b/i],
    range: r(83, 101),
    what: "The average size of your red blood cells.",
    low: "Small red cells are most often due to low iron, or an inherited trait such as thalassemia.",
    high: "Large red cells are often due to low vitamin B12 or folate, alcohol, thyroid or liver problems.",
    doctor: "General physician",
  },
  {
    id: "mch", name: "MCH", panel: "Blood count", unit: "pg",
    aliases: [/\bm\.?c\.?h\.?\b(?!\s*c)/i, /\bmean\s+corpuscular\s+ha?emoglobin\b(?!\s+conc)/i],
    range: r(27, 32),
    what: "The average amount of hemoglobin in each red blood cell.",
    low: "Often seen with low iron.",
    high: "Often seen with low vitamin B12 or folate.",
    doctor: "General physician",
  },
  {
    id: "mchc", name: "MCHC", panel: "Blood count", unit: "g/dL",
    aliases: [/\bm\.?c\.?h\.?c\.?\b/i, /\bmean\s+corpuscular\s+ha?emoglobin\s+conc/i],
    range: r(31.5, 34.5),
    what: "How concentrated the hemoglobin is inside red blood cells.",
    low: "Often seen with low iron.",
    high: "Uncommon; can be a lab effect or a rare red-cell condition.",
    doctor: "General physician",
  },
  {
    id: "rdw", name: "RDW", panel: "Blood count", unit: "%",
    aliases: [/\br\.?d\.?w\.?(\s*-?\s*cv)?\b/i, /\bred\s+cell\s+distribution\s+width\b/i],
    range: r(11.6, 14),
    what: "How much your red blood cells vary in size.",
    high: "A mix of cell sizes often appears early in iron, B12 or folate deficiency.",
    doctor: "General physician",
  },
  {
    id: "wbc", name: "WBC count (TLC)", panel: "Blood count", unit: "/µL",
    aliases: [/\bw\.?b\.?c\.?(\s*count)?\b/i, /\bt\.?l\.?c\.?\b/i, /\btotal\s+(leu[ck]ocyte|wbc)\s+count\b/i, /\bwhite\s+blood\s+cell(s)?(\s+count)?\b/i, /\bleu[ck]ocyte(s)?(\s+count)?\b/i],
    range: r(4000, 11000), critical: r(2000, 30000),
    scale: (v) => (v < 100 ? v * 1000 : v),
    what: "White blood cells fight infection.",
    low: "Can follow a viral infection, some medicines, or less commonly a bone-marrow or immune problem.",
    high: "Most often a sign of infection or inflammation; also seen with stress, steroids or smoking.",
    doctor: "General physician",
  },
  {
    id: "neut", name: "Neutrophils", panel: "Blood count", unit: "%",
    aliases: [/(?<!absolute\s{1,3})\bneutrophil(s)?\b(?!\s*abs)/i, /\bpolymorphs\b/i],
    range: r(40, 80),
    what: "The most common white blood cell; it fights bacterial infections.",
    low: "Can happen after viral infections or with some medicines.",
    high: "Often points to a bacterial infection or inflammation.",
    doctor: "General physician",
  },
  {
    id: "lymph", name: "Lymphocytes", panel: "Blood count", unit: "%",
    aliases: [/(?<!absolute\s{1,3})\blymphocyte(s)?\b(?!\s*abs)/i],
    range: r(20, 40),
    what: "White blood cells that fight viruses and make antibodies.",
    low: "Can happen with stress, steroids or some infections.",
    high: "Often seen during or after a viral infection.",
    doctor: "General physician",
  },
  {
    id: "mono", name: "Monocytes", panel: "Blood count", unit: "%",
    aliases: [/(?<!absolute\s{1,3})\bmonocyte(s)?\b(?!\s*abs)/i],
    range: r(2, 10),
    what: "White blood cells that clean up germs and damaged cells.",
    high: "Can be seen while recovering from an infection or with long-term inflammation.",
    doctor: "General physician",
  },
  {
    id: "eos", name: "Eosinophils", panel: "Blood count", unit: "%",
    aliases: [/(?<!absolute\s{1,3})\beosinophil(s)?\b(?!\s*abs)/i],
    range: r(1, 6),
    what: "White blood cells involved in allergies and fighting parasites.",
    high: "Common with allergies, asthma, eczema or worm infections.",
    doctor: "General physician",
  },
  {
    id: "baso", name: "Basophils", panel: "Blood count", unit: "%",
    aliases: [/(?<!absolute\s{1,3})\bbasophil(s)?\b(?!\s*abs)/i],
    range: r(0, 2),
    what: "A rare white blood cell involved in allergic reactions.",
    high: "Can be seen with allergies; rarely, a bone-marrow condition.",
    doctor: "General physician",
  },
  {
    id: "plt", name: "Platelet count", panel: "Blood count", unit: "/µL",
    aliases: [/\bplatelet(s)?(\s+count)?\b/i, /^\s*plt\b/i, /\bthrombocyte(s)?\b/i],
    range: r(150000, 410000), critical: r(50000, 1000000),
    scale: (v) => (v < 10 ? v * 100000 : v < 1000 ? v * 1000 : v),
    what: "Platelets help your blood clot and stop bleeding.",
    low: "Can happen with viral fevers such as dengue, some medicines, or liver and bone-marrow problems. Very low platelets raise the risk of bleeding.",
    high: "Often a reaction to infection, inflammation or low iron.",
    doctor: "General physician (and a hematologist if it stays abnormal)",
  },
  {
    id: "esr", name: "ESR", panel: "Inflammation", unit: "mm/hr",
    aliases: [/\be\.?s\.?r\.?\b/i, /\berythrocyte\s+sedimentation\s+rate\b/i],
    range: { female: r(0, 20), male: r(0, 15) },
    what: "A general marker of inflammation in the body. It does not say where the inflammation is.",
    high: "Can rise with infections, arthritis, anaemia, pregnancy and ageing. On its own it is not specific.",
    doctor: "General physician",
  },
  {
    id: "crp", name: "CRP", panel: "Inflammation", unit: "mg/L",
    aliases: [/\bc\.?r\.?p\.?\b/i, /\bc[\s-]?reactive\s+protein\b/i],
    range: r(0, 5),
    what: "A protein the liver makes when there is inflammation or infection.",
    high: "Usually a sign of infection or inflammation somewhere in the body.",
    doctor: "General physician",
  },

  // ---------------- Sugar
  {
    id: "fbs", name: "Fasting blood sugar", panel: "Blood sugar", unit: "mg/dL",
    aliases: [/\bfasting\s+(blood\s+|plasma\s+)?(sugar|glucose)\b/i, /\b(glucose|sugar)[\s,(-]*fasting\b/i, /\bf\.?b\.?s\.?\b/i, /\bfpg\b/i],
    range: r(70, 99), borderHigh: 125, critical: r(50, 400),
    what: "Your blood sugar after not eating for 8–12 hours.",
    low: "Low sugar can cause shakiness, sweating and dizziness. It can happen with skipped meals or some diabetes medicines.",
    high: "100–125 mg/dL is called prediabetes. 126 or more on two separate tests suggests diabetes.",
    doctor: "General physician or diabetologist / endocrinologist",
    tips: { high: "Regular exercise, fewer sugary drinks and refined carbs, and keeping a healthy weight all help bring sugar down." },
  },
  {
    id: "ppbs", name: "Post-meal blood sugar (PP)", panel: "Blood sugar", unit: "mg/dL",
    aliases: [/\bpost\s*[-\s]?prandial\b/i, /\bp\.?p\.?b\.?s\.?\b/i, /\b(glucose|sugar)[\s,(-]*(pp|post)/i],
    range: r(70, 139), borderHigh: 199, critical: r(50, 400),
    what: "Your blood sugar about 2 hours after a meal.",
    high: "140–199 mg/dL suggests prediabetes; 200 or more suggests diabetes.",
    doctor: "General physician or diabetologist / endocrinologist",
    tips: { high: "A short walk after meals and smaller portions of rice, bread and sweets help." },
  },
  {
    id: "rbs", name: "Random blood sugar", panel: "Blood sugar", unit: "mg/dL",
    aliases: [/\brandom\s+(blood\s+|plasma\s+)?(sugar|glucose)\b/i, /\br\.?b\.?s\.?\b/i],
    range: r(70, 140), borderHigh: 199, critical: r(50, 400),
    what: "Your blood sugar at any time of day, whatever you last ate.",
    high: "200 mg/dL or more with symptoms such as thirst and frequent urination suggests diabetes.",
    doctor: "General physician",
  },
  {
    id: "hba1c", name: "HbA1c", panel: "Blood sugar", unit: "%",
    aliases: [/\bhb\s*a1c\b/i, /\bglyco?sylated\s+ha?emoglobin\b/i, /\bglycated\s+ha?emoglobin\b/i, /\ba1c\b/i],
    range: r(4, 5.6), borderHigh: 6.4,
    what: "Your average blood sugar over the last 2–3 months.",
    high: "5.7–6.4% is prediabetes. 6.5% or more suggests diabetes.",
    doctor: "General physician or diabetologist / endocrinologist",
    tips: { high: "Daily activity, a balanced diet and weight control can lower HbA1c over a few months." },
  },

  // ---------------- Lipids
  {
    id: "tc", name: "Total cholesterol", panel: "Cholesterol (lipids)", unit: "mg/dL",
    aliases: [/^(?!.*\b(?:v?ldl|hdl)\b)(?!.*\bratio\b).*?\b((total\s+|serum\s+)?cholesterol)\b/i],
    range: r(0, 199), borderHigh: 239,
    what: "All the cholesterol in your blood, good and bad together.",
    high: "200–239 mg/dL is borderline high; 240 or more is high and raises the long-term risk of heart disease.",
    doctor: "General physician (a cardiologist if you also have other heart risks)",
    tips: { high: "Cut down on fried food and ghee/butter, add more fibre (oats, fruit, vegetables), and exercise regularly." },
  },
  {
    id: "ldl", name: "LDL cholesterol (bad)", panel: "Cholesterol (lipids)", unit: "mg/dL",
    aliases: [/\bl\.?d\.?l\.?\b(?!\s*[/:]\s*hdl)(?!.*\bratio\b)/i, /\blow\s+density\s+lipoprotein\b/i],
    range: r(0, 129), borderHigh: 159,
    what: "The 'bad' cholesterol that can build up in blood vessels.",
    high: "130–159 mg/dL is borderline high; 160 or more is high. Higher LDL raises the risk of heart attack and stroke over time.",
    doctor: "General physician (a cardiologist if you also have other heart risks)",
    tips: { high: "Less saturated fat and fried food, more fibre and regular exercise lower LDL." },
  },
  {
    id: "hdl", name: "HDL cholesterol (good)", panel: "Cholesterol (lipids)", unit: "mg/dL",
    aliases: [/(?<!non[\s-]?)\bh\.?d\.?l\.?\b(?!\s*ratio)(?!.*\bratio\b)/i, /\bhigh\s+density\s+lipoprotein\b/i],
    range: { female: r(50), male: r(40) },
    what: "The 'good' cholesterol that helps clear extra cholesterol. Higher is better.",
    low: "Low HDL raises heart risk. It is common with little exercise, smoking and excess weight.",
    doctor: "General physician",
    tips: { low: "Regular exercise, stopping smoking and healthy fats (nuts, seeds) can raise HDL." },
  },
  {
    id: "tg", name: "Triglycerides", panel: "Cholesterol (lipids)", unit: "mg/dL",
    aliases: [/\btriglyceride(s)?\b/i, /^\s*tg\b/i],
    range: r(0, 149), borderHigh: 199,
    what: "A type of fat in the blood that rises with sugar, refined carbs and alcohol.",
    high: "150–199 mg/dL is borderline high; 200 or more is high. Very high levels can also affect the pancreas.",
    doctor: "General physician",
    tips: { high: "Cut down on sugar, sweets, white rice/bread and alcohol, and exercise regularly." },
  },
  {
    id: "vldl", name: "VLDL cholesterol", panel: "Cholesterol (lipids)", unit: "mg/dL",
    aliases: [/\bv\.?l\.?d\.?l\.?\b/i, /\bvery\s+low\s+density\b/i],
    range: r(5, 40),
    what: "A carrier of triglycerides in the blood; it moves up and down with triglycerides.",
    high: "Usually high when triglycerides are high.",
    doctor: "General physician",
  },
  {
    id: "nonhdl", name: "Non-HDL cholesterol", panel: "Cholesterol (lipids)", unit: "mg/dL",
    aliases: [/\bnon[\s-]*hdl(\s+cholesterol)?\b/i],
    range: r(0, 129), borderHigh: 159,
    what: "All the cholesterol except the good HDL kind. It adds up the cholesterol types that can block blood vessels.",
    high: "130–159 mg/dL is borderline high; higher values raise long-term heart risk.",
    doctor: "General physician",
    tips: { high: "Less fried food and sugar, more fibre and regular exercise help." },
  },

  // ---------------- Kidney
  {
    id: "creat", name: "Creatinine", panel: "Kidney", unit: "mg/dL",
    aliases: [/\b(serum\s+)?creatinine\b(?!\s*(clearance|ratio))/i],
    range: { female: r(0.6, 1.1), male: r(0.7, 1.3) }, critical: r(undefined, 4),
    what: "A waste product cleared by the kidneys. It shows how well your kidneys filter blood.",
    low: "Usually not a concern; often seen with low muscle mass.",
    high: "Can mean the kidneys are not filtering as well as they should. Dehydration, some painkillers and high-protein diets can also raise it.",
    doctor: "General physician (a nephrologist if it stays high)",
    tips: { high: "Drink enough water and avoid regular painkillers like ibuprofen unless a doctor says so." },
  },
  {
    id: "urea", name: "Blood urea", panel: "Kidney", unit: "mg/dL",
    aliases: [/\b(blood\s+|serum\s+)?urea\b(?!\s*nitrogen)/i],
    range: r(17, 43),
    what: "A waste product from protein breakdown, cleared by the kidneys.",
    low: "Usually not a concern; can be seen with a low-protein diet.",
    high: "Often due to dehydration or a high-protein diet; can also mean the kidneys need a closer look.",
    doctor: "General physician",
  },
  {
    id: "bun", name: "BUN (blood urea nitrogen)", panel: "Kidney", unit: "mg/dL",
    aliases: [/\bb\.?u\.?n\.?\b/i, /\burea\s+nitrogen\b/i],
    range: r(7, 20),
    what: "Another way of measuring urea, a waste product cleared by the kidneys.",
    high: "Often due to dehydration; can also point to reduced kidney function.",
    doctor: "General physician",
  },
  {
    id: "uric", name: "Uric acid", panel: "Kidney", unit: "mg/dL",
    aliases: [/\buric\s+acid\b/i],
    range: { female: r(2.6, 6), male: r(3.5, 7.2) },
    what: "A waste product from breaking down purines (found in red meat, seafood, alcohol).",
    high: "High uric acid can cause gout (painful joints) and kidney stones.",
    doctor: "General physician",
    tips: { high: "Drink more water, and cut down on red meat, seafood, alcohol and sugary drinks." },
  },

  // ---------------- Electrolytes
  {
    id: "na", name: "Sodium", panel: "Salts (electrolytes)", unit: "mmol/L",
    aliases: [/\b(serum\s+)?sodium\b/i, /^\s*na\+?\b/i],
    range: r(135, 145), critical: r(125, 155),
    what: "A salt that controls water balance and nerve signals.",
    low: "Can happen with vomiting, diarrhoea, drinking very large amounts of water, or some medicines.",
    high: "Usually a sign of dehydration.",
    doctor: "General physician",
  },
  {
    id: "k", name: "Potassium", panel: "Salts (electrolytes)", unit: "mmol/L",
    aliases: [/\b(serum\s+)?potassium\b/i, /^\s*k\+?\b(?!\s*[a-z])/i],
    range: r(3.5, 5.1), critical: r(3, 6),
    what: "A salt that keeps the heart and muscles working properly.",
    low: "Can happen with vomiting, diarrhoea or water tablets (diuretics). Can cause cramps and weakness.",
    high: "Can happen with kidney problems or some blood-pressure medicines. Very high potassium affects the heart rhythm.",
    doctor: "General physician",
  },
  {
    id: "cl", name: "Chloride", panel: "Salts (electrolytes)", unit: "mmol/L",
    aliases: [/\b(serum\s+)?chloride\b/i],
    range: r(98, 107),
    what: "A salt that works with sodium to balance fluids.",
    low: "Often goes with vomiting or low sodium.",
    high: "Often goes with dehydration or diarrhoea.",
    doctor: "General physician",
  },
  {
    id: "ca", name: "Calcium", panel: "Salts (electrolytes)", unit: "mg/dL",
    aliases: [/\b(serum\s+|total\s+)?calcium\b/i],
    range: r(8.6, 10.3),
    what: "Needed for bones, muscles, nerves and the heart.",
    low: "Can be due to low vitamin D, low albumin, or a parathyroid problem.",
    high: "Can be due to a parathyroid problem, too many supplements, or other conditions that need checking.",
    doctor: "General physician (an endocrinologist if it stays abnormal)",
  },
  {
    id: "phos", name: "Phosphorus", panel: "Salts (electrolytes)", unit: "mg/dL",
    aliases: [/\b(serum\s+|inorganic\s+)?phosph(or)?(us|ate)\b(?!\s*ase)/i],
    range: r(2.5, 4.5),
    what: "A mineral that works with calcium to build bones and teeth.",
    low: "Can be linked to low vitamin D, poor nutrition or some medicines.",
    high: "Can be linked to kidney problems or too much vitamin D.",
    doctor: "General physician",
  },

  // ---------------- Liver
  {
    id: "ast", name: "SGOT (AST)", panel: "Liver", unit: "U/L",
    aliases: [/\bs\.?g\.?o\.?t\.?\b/i, /\ba\.?s\.?t\.?\b/i, /\baspartate\s+(amino)?transferase\b/i],
    range: r(0, 40),
    what: "An enzyme found in the liver and muscles. It leaks into the blood when cells are irritated.",
    high: "Can be raised by fatty liver, alcohol, some medicines, hepatitis, or hard exercise.",
    doctor: "General physician (a gastroenterologist/hepatologist if it stays high)",
    tips: { high: "Avoid alcohol, keep a healthy weight, and tell your doctor about all medicines and supplements you take." },
  },
  {
    id: "alt", name: "SGPT (ALT)", panel: "Liver", unit: "U/L",
    aliases: [/\bs\.?g\.?p\.?t\.?\b/i, /\ba\.?l\.?t\.?\b/i, /\balanine\s+(amino)?transferase\b/i],
    range: r(0, 41),
    what: "An enzyme found mainly in the liver. It is the most liver-specific of the routine enzymes.",
    high: "Most often due to fatty liver, alcohol, some medicines or hepatitis.",
    doctor: "General physician (a gastroenterologist/hepatologist if it stays high)",
    tips: { high: "Avoid alcohol, cut down on sugar and fried food, and keep a healthy weight." },
  },
  {
    id: "alp", name: "Alkaline phosphatase (ALP)", panel: "Liver", unit: "U/L",
    aliases: [/\balkaline\s+phosphatase\b/i, /\ba\.?l\.?p\.?\b/i],
    range: r(44, 147),
    what: "An enzyme from the liver and bones.",
    high: "Can point to a blocked bile flow or a bone condition. It is normally higher in growing teenagers and in pregnancy.",
    doctor: "General physician",
  },
  {
    id: "ggt", name: "GGT", panel: "Liver", unit: "U/L",
    aliases: [/\bg\.?g\.?t\.?\b/i, /\bgamma[\s-]*glutamyl/i],
    range: r(0, 55),
    what: "A liver enzyme that is sensitive to alcohol and bile-flow problems.",
    high: "Often raised by alcohol, fatty liver or some medicines.",
    doctor: "General physician",
  },
  {
    id: "tbil", name: "Bilirubin (total)", panel: "Liver", unit: "mg/dL",
    aliases: [/\b(total\s+bilirubin|bilirubin[\s,(-]*total)\b/i, /^\s*(serum\s+)?bilirubin\s*$/i],
    range: r(0.3, 1.2),
    what: "A yellow pigment made when old red blood cells break down; the liver clears it.",
    high: "Can cause yellow eyes/skin (jaundice). Mild rises are common and harmless in Gilbert's syndrome; higher levels can point to liver or bile-duct problems.",
    doctor: "General physician",
  },
  {
    id: "dbil", name: "Bilirubin (direct)", panel: "Liver", unit: "mg/dL",
    aliases: [/\b(direct\s+bilirubin|bilirubin[\s,(-]*direct|conjugated\s+bilirubin)\b/i],
    range: r(0, 0.3),
    what: "The part of bilirubin the liver has already processed.",
    high: "Can point to a liver problem or a block in the bile ducts.",
    doctor: "General physician",
  },
  {
    id: "alb", name: "Albumin", panel: "Liver", unit: "g/dL",
    aliases: [/\b(serum\s+)?albumin\b(?!\s*[/:])(?!.*\bratio\b)/i],
    range: r(3.5, 5.2),
    what: "The main protein in blood, made by the liver.",
    low: "Can be due to poor nutrition, liver disease, kidney disease or long illness.",
    high: "Usually due to dehydration.",
    doctor: "General physician",
  },
  {
    id: "tprot", name: "Total protein", panel: "Liver", unit: "g/dL",
    aliases: [/\btotal\s+protein(s)?\b/i, /\bprotein[\s,(-]*total\b/i],
    range: r(6.4, 8.3),
    what: "All the proteins in your blood (albumin and globulins).",
    low: "Can be due to poor nutrition, liver or kidney disease.",
    high: "Can be due to dehydration or long-term inflammation.",
    doctor: "General physician",
  },

  // ---------------- Thyroid
  {
    id: "tsh", name: "TSH", panel: "Thyroid", unit: "µIU/mL",
    aliases: [/\bt\.?s\.?h\.?\b/i, /\bthyroid\s+stimulating\s+hormone\b/i],
    range: r(0.4, 4.5),
    what: "The brain's signal to the thyroid gland. It is the main screening test for thyroid problems.",
    low: "Low TSH often means the thyroid is overactive (hyperthyroidism): weight loss, fast heartbeat, feeling hot.",
    high: "High TSH often means the thyroid is underactive (hypothyroidism): tiredness, weight gain, feeling cold, hair fall.",
    doctor: "General physician or endocrinologist",
  },
  {
    id: "ft4", name: "Free T4", panel: "Thyroid", unit: "ng/dL",
    aliases: [/\bfree\s+t4\b/i, /\bft4\b/i, /\bfree\s+thyroxine\b/i],
    range: r(0.8, 1.8),
    what: "The active thyroid hormone circulating in your blood.",
    low: "Goes with an underactive thyroid.",
    high: "Goes with an overactive thyroid.",
    doctor: "General physician or endocrinologist",
  },
  {
    id: "t4", name: "T4 (total)", panel: "Thyroid", unit: "µg/dL",
    aliases: [/\b(total\s+)?t4\b(?!\s*free)/i, /\b(total\s+)?thyroxine\b/i],
    range: r(5.1, 14.1),
    what: "The main hormone made by the thyroid gland.",
    low: "Goes with an underactive thyroid.",
    high: "Goes with an overactive thyroid.",
    doctor: "General physician or endocrinologist",
  },
  {
    id: "t3", name: "T3 (total)", panel: "Thyroid", unit: "ng/dL",
    aliases: [/\b(total\s+)?t3\b/i, /\btri[\s-]?iodothyronine\b/i],
    range: r(80, 200),
    what: "The most active form of thyroid hormone.",
    low: "Can go with an underactive thyroid or a long illness.",
    high: "Goes with an overactive thyroid.",
    doctor: "General physician or endocrinologist",
  },

  // ---------------- Hormones
  {
    id: "prl", name: "Prolactin", panel: "Hormones", unit: "ng/mL",
    aliases: [/\bprolactin\b/i, /^\s*prl\b/i],
    range: { female: r(4.8, 23.3), male: r(4, 15.2) },
    what: "A hormone made by the pituitary gland in the brain. It is mainly known for milk production, but it also affects periods and fertility.",
    high: "Can rise with stress, poor sleep, exercise or a meal before the test, some medicines (for example some antidepressants and anti-nausea drugs), an underactive thyroid, pregnancy, or less often a small, usually harmless growth in the pituitary gland. It can cause irregular periods or milky discharge.",
    low: "Low prolactin is uncommon and usually not a concern on its own.",
    doctor: "Endocrinologist (or a gynaecologist if your periods are affected)",
  },

  // ---------------- Vitamins and iron
  {
    id: "vitd", name: "Vitamin D", panel: "Vitamins and iron", unit: "ng/mL",
    aliases: [/\bvitamin\s*d\b/i, /\b25[\s-]*(oh|hydroxy)/i, /\bvit\.?\s*d\b/i],
    range: r(30, 100), borderLow: 20,
    what: "Needed for strong bones, muscles and immunity. Made in the skin from sunlight.",
    low: "20–29 ng/mL is insufficient; below 20 is deficient. Very common in India. Can cause tiredness, body aches and weak bones.",
    high: "Usually from taking too many supplements.",
    doctor: "General physician",
    tips: { low: "15–20 minutes of sunlight on arms and face most days helps. Supplements should be taken in the dose your doctor suggests." },
  },
  {
    id: "b12", name: "Vitamin B12", panel: "Vitamins and iron", unit: "pg/mL",
    aliases: [/\bvitamin\s*b\s*12\b/i, /\bb12\b/i, /\bcobalamin\b/i],
    range: r(200, 900),
    what: "Needed for nerves and for making red blood cells.",
    low: "Common in vegetarians. Can cause tiredness, tingling in hands and feet, memory problems and anaemia.",
    high: "Usually from supplements and not harmful on its own.",
    doctor: "General physician",
    tips: { low: "Milk, curd, paneer and eggs contain B12. Many vegetarians need a supplement; ask your doctor about the dose." },
  },
  {
    id: "iron", name: "Serum iron", panel: "Vitamins and iron", unit: "µg/dL",
    aliases: [/\b(serum\s+)?iron\b(?!\s*binding)/i],
    range: { female: r(50, 170), male: r(65, 175) },
    what: "The amount of iron in your blood right now.",
    low: "Often means low iron stores, a common cause of anaemia.",
    high: "Can be due to iron tablets or, rarely, iron overload.",
    doctor: "General physician",
  },
  {
    id: "tsat", name: "Transferrin saturation", panel: "Vitamins and iron", unit: "%",
    aliases: [/\btransferrin\s+saturation\b/i, /\bt\.?s\.?a\.?t\.?\b/i, /\biron\s+saturation\b/i],
    range: r(16, 45),
    what: "How much of the iron-carrying protein in your blood is actually carrying iron.",
    low: "A low value is a strong sign of low iron (iron deficiency).",
    high: "Can be due to iron tablets, liver problems or iron overload.",
    doctor: "General physician",
  },
  {
    id: "tibc", name: "TIBC (total iron binding capacity)", panel: "Vitamins and iron", unit: "µg/dL",
    aliases: [/\bt\.?i\.?b\.?c\.?\b/i, /\btotal\s+iron\s+binding\s+capacity\b/i],
    range: r(250, 450),
    what: "How much iron your blood could carry. It goes up when the body is short of iron.",
    low: "Can be seen with long-term illness, inflammation or poor nutrition.",
    high: "Often goes with low iron stores.",
    doctor: "General physician",
  },
  {
    id: "ferritin", name: "Ferritin", panel: "Vitamins and iron", unit: "ng/mL",
    aliases: [/\bferritin\b/i],
    range: { female: r(15, 150), male: r(30, 400) },
    what: "Shows how much iron your body has stored.",
    low: "The clearest sign of low iron stores.",
    high: "Can be due to inflammation, liver problems or iron overload.",
    doctor: "General physician",
  },
];

export const PANEL_ORDER: Panel[] = [
  "Blood count", "Blood sugar", "Cholesterol (lipids)", "Kidney", "Liver",
  "Thyroid", "Hormones", "Vitamins and iron", "Salts (electrolytes)", "Inflammation",
];

export function defaultRange(t: TestInfo, sex: Sex): Range {
  return "low" in t.range || "high" in t.range ? (t.range as Range) : (t.range as Record<Sex, Range>)[sex];
}
