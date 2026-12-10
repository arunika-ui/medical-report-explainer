import { useState } from "react";
import { Answers, Recommendation } from "./lib/model";
import { Sex } from "./lib/tests";

// Optional: an AI-written one-day meal plan built from the model's findings, foods and the user's answers.
// Only findings, food names and answers are sent (no report, no name). Needs OPENAI_API_KEY on the server.
export function AiPlan({ recs, answers, sex }: { recs: Recommendation[]; answers: Answers; sex: Sex }) {
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "error">("idle");

  async function ask() {
    setState("loading");
    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sex, answers,
          findings: recs.map((r) => ({ title: r.title, level: r.level, foods: r.foods.map((f) => f.food.name), limit: r.limit.map((l) => l.food.name), habits: r.habits })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "The AI meal plan is not available right now.");
      setText(data.plan); setState("idle");
    } catch (e) {
      setText(e instanceof Error ? e.message : "The AI meal plan is not available right now."); setState("error");
    }
  }

  return (
    <div className="card ai">
      <h3 className="rec-title">One-day meal plan (AI)</h3>
      {text ? <p className={state === "error" ? "error" : "ai-text"}>{text}</p> : (
        <p className="muted small">Turns the recommendations above into a simple Indian meal plan for one day, using your diet and answers.
          Only your findings and answers are sent, never the report or your name.</p>
      )}
      <button onClick={ask} disabled={state === "loading"}>{state === "loading" ? "Writing…" : text ? "Make another plan" : "Make my meal plan"}</button>
    </div>
  );
}
