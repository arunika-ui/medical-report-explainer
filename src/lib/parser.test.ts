import { describe, expect, it } from "vitest";
import { parseReport, readRange, matchTest } from "./parser";
import { doctorAdvice, doctorQuestions, counts } from "./advice";
import { SAMPLE_REPORT } from "./sample";

const byId = (text: string, sex: "female" | "male" = "female") =>
  Object.fromEntries(parseReport(text, sex).results.map((r) => [r.test.id, r]));

describe("sample report", () => {
  const r = byId(SAMPLE_REPORT);

  it("finds every test in the sample", () => {
    expect(Object.keys(r).sort()).toEqual([
      "alb", "alp", "alt", "ast", "b12", "baso", "creat", "dbil", "eos", "esr", "fbs", "ferritin", "ft4",
      "hb", "hba1c", "hct", "hdl", "ldl", "lymph", "mch", "mchc", "mcv", "mono", "neut", "plt", "rbc",
      "rdw", "tbil", "tc", "tg", "tprot", "tsh", "urea", "uric", "vitd", "vldl", "wbc",
    ].sort());
  });

  it("reads values, including Indian digit grouping", () => {
    expect(r.hb.value).toBe(10.8);
    expect(r.plt.value).toBe(245000);
    expect(r.wbc.value).toBe(7800);
    expect(r.vitd.value).toBe(17.4); // not the 25 from "25-OH"
    expect(r.hba1c.value).toBe(5.9); // HbA1c is not read as hemoglobin
  });

  it("uses the range printed on the report", () => {
    expect(r.hb.rangeSource).toBe("report");
    expect(r.hb.range).toEqual({ low: 12, high: 15 });
    expect(r.tc.range).toEqual({ high: 200 });
    expect(r.hdl.range).toEqual({ low: 50 });
  });

  it("flags values correctly", () => {
    expect(r.hb.status).toBe("low");
    expect(r.mchc.status).toBe("normal");
    expect(r.alt.status).toBe("high");
    expect(r.hdl.status).toBe("low");
    expect(r.tsh.status).toBe("high");
    expect(r.ferritin.status).toBe("low");
    expect(r.creat.status).toBe("normal");
    expect(Object.values(r).some((x) => x.critical)).toBe(false);
  });

  it("keeps LDL, VLDL and HDL apart", () => {
    expect(r.ldl.value).toBe(134);
    expect(r.vldl.value).toBe(34);
    expect(r.hdl.value).toBe(44);
  });

  it("builds doctor advice and questions from the flags", () => {
    const res = parseReport(SAMPLE_REPORT, "female").results;
    const adv = doctorAdvice(res);
    expect(adv[0].doctor).toMatch(/General physician/);
    expect(adv[0].urgency).toBe("routine");
    expect(adv.map((a) => a.doctor.split(" — ")[0])).toEqual(expect.arrayContaining(["Hematologist", "Endocrinologist", "Cardiologist"]));
    expect(adv.every((a) => a.because.every((b) => b.status !== "normal"))).toBe(true);
    const qs = doctorQuestions(res);
    expect(qs.some((q) => q.includes("Hemoglobin is low (10.8 g/dL)"))).toBe(true);
    expect(qs.length).toBeLessThan(12);
    expect(counts(res).out).toBeGreaterThan(5);
  });
});

describe("reports without printed ranges", () => {
  it("falls back to standard ranges by sex", () => {
    const f = byId("Hemoglobin 12.5 g/dL", "female");
    const m = byId("Hemoglobin 12.5 g/dL", "male");
    expect(f.hb.status).toBe("normal");
    expect(m.hb.status).toBe("borderline-low"); // below 13 for men, but above the 11 borderline cut-off
    expect(byId("Hemoglobin 10.2 g/dL", "male").hb.status).toBe("low");
    expect(f.hb.rangeSource).toBe("standard");
  });

  it("scales counts written in thousands or lakhs", () => {
    expect(byId("Platelet count: 1.2 lakhs/cumm").plt.value).toBe(120000);
    expect(byId("Platelets 95 x10^3/uL").plt.value).toBe(95000);
    expect(byId("WBC 6.4 10^3/uL").wbc.value).toBe(6400);
  });

  it("marks borderline values and critical values", () => {
    expect(byId("Fasting blood sugar: 112 mg/dL").fbs.status).toBe("borderline-high");
    expect(byId("Fasting blood sugar: 180 mg/dL").fbs.status).toBe("high");
    expect(byId("Vitamin D 25 ng/mL").vitd.status).toBe("borderline-low");
    expect(byId("Potassium 6.8 mmol/L").k.critical).toBe(true);
    expect(byId("Hemoglobin 6.2 g/dL").hb.critical).toBe(true);
  });
});

describe("layouts from real lab reports (made-up values)", () => {
  const report = [
    "Test Name  Results  Units  Bio. Ref. Interval  Test Method",
    "Cholesterol - Total^  150.00  mg/dL  Desirable <200  CHOD - PAP",
    "Cholesterol - HDL^  45.00  mg/dL  40-60  Homogeneous Direct",
    "Non HDL Cholesterol  105.00  mg/dL  Low Risk <100  Calculated",
    "Cholesterol - LDL CALCULATED^  80.00  mg/dL  Optimum <100  CALCULATED",
    "Cholesterol/HDL Ratio^  3.33  mg/dL  Less than 4.0 mg/dL  Calculated",
    "LDL Cholesterol (mg/dL)  100 Optimal",
    "Monocytes^  3.00  2-10  Semiconductor Laser",
    "Absolute Monocytes^  0.18  10^3/uL  0.20-1.00  Calculated",
    "Platelet count^  275  10^3/uL  150-410  DC Detection",
    "Transferrin Saturation^  9.50  %  16.0-45.0  Calculated",
    "Total Iron Binding Capacity-TIBC^  400.00  mg/dL  228.0-428.0  Calculated",
    "Phosphorus^  4.00  mg/dL  2.5-4.5  Molybdate UV",
  ].join("\n");
  const r = byId(report);

  it("does not mix up total, HDL, non-HDL and LDL cholesterol", () => {
    expect(r.tc.value).toBe(150);
    expect(r.hdl.value).toBe(45);
    expect(r.nonhdl.value).toBe(105);
    expect(r.ldl.value).toBe(80);
    expect(r.nonhdl.status).toBe("high");
  });

  it("does not read a range as the unit, or absolute counts as percentages", () => {
    expect(r.mono.value).toBe(3);
    expect(r.mono.unitText).toBe("%");
    expect(r.mono.status).toBe("normal");
    expect(r.plt.unitText).toBe("10^3/uL");
    expect(r.plt.status).toBe("normal");
  });

  it("lists real but unknown tests, and skips notes and interpretation lines", () => {
    const out = parseReport("PDW^ 14.4 % 9.0-15.0 Electric Impedence\nAt risk (Prediabetes) 5.7 - 6.4\nInsufficiency 20-<30\nRounding of the values to 75 to 807 pg/ml.", "female");
    expect(out.unknownLines).toEqual(["PDW^ 14.4 % 9.0-15.0 Electric Impedence"]);
  });

  it("reads iron studies and phosphorus", () => {
    expect(r.tsat.status).toBe("low");
    expect(r.tibc.status).toBe("normal");
    expect(r.phos.status).toBe("normal");
  });
});

describe("helpers", () => {
  it("reads different range styles", () => {
    expect(readRange(" mg/dL 70-99")).toEqual({ low: 70, high: 99 });
    expect(readRange(" U/L Upto 40")).toEqual({ high: 40 });
    expect(readRange(" mg/dL >40")).toEqual({ low: 40 });
    expect(readRange(" g/dL 13.0 to 17.0")).toEqual({ low: 13, high: 17 });
    expect(readRange(" g/dL")).toBeNull();
  });

  it("matches common alternative names", () => {
    expect(matchTest("S.G.P.T.  45")?.test.id).toBe("alt");
    expect(matchTest("Glycosylated Haemoglobin (HbA1c) 6.1")?.test.id).toBe("hba1c");
    expect(matchTest("T.S.H. 2.1")?.test.id).toBe("tsh");
    expect(matchTest("Serum Creatinine 1.0")?.test.id).toBe("creat");
  });
});
