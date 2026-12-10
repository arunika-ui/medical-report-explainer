import { describe, expect, it } from "vitest";
import { parseReport } from "./parser";
import { recommend, relevantQuestions, topFoods, dailyNeed, FOODS } from "./model";

const report = [
  "Hemoglobin^  10.1  g/dL  12.0-15.0",
  "Mean Corpuscular Volume (MCV)^  75.6  fl  83.0-101.0",
  "Mean Corpuscular Hemoglobin (MCH)^  22.0  pg  27.0-32.0",
  "Iron^  20.75  ug/dL  50-212",
  "Transferrin Saturation^  5.53  %  16.0-45.0",
  "Vitamin - B12^  186.10  pg/ml  183.0 - 822.0",
  "Vitamin D Total (25-hydroxy)^  13.20  ng/mL  30.0-100.0",
  "HbA1c%^  5.70  %  Non diabetic 4.0-5.6 %",
  "TSH  2.1  uIU/mL  0.35 - 4.75",
].join("\n");
const results = parseReport(report, "female").results;

describe("recommendation model", () => {
  it("finds iron, B12, vitamin D and sugar, and nothing for a normal thyroid", () => {
    const ids = recommend(results, "female").map((r) => r.id);
    expect(ids).toEqual(["iron", "b12", "vitd", "sugar"]);
  });

  it("rates the evidence", () => {
    const recs = Object.fromEntries(recommend(results, "female").map((r) => [r.id, r]));
    expect(recs.iron.level).toBe("likely");
    expect(recs.iron.evidence.map((e) => e.test.id).sort()).toEqual(["hb", "iron", "mch", "mcv", "tsat"]);
    expect(recs.b12.level).toBe("possible"); // 186 is in range but very close to the bottom
    expect(recs.vitd.title).toBe("Vitamin D deficiency"); // below 20 ng/mL
  });

  it("only suggests foods that fit the diet", () => {
    const veg = recommend(results, "female", { diet: "veg" });
    for (const r of veg) for (const f of r.foods) expect(["vegan", "veg"]).toContain(f.food.diet);
    const vegan = recommend(results, "female", { diet: "vegan" });
    for (const r of vegan) for (const f of r.foods) expect(f.food.diet).toBe("vegan");
  });

  it("personalises habits from the answers", () => {
    const iron = recommend(results, "female", { diet: "veg", teaWithMeals: true, heavyPeriods: true }).find((r) => r.id === "iron")!;
    expect(iron.habits.join(" ")).toMatch(/tea or coffee with meals/);
    expect(iron.habits.join(" ")).toMatch(/heavy periods/);
    expect(iron.habits.join(" ")).toMatch(/1\.8 times/);
    const ironMen = recommend(results, "male", { diet: "nonveg", teaWithMeals: false, vitCWithMeals: "often" }).find((r) => r.id === "iron")!;
    expect(ironMen.habits.join(" ")).not.toMatch(/tea or coffee with meals/);
    expect(ironMen.habits.join(" ")).not.toMatch(/heavy periods/);
  });

  it("uses daily needs that depend on sex and diet", () => {
    expect(dailyNeed("iron_mg", "female", "nonveg")).toBe(18);
    expect(dailyNeed("iron_mg", "female", "veg")).toBe(32);
    expect(dailyNeed("iron_mg", "male", "nonveg")).toBe(8);
  });

  it("ranks foods by the nutrient per serving", () => {
    const top = topFoods("vitd_iu", "female", "veg", 3);
    expect(top[0].food.id).toBe("mushroom_uv");
    for (let i = 1; i < top.length; i++) expect(top[i - 1].amount).toBeGreaterThanOrEqual(top[i].amount);
    expect(FOODS.length).toBeGreaterThan(60);
  });

  it("flags high prolactin and sends it to an endocrinologist", () => {
    const rs = parseReport("Prolactin^  64.90  ng/mL  2.937-27.260", "female").results;
    const r = recommend(rs, "female");
    expect(r.map((x) => x.id)).toEqual(["prolactin"]);
    expect(r[0].doctor.search).toBe("endocrinologist");
  });

  it("asks only the questions that matter", () => {
    const q = relevantQuestions(recommend(results, "female"), "female");
    expect(q.has("teaWithMeals")).toBe(true);
    expect(q.has("sun")).toBe(true);
    expect(q.has("alcohol")).toBe(false);
  });
});
