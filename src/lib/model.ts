// Recommendation model.
// Input: the parsed lab results, the person's sex, and their answers to a few lifestyle questions.
// Output: the conditions the results point to (with the exact results as evidence) and, for each one,
// personalised food suggestions from the USDA food data, habit changes, follow-up tests and the kind of
// doctor to see. It is a transparent rule-based model built on published reference values, so every
// recommendation can be traced back to a result or an answer. It never suggests medicines or doses.

import { LabResult } from "./parser";
import { Sex } from "./tests";
import foodData from "../data/foods.json";

export type Diet = "vegan" | "veg" | "egg" | "nonveg";
export type Level = "likely" | "possible";

export interface Answers {
  diet?: Diet;
  dairy?: "none" | "one" | "two+";
  teaWithMeals?: boolean;
  vitCWithMeals?: "rarely" | "sometimes" | "often";
  greensPulses?: "rarely" | "weekly" | "daily";
  sun?: "under15" | "15to30" | "over30";
  heavyPeriods?: boolean;
  pregnant?: boolean;
  sweets?: "rarely" | "daily" | "several";
  friedFood?: "rarely" | "weekly" | "daily";
  exercise?: "none" | "some" | "regular";
  alcohol?: boolean;
  supplements?: string[];
  symptoms?: string[];
}

export interface Food {
  id: string; name: string; diet: Diet; serving: string; grams: number;
  iron_mg: number; b12_ug: number; vitd_iu: number; calcium_mg: number; folate_ug: number; vitc_mg: number;
  fiber_g: number; protein_g: number; satfat_g: number; sugar_g: number; kcal: number;
}
export const FOODS = foodData.foods as Food[];
export const FOOD_SOURCE = foodData.source;

type Nutrient = "iron_mg" | "b12_ug" | "vitd_iu" | "calcium_mg" | "folate_ug" | "fiber_g" | "protein_g";

/** Adult daily needs (NIH Office of Dietary Supplements, ages 19–50). */
export function dailyNeed(n: Nutrient, sex: Sex, diet?: Diet): number {
  switch (n) {
    case "iron_mg": {
      const base = sex === "female" ? 18 : 8;
      // iron from plant foods is absorbed less well, so vegetarians need about 1.8 times more
      return diet === "veg" || diet === "vegan" ? Math.round(base * 1.8) : base;
    }
    case "b12_ug": return 2.4;
    case "vitd_iu": return 600;
    case "calcium_mg": return 1000;
    case "folate_ug": return 400;
    case "fiber_g": return sex === "female" ? 25 : 38;
    case "protein_g": return sex === "female" ? 46 : 56;
  }
}

export interface FoodPick { food: Food; amount: number; unit: string; percent: number }

export interface Recommendation {
  id: string;
  title: string;
  level: Level;
  evidence: LabResult[];
  explain: string;
  nutrient?: Nutrient;
  foods: FoodPick[];
  limit: { food: Food; why: string }[];
  habits: string[];
  tests: string[];
  doctor: { who: string; search: string };
}

const allowed = (diet?: Diet): Diet[] =>
  diet === "vegan" ? ["vegan"] : diet === "veg" ? ["vegan", "veg"] : diet === "egg" ? ["vegan", "veg", "egg"] : ["vegan", "veg", "egg", "nonveg"];

const UNIT: Record<Nutrient, string> = { iron_mg: "mg iron", b12_ug: "µg B12", vitd_iu: "IU vitamin D", calcium_mg: "mg calcium", folate_ug: "µg folate", fiber_g: "g fibre", protein_g: "g protein" };

/** Best foods for a nutrient per serving, filtered by diet. */
export function topFoods(n: Nutrient, sex: Sex, diet?: Diet, k = 6): FoodPick[] {
  const ok = allowed(diet);
  const need = dailyNeed(n, sex, diet);
  return FOODS.filter((f) => ok.includes(f.diet) && f[n] > 0 && f.id !== "cola")
    .sort((a, b) => b[n] - a[n])
    .slice(0, k)
    .map((food) => ({ food, amount: food[n], unit: UNIT[n], percent: Math.round((food[n] / need) * 100) }));
}

const by = (rs: LabResult[], ...ids: string[]) => rs.filter((r) => ids.includes(r.test.id));
const low = (r: LabResult) => r.status === "low" || r.status === "borderline-low";
const high = (r: LabResult) => r.status === "high" || r.status === "borderline-high";
const nearBottom = (r: LabResult) =>
  r.range.low !== undefined && r.range.high !== undefined && r.value <= r.range.low + (r.range.high - r.range.low) * 0.1;

function food(id: string) { return FOODS.find((f) => f.id === id)!; }

export function recommend(results: LabResult[], sex: Sex, a: Answers = {}): Recommendation[] {
  const out: Recommendation[] = [];
  const diet = a.diet;
  const plantOnly = diet === "veg" || diet === "vegan";

  // ---------- Iron deficiency
  {
    const stores = by(results, "ferritin", "tsat", "iron").filter(low);
    const cells = [...by(results, "hb", "mcv", "mch", "mchc", "hct").filter(low), ...by(results, "rdw").filter(high)];
    const hbLow = by(results, "hb").some(low);
    const smallCells = by(results, "mcv", "mch").some(low);
    if (stores.length || (hbLow && smallCells) || cells.length >= 2) {
      const level: Level = stores.length || (hbLow && smallCells) ? "likely" : "possible";
      const habits: string[] = [];
      if (a.teaWithMeals !== false) habits.push(a.teaWithMeals ? "You drink tea or coffee with meals. Tea and coffee block iron absorption, so have them at least 1 hour before or after meals." : "Keep tea and coffee at least 1 hour away from meals; they block iron absorption.");
      if (a.vitCWithMeals !== "often") habits.push("Eat something rich in vitamin C with iron-rich meals (lemon on dal, amla, guava, orange, tomato). It can raise iron absorption from plant foods several times.");
      if (a.greensPulses !== "daily") habits.push("Have a pulse (dal, chana, rajma) or a leafy green every day, not just a few times a week.");
      if (plantOnly) habits.push(`On a ${diet === "vegan" ? "vegan" : "vegetarian"} diet you need about 1.8 times more iron (${dailyNeed("iron_mg", sex, diet)} mg a day) because plant iron is absorbed less well.`);
      habits.push("Cooking in an iron kadai or pan adds a little iron to food.");
      if (sex === "female" && a.heavyPeriods) habits.push("You mentioned heavy periods. That is a common cause of iron loss, so tell your doctor; it may need its own check-up.");
      if (a.supplements?.includes("iron")) habits.push("You already take iron. Ask your doctor whether the dose and timing are right, since your levels are still low.");
      else habits.push("Many people with low iron need iron tablets. Ask your doctor before starting; do not self-dose.");
      out.push({
        id: "iron", title: "Low iron (iron deficiency)", level, evidence: [...stores, ...cells],
        explain: level === "likely"
          ? "Your results show low iron and/or small, pale red blood cells. Together these are the usual pattern of iron-deficiency anaemia."
          : "Some red blood cell values are slightly off in a way that is often caused by low iron. An iron test (ferritin) would confirm it.",
        nutrient: "iron_mg", foods: topFoods("iron_mg", sex, diet), limit: [], habits,
        tests: ["Ferritin and a repeat blood count after about 2–3 months", ...(stores.length ? [] : ["Iron studies (ferritin, transferrin saturation) to confirm"])],
        doctor: { who: "General physician (or a hematologist if it does not improve)", search: "general physician" },
      });
    }
  }

  // ---------- Vitamin B12
  {
    const b12 = by(results, "b12");
    const isLow = b12.filter(low);
    const borderline = b12.filter((r) => !low(r) && nearBottom(r));
    const bigCells = by(results, "mcv").filter(high);
    if (isLow.length || borderline.length || bigCells.length) {
      const level: Level = isLow.length ? "likely" : "possible";
      const habits: string[] = [];
      if (plantOnly) habits.push("Vitamin B12 is found almost only in animal foods. On a vegetarian or vegan diet, dairy, eggs (if you eat them) or fortified foods are the main sources, and many vegetarians need a supplement.");
      if (a.dairy === "none" && diet !== "nonveg") habits.push("You have little or no dairy. Milk, curd and paneer are the easiest B12 sources for vegetarians.");
      if (a.symptoms?.includes("tingling")) habits.push("Tingling or numbness can come from low B12. Mention it to your doctor.");
      habits.push(a.supplements?.includes("b12") ? "You already take B12. Ask your doctor whether the dose is enough." : "Ask your doctor whether you need a B12 supplement; it is cheap and safe, but the dose should come from them.");
      out.push({
        id: "b12", title: isLow.length ? "Low vitamin B12" : "Vitamin B12 at the low end", level, evidence: [...isLow, ...borderline, ...bigCells],
        explain: isLow.length ? "Your vitamin B12 is below the normal range. B12 is needed for nerves and for making red blood cells."
          : borderline.length ? "Your vitamin B12 is inside the range but very close to the bottom. Many doctors treat values this low as borderline, especially with symptoms."
          : "Your red blood cells are larger than normal, which is often caused by low B12 or folate.",
        nutrient: "b12_ug", foods: topFoods("b12_ug", sex, diet), limit: [], habits,
        tests: ["Repeat vitamin B12 after treatment", ...(bigCells.length ? ["Folate level"] : [])],
        doctor: { who: "General physician", search: "general physician" },
      });
    }
  }

  // ---------- Vitamin D
  {
    const d = by(results, "vitd").filter(low);
    if (d.length) {
      const v = d[0].value;
      const habits: string[] = [];
      if (a.sun !== "over30") habits.push("Get 15–30 minutes of sunlight on your arms and face on most days, ideally late morning to early afternoon. Indoor life is the main reason vitamin D is low in India.");
      habits.push("Very few foods have much vitamin D, so food alone rarely fixes a deficiency.");
      habits.push(a.supplements?.includes("vitd") ? "You already take vitamin D. Ask your doctor whether the dose is enough, since your level is still low." : "Low vitamin D is usually treated with a supplement for a few months. Ask your doctor for the dose; too much vitamin D can be harmful.");
      if (a.symptoms?.includes("pain")) habits.push("Bone and muscle aches can come from low vitamin D. Mention them to your doctor.");
      out.push({
        id: "vitd", title: v < 20 ? "Vitamin D deficiency" : "Low vitamin D (insufficient)", level: "likely", evidence: d,
        explain: v < 20 ? "Your vitamin D is below 20 ng/mL, which counts as deficient. It is needed for strong bones, muscles and immunity."
          : "Your vitamin D is between 20 and 30 ng/mL, which counts as insufficient.",
        nutrient: "vitd_iu", foods: topFoods("vitd_iu", sex, diet, 5), limit: [], habits,
        tests: ["Repeat vitamin D after about 3 months of treatment", ...(by(results, "ca").length ? [] : ["Calcium level"])],
        doctor: { who: "General physician", search: "general physician" },
      });
    }
  }

  // ---------- Calcium
  {
    const c = by(results, "ca").filter(low);
    if (c.length) {
      const habits = ["Calcium needs vitamin D to be absorbed, so fixing vitamin D also helps calcium."];
      if (a.dairy === "none") habits.push("You have little or no dairy. Ragi, sesame, tofu and fortified soy milk are good non-dairy sources.");
      out.push({
        id: "calcium", title: "Low calcium", level: "possible", evidence: c,
        explain: "Your calcium is below the range. Low vitamin D or low albumin are common reasons.",
        nutrient: "calcium_mg", foods: topFoods("calcium_mg", sex, diet), limit: [], habits,
        tests: ["Vitamin D, albumin and parathyroid hormone (PTH)"],
        doctor: { who: "General physician", search: "general physician" },
      });
    }
  }

  // ---------- Protein
  {
    const p = by(results, "alb", "tprot").filter(low);
    if (p.length) {
      out.push({
        id: "protein", title: "Low protein", level: "possible", evidence: p,
        explain: "Your blood protein or albumin is low. Poor intake is one reason; liver and kidney problems are others.",
        nutrient: "protein_g", foods: topFoods("protein_g", sex, diet), limit: [],
        habits: ["Include a protein food in every meal: dal, chana, paneer, curd, tofu, eggs, fish or chicken."],
        tests: ["Liver and kidney function tests if not already done"],
        doctor: { who: "General physician", search: "general physician" },
      });
    }
  }

  // ---------- Blood sugar
  {
    const s = by(results, "hba1c", "fbs", "ppbs", "rbs").filter(high);
    if (s.length) {
      const habits: string[] = [];
      if (a.sweets && a.sweets !== "rarely") habits.push("Cut down sweets, mithai and sugary drinks. One can of cola has about 39 g of sugar.");
      habits.push("Swap white rice and maida for whole grains (brown rice, atta, millets, oats) and fill half the plate with vegetables.");
      if (a.exercise !== "regular") habits.push("Walk briskly for 30 minutes on most days; even a 10–15 minute walk after meals lowers sugar.");
      out.push({
        id: "sugar", title: "Blood sugar above normal", level: "likely", evidence: s,
        explain: "Your sugar results are above the normal range. HbA1c of 5.7–6.4% or fasting sugar of 100–125 mg/dL is called prediabetes; this stage can often be reversed with food and activity.",
        nutrient: "fiber_g", foods: topFoods("fiber_g", sex, diet), limit: [{ food: food("cola"), why: `${food("cola").sugar_g} g sugar per can` }], habits,
        tests: ["Repeat HbA1c in about 3 months"],
        doctor: { who: "General physician or diabetologist", search: "diabetologist" },
      });
    }
  }

  // ---------- Cholesterol
  {
    const c = [...by(results, "ldl", "tc", "tg", "nonhdl").filter(high), ...by(results, "hdl").filter(low)];
    if (c.length) {
      const habits: string[] = [];
      if (a.friedFood && a.friedFood !== "rarely") habits.push("Cut down fried and outside food; they are the biggest source of unhealthy fat.");
      habits.push("Use less ghee and butter, and more fibre (oats, dal, vegetables, fruit), which lowers LDL.");
      if (a.exercise !== "regular") habits.push("Regular exercise raises the good HDL and lowers triglycerides.");
      out.push({
        id: "lipids", title: "Cholesterol out of range", level: "likely", evidence: c,
        explain: "Some of your cholesterol values are out of range, which raises long-term heart risk.",
        nutrient: "fiber_g", foods: topFoods("fiber_g", sex, diet), limit: [{ food: food("ghee"), why: `${food("ghee").satfat_g} g saturated fat per tablespoon` }], habits,
        tests: ["Repeat lipid profile in about 3 months"],
        doctor: { who: "General physician (a cardiologist if you have other heart risks)", search: "cardiologist" },
      });
    }
  }

  // ---------- Thyroid
  {
    const t = by(results, "tsh").filter((r) => r.status !== "normal");
    if (t.length) {
      const under = high(t[0]);
      out.push({
        id: "thyroid", title: under ? "Thyroid may be underactive" : "Thyroid may be overactive", level: "possible", evidence: t,
        explain: under ? "A high TSH usually means the thyroid is not making enough hormone." : "A low TSH usually means the thyroid is making too much hormone.",
        foods: [], limit: [],
        habits: ["Thyroid problems are treated with medicine, not diet. Use iodised salt, and see a doctor to confirm with more tests."],
        tests: [under ? "Free T4 and thyroid antibodies (anti-TPO)" : "Free T4 and T3"],
        doctor: { who: "Endocrinologist or general physician", search: "endocrinologist" },
      });
    }
  }

  // ---------- Prolactin
  {
    const p = by(results, "prl").filter(high);
    if (p.length) {
      out.push({
        id: "prolactin", title: "High prolactin", level: "possible", evidence: p,
        explain: "Your prolactin is above the range. A single high value is often caused by stress, sleep or medicines, so doctors usually repeat it before doing more tests.",
        foods: [], limit: [],
        habits: [
          "Prolactin is not fixed by diet. The first step is usually a repeat test.",
          "For the repeat test: go in the morning, about 2–3 hours after waking, rested, without exercise, and sit quietly for 20–30 minutes before the sample.",
          "Tell your doctor about every medicine you take; several common medicines raise prolactin.",
          ...(sex === "female" ? ["Mention it if your periods are irregular or missed, or if you notice milky discharge."] : []),
        ],
        tests: ["Repeat prolactin (morning, rested)", "TSH (thyroid) if not done", "Macroprolactin, if the repeat is still high"],
        doctor: { who: "Endocrinologist (or a gynaecologist if your periods are affected)", search: "endocrinologist" },
      });
    }
  }

  // ---------- Liver
  {
    const l = by(results, "alt", "ast", "ggt", "tbil").filter(high);
    if (l.length) {
      out.push({
        id: "liver", title: "Liver values raised", level: "possible", evidence: l,
        explain: "Some liver values are raised. Fatty liver, alcohol and some medicines are common reasons.",
        foods: [], limit: [],
        habits: [...(a.alcohol ? ["Stop alcohol until your doctor has checked this."] : []), "Cut down sugar and fried food and keep a healthy weight; fatty liver often improves with this."],
        tests: ["Liver ultrasound and repeat liver tests"],
        doctor: { who: "Gastroenterologist or general physician", search: "gastroenterologist" },
      });
    }
  }

  // ---------- Kidney
  {
    const k = by(results, "creat", "urea", "bun").filter(high);
    if (k.length) {
      out.push({
        id: "kidney", title: "Kidney values raised", level: "possible", evidence: k,
        explain: "Some kidney values are raised. Dehydration can do this, but it needs a doctor's check.",
        foods: [], limit: [],
        habits: ["Drink enough water, and avoid regular painkillers like ibuprofen unless your doctor says so."],
        tests: ["eGFR and a urine test for protein"],
        doctor: { who: "Nephrologist or general physician", search: "nephrologist" },
      });
    }
  }

  // ---------- Uric acid
  {
    const u = by(results, "uric").filter(high);
    if (u.length) {
      out.push({
        id: "uric", title: "High uric acid", level: "possible", evidence: u,
        explain: "High uric acid can cause gout (painful joints) and kidney stones.",
        foods: [], limit: [],
        habits: ["Drink more water, and cut down red meat, seafood, alcohol and sugary drinks."],
        tests: ["Repeat uric acid"],
        doctor: { who: "General physician", search: "general physician" },
      });
    }
  }

  if (a.pregnant) {
    for (const r of out) r.habits.unshift("You are pregnant: your needs and normal ranges are different, so follow your gynaecologist's advice over anything here.");
  }
  return out;
}

/** Which questions matter for the conditions found (so the form stays short). */
export function relevantQuestions(recs: Recommendation[], sex: Sex) {
  const ids = new Set(recs.map((r) => r.id));
  const q = new Set<string>(["diet", "supplements", "symptoms"]);
  if (sex === "female") q.add("pregnant");
  if (ids.has("iron")) { q.add("teaWithMeals"); q.add("vitCWithMeals"); q.add("greensPulses"); if (sex === "female") q.add("heavyPeriods"); }
  if (ids.has("b12") || ids.has("calcium") || ids.has("vitd")) q.add("dairy");
  if (ids.has("vitd")) q.add("sun");
  if (ids.has("sugar")) { q.add("sweets"); q.add("exercise"); }
  if (ids.has("lipids")) { q.add("friedFood"); q.add("exercise"); }
  if (ids.has("liver")) q.add("alcohol");
  return q;
}
