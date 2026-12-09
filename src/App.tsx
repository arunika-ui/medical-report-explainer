import { useMemo, useRef, useState } from "react";
import { parseReport, LabResult } from "./lib/parser";
import { fileToText } from "./lib/extract";
import { SAMPLE_REPORT } from "./lib/sample";
import { PANEL_ORDER, Sex } from "./lib/tests";
import { counts, doctorAdvice, doctorQuestions, fmt, statusWord, URGENCY_TEXT } from "./lib/advice";
import { RangeBar } from "./RangeBar";

type Stage = "start" | "reading" | "done";

export default function App() {
  const [sex, setSex] = useState<Sex>("female");
  const [text, setText] = useState("");
  const [stage, setStage] = useState<Stage>("start");
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [aiText, setAiText] = useState("");
  const [aiState, setAiState] = useState<"idle" | "loading" | "error">("idle");
  const fileInput = useRef<HTMLInputElement>(null);

  const parsed = useMemo(() => (text ? parseReport(text, sex) : null), [text, sex]);
  const results = parsed?.results ?? [];
  const c = counts(results);
  const advice = doctorAdvice(results);
  const questions = doctorQuestions(results);

  async function handleFile(file: File) {
    setError(""); setAiText(""); setStage("reading"); setProgress("Opening your report…");
    try {
      const t = await fileToText(file, setProgress);
      setText(t);
      setStage("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong while reading the file.");
      setStage("start");
    }
  }

  function analyseText(t: string) {
    setError(""); setAiText("");
    setText(t);
    setStage("done");
  }

  async function aiSummary() {
    setAiState("loading");
    try {
      const res = await fetch("/api/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sex,
          results: results.map((r) => ({
            test: r.test.name, value: r.value, unit: r.unitText, status: r.status,
            low: r.range.low ?? null, high: r.range.high ?? null,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "The AI summary is not available right now.");
      setAiText(data.summary);
      setAiState("idle");
    } catch (e) {
      setAiText(e instanceof Error ? e.message : "The AI summary is not available right now.");
      setAiState("error");
    }
  }

  function reset() {
    setText(""); setStage("start"); setAiText(""); setError(""); setEditOpen(false); setPasteOpen(false);
  }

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
            Upload your lab report and see every value explained in simple words: what it measures, whether yours is
            in range, which kind of doctor to talk to, and what to ask them.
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
              {stage === "reading" ? (
                <p className="reading">{progress}</p>
              ) : (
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

            {pasteOpen && (
              <PasteBox onSubmit={analyseText} />
            )}
            {error && <p className="error">{error}</p>}
          </section>

          <section className="how">
            <div><b>1. Upload</b><p>PDF from the lab, or a clear photo of the printed report.</p></div>
            <div><b>2. We read it</b><p>Each test is matched with your lab's own reference range.</p></div>
            <div><b>3. You understand it</b><p>Plain-language meaning, the right doctor, and questions to ask.</p></div>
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
              <p>This can happen with blurry photos or unusual report layouts. Check the text we read below and fix it,
                or paste the values in like this: <code>Hemoglobin 12.5 g/dL 12.0 - 15.0</code></p>
              <PasteBox initial={text} onSubmit={analyseText} />
            </section>
          ) : (
            <>
              {c.critical > 0 && (
                <div className="banner danger">
                  <b>Some values are far outside the normal range.</b> Please contact a doctor soon, even if you feel well:{" "}
                  {results.filter((r) => r.critical).map((r) => `${r.test.name} ${fmt(r.value)} ${r.unitText}`).join(", ")}.
                </div>
              )}

              <section className="summary">
                <Stat n={results.length} label="tests found" />
                <Stat n={c.normal} label="in normal range" tone="ok" />
                <Stat n={c.borderline} label="slightly outside" tone="warn" />
                <Stat n={c.out} label="outside range" tone="bad" />
              </section>

              <div className="two-col">
                <section className="card">
                  <h2>Who to talk to</h2>
                  {advice.length === 0 ? (
                    <p>All the tests we found are within range. Keep the report for your next routine check-up.</p>
                  ) : (
                    advice.map((a) => (
                      <div key={a.doctor} className={`advice ${a.urgency}`}>
                        <div className="advice-top">
                          <b>{a.doctor}</b>
                          <span className={`pill ${a.urgency}`}>{URGENCY_TEXT[a.urgency]}</span>
                        </div>
                        <p className="muted">Because of: {a.because.map((r) => `${r.test.name} (${statusWord(r)})`).join(", ")}</p>
                      </div>
                    ))
                  )}
                </section>

                <section className="card">
                  <h2>Questions to ask your doctor</h2>
                  {questions.length === 0 ? <p>No questions needed. Everything we found is in range.</p> : (
                    <>
                      <ol className="questions">{questions.map((q) => <li key={q}>{q}</li>)}</ol>
                      <button className="secondary no-print" onClick={() => navigator.clipboard?.writeText(questions.map((q, i) => `${i + 1}. ${q}`).join("\n"))}>
                        Copy questions
                      </button>
                    </>
                  )}
                </section>
              </div>

              <section className="card ai no-print">
                <h2>Plain-English summary</h2>
                {aiText ? <p className={aiState === "error" ? "error" : "ai-text"}>{aiText}</p> : (
                  <p className="muted">Optional. Writes a short summary of your results with AI. Only the test names, values and ranges
                    are sent, never your name or the report file.</p>
                )}
                <button onClick={aiSummary} disabled={aiState === "loading"}>
                  {aiState === "loading" ? "Writing…" : aiText ? "Write it again" : "Write a summary"}
                </button>
              </section>

              <div className="list-head">
                <h2>All results</h2>
                <label className="no-print"><input type="checkbox" checked={onlyFlagged} onChange={(e) => setOnlyFlagged(e.target.checked)} /> Show only values outside range</label>
              </div>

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
                  <p className="muted">These tests are not explained here yet. Ask your doctor about them.</p>
                </details>
              )}

              <details className="card no-print" open={editOpen} onToggle={(e) => setEditOpen((e.target as HTMLDetailsElement).open)}>
                <summary>Check or correct the text we read from your report</summary>
                <p className="muted">Photos can be misread. If a number looks wrong above, fix it here and press "Explain again".</p>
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

function Stat({ n, label, tone }: { n: number; label: string; tone?: "ok" | "warn" | "bad" }) {
  return <div className={`stat ${tone ?? ""}`}><span className="n">{n}</span><span>{label}</span></div>;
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
  const tip = r.status.includes("low") ? t.tips?.low : r.status.includes("high") ? t.tips?.high : undefined;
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
          {r.status === "normal" && <p>Your value is within the range, so there is nothing to worry about for this test.</p>}
          {tip && <p><b>General tip:</b> {tip}</p>}
          <p className="evidence">
            Normal range used: {rangeText} {r.unitText} ({r.rangeSource === "report" ? "printed on your report" : "standard adult range, because your report did not print one"}).
            Read from: <code>{r.line}</code>
          </p>
        </div>
      )}
    </div>
  );
}
