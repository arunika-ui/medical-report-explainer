// Turns the text of a lab report into a list of results.
// Every result keeps the original line, so the user can see exactly what was read (evidence first).

import { TESTS, TestInfo, Range, Sex, defaultRange } from "./tests";

export type Status = "low" | "borderline-low" | "normal" | "borderline-high" | "high";

export interface LabResult {
  test: TestInfo;
  value: number;
  unitText: string;
  /** the range actually used to judge the value */
  range: Range;
  rangeSource: "report" | "standard";
  status: Status;
  critical: boolean;
  line: string;
}

export interface ParseOutput {
  results: LabResult[];
  /** lines that look like results (name + number) but match no known test */
  unknownLines: string[];
}

const NUM = String.raw`\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?`;

const toNum = (s: string) => parseFloat(s.replace(/,/g, ""));

/** Find the best-matching test for a line: the alias match that starts earliest, then the longest. */
export function matchTest(line: string): { test: TestInfo; end: number } | null {
  let best: { test: TestInfo; start: number; len: number; end: number } | null = null;
  for (const test of TESTS) {
    for (const re of test.aliases) {
      const m = re.exec(line);
      if (!m) continue;
      const start = m.index, len = m[0].length;
      if (!best || start < best.start || (start === best.start && len > best.len)) {
        best = { test, start, len, end: start + len };
      }
    }
  }
  return best ? { test: best.test, end: best.end } : null;
}

/** Read the reference range printed on the line, if any (e.g. "13.0 - 17.0", "< 200", "Upto 40"). */
export function readRange(rest: string): Range | null {
  const between = new RegExp(String.raw`(${NUM})\s*(?:-|–|—|to)\s*(${NUM})`, "i").exec(rest);
  if (between) {
    const lo = toNum(between[1]), hi = toNum(between[2]);
    if (lo < hi) return { low: lo, high: hi };
  }
  const below = new RegExp(String.raw`(?:<|≤|<=|less\s+than|up\s*to|upto|below)\s*(${NUM})`, "i").exec(rest);
  if (below) return { high: toNum(below[1]) };
  const above = new RegExp(String.raw`(?:>|≥|>=|more\s+than|greater\s+than|above)\s*(${NUM})`, "i").exec(rest);
  if (above) return { low: toNum(above[1]) };
  return null;
}

export function judge(test: TestInfo, value: number, range: Range, fromReport: boolean): Status {
  const { low, high } = range;
  if (low !== undefined && value < low) {
    if (!fromReport && test.borderLow !== undefined && value >= test.borderLow) return "borderline-low";
    return "low";
  }
  if (high !== undefined && value > high) {
    if (!fromReport && test.borderHigh !== undefined && value <= test.borderHigh) return "borderline-high";
    return "high";
  }
  return "normal";
}

export function parseReport(text: string, sex: Sex): ParseOutput {
  const results: LabResult[] = [];
  const unknownLines: string[] = [];
  const seen = new Set<string>();
  const lines = text.split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);

  for (const line of lines) {
    const hit = matchTest(line);
    const afterName = hit ? line.slice(hit.end) : line;
    // the value is the first number after the test name that is not part of a range or a method name like "A1c"
    const valueMatch = new RegExp(String.raw`(?:^|[\s:=|(])(${NUM})(?![\d.]*\s*(?:-|–|to)\s*\d)(?![\d.]*\s*-?\s*(?:oh|hydroxy)\b)`, "i").exec(afterName);
    if (!hit) {
      // a test-like line: a name, a number and then a unit (%, mg/dL, 10^3/uL, U/L, fL ...)
      if (valueMatch && /^[a-z][a-z0-9 ()./%^&,-]{2,50}?\s*[:\s]\s*\d[\d.,]*\s+(%|10\^|[a-zµμ]+\/[a-zµμ]+|[mµμnpk]?(g|iu|mol|eq|l)\b|fl\b)/i.test(line) && line.split(" ").length < 14 && !/\.\s*$/.test(line) &&
        !/page|date|age|id\b|no\.|time|ref|ratio|barcode|sample|interval|criteria/i.test(line)) {
        unknownLines.push(line);
      }
      continue;
    }
    if (!valueMatch) continue;
    const test = hit.test;
    if (seen.has(test.id)) continue; // keep the first reading of each test

    const raw = toNum(valueMatch[1]);
    const rest = afterName.slice(valueMatch.index + valueMatch[0].length);
    // a unit starts with a letter, %, / or a power of ten (10^3/uL); a bare number is the start of the range
    const unitMatch = /^\s*(?:[HL]\b\s*)?((?:10\^\d+\s*\/?\s*[a-zA-Zµμ]*|[a-zA-Zµμ%/][a-zA-Zµμ%/^0-9.*]*)(?:\s*\/\s*[a-zA-Zµμ]+)?)/.exec(rest);
    const printed = readRange(rest);

    let value = raw;
    let range: Range;
    let rangeSource: LabResult["rangeSource"];
    if (printed) {
      range = printed;
      rangeSource = "report";
    } else {
      range = defaultRange(test, sex);
      rangeSource = "standard";
      if (test.scale) value = test.scale(raw);
    }
    const status = judge(test, value, range, rangeSource === "report");
    // critical limits are in standard units, so scale the value before comparing
    const std = test.scale ? test.scale(raw) : raw;
    const critical = !!test.critical && (
      (test.critical.low !== undefined && std < test.critical.low) ||
      (test.critical.high !== undefined && std > test.critical.high));

    seen.add(test.id);
    results.push({ test, value, unitText: unitMatch ? unitMatch[1] : test.unit, range, rangeSource, status, critical, line });
  }
  return { results, unknownLines: unknownLines.slice(0, 20) };
}
