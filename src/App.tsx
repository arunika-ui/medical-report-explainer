import { useMemo, useRef, useState } from "react";
import { parseReport, LabResult } from "./lib/parser";
import { fileToText } from "./lib/extract";
import { SAMPLE_REPORT } from "./lib/sample";
import { PANEL_ORDER, Sex } from "./lib/tests";
import { fmt, statusWord } from "./lib/advice";
import { Answers, recommend, relevantQuestions, Recommendation, FOOD_SOURCE } from "./lib/model";
import { RangeBar } from "./RangeBar";
import { Questions } from "./Questions";
import { Doctors } from "./Doctors";
import { AiPlan } from "./AiPlan";

type Stage = "start" | "reading" | "done";

export default function App() {
  const [sex, setSex] = useState<Sex>("female");
  const [text, setText] = useState("");
  const [stage, setStage] = useState<Stage>("start");
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [answers, setAnswers] = useState<Answers>({});
  const fileInput = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => (text ? parseReport(text, sex) : null), [text, sex]);
  const results = parsed?.results ?? [];
  const recs = useMemo(() => recommend(results, sex, answers), [results, sex, answers]);
  const asked = relevantQuestions(recs, sex);
  const critical = results.filter((r) => r.critical);

  async function handleFile(file: File) {
    setError(""); setStage("reading"); setProgress("Opening your report…");
    try {
      setText(await fileToText(file, setProgress));
      setStage("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong while reading the file.");
      setStage("start");
    }
  }

  function analyseText(t: string) { setError(""); setText(t); setStage("done"); }
  function reset() { setText(""); setStage("start"); setError(""); setPasteOpen(false); setAnswers({}); }

  return (
    <div className="page">
      <header className="top">
        <div className="brand">
          <img src="/favicon.svg" alt="" width={28} height={28} />
          <span>Report Explainer</span>
        </div>
        <span className="privacy">Your report is read on your own device. It is not uploaded anywhere.</span>
      </header>

      {stage !== "done" && (
        <main className="intro">
          <h1>Understand your blood test report</h1>
          <p className="lead">
            Upload your lab report to see every result explained in simple words, find out which deficiencies your
            results point to, get food and lifestyle recommendations that fit your diet, and find doctors near you.
          </p>

          <section className="card upload">
            <div className="sex">
              <span>Results are compared with ranges for:</span>
              <label><input type="radio" checked={sex === "female"} onChange={() => setSex("female")} /> Female</label>
              <label><input type="radio" checked={sex === "male"} onChange={() => setSex("male")} /> Male</label>
            </div>
            <div
              className="drop"
              onClick={() => fileInput.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
              role="button" tabIndex={0}
              onKeyDown={(e) => { if (e.key === "Enter") fileInput.current?.click(); }}
            >
              {stage === "reading" ? <p className="reading">{progress}</p> : (
                <>
                  <p className="drop-main">Drop your report here, or click to choose a file</p>
                  <p className="muted">PDF, photo (JPG / PNG) or text file</p>
                </>
              )}
              <input ref={fileInput} type="file" hidden accept=".pdf,image/*,.txt"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }} />
            </div>
            <div className="alt-actions">
              <button className="link" onClick={() => setPasteOpen(!pasteOpen)}>Paste the report text instead</button>
              <span className="muted">·</span>
              <button className="link" onClick={() => analyseText(SAMPLE_REPORT)}>Try a sample report</button>
            </div>
            {pasteOpen && <PasteBox onSubmit={analyseText} />}
            {error && <p className="error">{error}</p>}
          </section>

          <section className="how">
            <div><b>1. Your results</b><p>Every test explained, with your lab's own normal range.</p></div>
            <div><b>2. Recommendations</b><p>What your results point to, and foods and habits that fit your diet.</p></div>
            <div><b>3. Doctors near you</b><p>Clinics and specialists close to you, on the map.</p></div>
          </section>
        </main>
      )}

      {stage === "done" && parsed && (
        <main className="results">
          <div className="results-head">
            <h1>Your report, explained</h1>
            <div className="head-actions no-print">
              <button onClick={() => window.print()}>Print / save as PDF</button>
              <button className="secondary" onClick={reset}>Check another report</button>
            </div>
          </div>

          {results.length === 0 ? (
            <section className="card">
              <h2>We couldn't find any tests in this report</h2>
              <p>This can happen with blurry photos or unusual layouts. Check the text we read below and fix it,
                or paste values like this: <code>Hemoglobin 12.5 g/dL 12.0 - 15.0</code></p>
              <PasteBox initial={text} onSubmit={analyseText} />
            </section>
          ) : (
            <>
              {critical.length > 0 && (
                <div className="banner danger">
                  <b>Some values are far outside the normal range.</b> Please contact a doctor soon, even if you feel well:{" "}
                  {critical.map((r) => `${r.test.name} ${fmt(r.value)} ${r.unitText}`).join(", ")}.
                </div>
              )}

              {/* 1. Test results */}
              <section className="block">
                <div className="list-head">
                  <h2>1. Your test results</h2>
                  <label className="no-print"><input type="checkbox" checked={onlyFlagged} onChange={(e) => setOnlyFlagged(e.target.checked)} /> Show only values outside range</label>
                </div>
                <p className="muted small">{results.length} tests found · {results.filter((r) => r.status !== "normal").length} outside the normal range. Tap a test to see what it means.</p>
                {PANEL_ORDER.map((panel) => {
                  const rows = results.filter((r) => r.test.panel === panel && (!onlyFlagged || r.status !== "normal"));
                  if (!rows.length) return null;
                  return (
                    <section key={panel} className="panel">
                      <h3>{panel}</h3>
                      {rows.map((r) => <ResultRow key={r.test.id} r={r} />)}
                    </section>
                  );
                })}
                {parsed.unknownLines.length > 0 && (
                  <details className="card unknown">
                    <summary>{parsed.unknownLines.length} line(s) we could not match to a known test</summary>
                    <ul>{parsed.unknownLines.map((l) => <li key={l}><code>{l}</code></li>)}</ul>
                  </details>
                )}
              </section>

              {/* 2. Findings */}
              <section className="block">
                <h2>2. What your results point to</h2>
                {recs.length === 0 ? <p>None of the tests we found point to a deficiency or a problem. Keep the report for your next check-up.</p> : (
                  <div className="findings">
                    {recs.map((r) => (
                      <a key={r.id} href={`#rec-${r.id}`} className={`finding ${r.level}`}>
                        <span className={`pill ${r.level === "likely" ? "routine" : "checkup"}`}>{r.level === "likely" ? "Likely" : "Possible"}</span>
                        <b>{r.title}</b>
                        <span className="muted small">Based on: {r.evidence.map((e) => `${e.test.name} ${fmt(e.value)}`).join(", ")}</span>
                      </a>
                    ))}
                  </div>
                )}
              </section>

              {recs.length > 0 && (
                <>
                  {/* 3. Questions */}
                  <section className="block no-print">
                    <h2>3. A few questions about you</h2>
                    <p className="muted small">Your answers make the recommendations below fit your diet and habits. They stay on this page.</p>
                    <Questions sex={sex} asked={asked} answers={answers} onChange={setAnswers} />
                  </section>

                  {/* 4. Recommendations */}
                  <section className="block">
                    <h2>4. Your recommendations</h2>
                    {recs.map((r) => <RecCard key={r.id} r={r} />)}
                    <div className="no-print"><AiPlan recs={recs} answers={answers} sex={sex} /></div>
                    <p className="muted small">Food values: {FOOD_SOURCE}. Daily needs: NIH Office of Dietary Supplements (adults 19–50).
                      These are general suggestions; they do not replace treatment. Supplements and medicines should come from your doctor.</p>
                  </section>
                </>
              )}

              {/* 5. Doctors */}
              <section className="block no-print">
                <h2>{recs.length ? "5." : "3."} Doctors near you</h2>
                <Doctors wanted={[...new Set(recs.map((r) => r.doctor.search).concat("general physician"))]} />
              </section>

              <details className="card no-print">
                <summary>Check or correct the text we read from your report</summary>
                <p className="muted">Photos can be misread. If a number looks wrong, fix it here and press "Explain again".</p>
                <PasteBox initial={text} onSubmit={analyseText} button="Explain again" />
              </details>
            </>
          )}
        </main>
      )}

      <footer className="foot">
        <p><b>This is not medical advice.</b> Report Explainer gives general information to help you understand your
          report and talk to your doctor. It cannot diagnose any condition. Lab ranges vary, and only a doctor who knows
          your history can interpret your results. In an emergency, call 112.</p>
        <p className="muted">Made by Arunika Jain · Manipal University Jaipur</p>
      </footer>
    </div>
  );
}

function RecCard({ r }: { r: Recommendation }) {
  return (
    <article id={`rec-${r.id}`} className="card rec">
      <div className="rec-head">
        <h3 className="rec-title">{r.title}</h3>
        <span className={`pill ${r.level === "likely" ? "routine" : "checkup"}`}>{r.level === "likely" ? "Likely" : "Possible"}</span>
      </div>
      <p>{r.explain}</p>
      {r.foods.length > 0 && (
        <>
          <h4>Foods that help</h4>
          <table className="foods">
            <thead><tr><th>Food</th><th>Serving</th><th>Gives</th><th>% of daily need</th></tr></thead>
            <tbody>
              {r.foods.map((f) => (
                <tr key={f.food.id}>
                  <td>{f.food.name}</td>
                  <td>{f.food.serving}</td>
                  <td>{fmt(f.amount)} {f.unit}</td>
                  <td><span className="meter"><span style={{ width: `${Math.min(f.percent, 100)}%` }} /></span> {f.percent}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {r.limit.length > 0 && (
        <p className="limit"><b>Cut down on:</b> {r.limit.map((l) => `${l.food.name} (${l.why})`).join("; ")}.</p>
      )}
      <h4>What you can do</h4>
      <ul className="habits">{r.habits.map((h) => <li key={h}>{h}</li>)}</ul>
      <div className="rec-foot">
        <p><b>Tests to ask about:</b> {r.tests.join("; ")}.</p>
        <p><b>Who to see:</b> {r.doctor.who}.</p>
      </div>
    </article>
  );
}

function PasteBox({ initial = "", onSubmit, button = "Explain" }: { initial?: string; onSubmit: (t: string) => void; button?: string }) {
  const [t, setT] = useState(initial);
  return (
    <div className="paste">
      <textarea value={t} onChange={(e) => setT(e.target.value)} rows={10}
        placeholder={"One test per line, for example:\nHemoglobin 11.2 g/dL 12.0 - 15.0\nTSH 5.6 µIU/mL 0.4 - 4.5"} />
      <button onClick={() => onSubmit(t)} disabled={!t.trim()}>{button}</button>
    </div>
  );
}

function ResultRow({ r }: { r: LabResult }) {
  const [open, setOpen] = useState(r.status !== "normal");
  const t = r.test;
  const meaning = r.status.includes("low") ? t.low : r.status.includes("high") ? t.high : undefined;
  const rangeText =
    r.range.low !== undefined && r.range.high !== undefined ? `${fmt(r.range.low)} – ${fmt(r.range.high)}`
      : r.range.high !== undefined ? `below ${fmt(r.range.high)}` : `above ${fmt(r.range.low!)}`;
  return (
    <div className={`row ${r.status}`}>
      <button className="row-main" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="name">{t.name}</span>
        <span className="value">{fmt(r.value)} <small>{r.unitText}</small></span>
        <span className={`chip ${r.status}`}>{statusWord(r)}</span>
        <RangeBar value={r.value} range={r.range} status={r.status} />
      </button>
      {open && (
        <div className="row-detail">
          <p><b>What it is:</b> {t.what}</p>
          {meaning && <p><b>What a {statusWord(r)} result can mean:</b> {meaning}</p>}
          {r.status === "normal" && <p>Your value is within the range.</p>}
          <p className="evidence">
            Normal range used: {rangeText} {r.unitText} ({r.rangeSource === "report" ? "printed on your report" : "standard adult range, because your report did not print one"}).
            Read from: <code>{r.line}</code>
          </p>
        </div>
      )}
    </div>
  );
}
