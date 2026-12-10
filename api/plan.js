// Optional serverless function (Vercel): writes a one-day meal plan from the recommendation model's output.
// It receives only the findings, suggested food names and the user's answers, never the report or a name.
// Set OPENAI_API_KEY in the Vercel project settings to switch it on (OPENAI_MODEL is optional).

const SYSTEM = `You are a careful nutrition helper for people in India. You write a simple one-day meal plan
(breakfast, mid-morning, lunch, evening snack, dinner) from the findings and foods you are given.
Rules:
- Respect the diet exactly (vegetarian, vegan, eggetarian or non-vegetarian).
- Use the suggested foods and habits; prefer everyday Indian dishes.
- Do not diagnose, and never name medicines, supplements doses or brands.
- If something needs a doctor (for example supplements), say "ask your doctor".
- Plain, friendly English. At most 220 words. Short lines, no markdown headings, no emojis.`;

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  const key = process.env.OPENAI_API_KEY;
  if (!key) return res.status(501).json({ error: "The AI meal plan is not switched on for this website yet. All other recommendations work without it." });

  const findings = Array.isArray(req.body?.findings) ? req.body.findings.slice(0, 12) : [];
  if (!findings.length) return res.status(400).json({ error: "There is nothing to plan for." });
  const a = req.body?.answers || {};
  const clean = (x, n) => String(x ?? "").slice(0, n);
  const lines = findings.map((f) =>
    `- ${clean(f.title, 60)} (${clean(f.level, 10)}). Foods: ${(f.foods || []).slice(0, 8).map((x) => clean(x, 50)).join(", ")}. ` +
    `Limit: ${(f.limit || []).slice(0, 3).map((x) => clean(x, 50)).join(", ") || "none"}. Habits: ${(f.habits || []).slice(0, 4).map((x) => clean(x, 200)).join(" ")}`).join("\n");
  const about = `Adult ${req.body?.sex === "male" ? "male" : "female"}. Diet: ${clean(a.diet || "not given", 10)}. Tea with meals: ${a.teaWithMeals ? "yes" : "no/unknown"}. Pregnant: ${a.pregnant ? "yes" : "no/unknown"}.`;

  try {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.4,
        messages: [{ role: "system", content: SYSTEM }, { role: "user", content: `${about}\nFindings:\n${lines}` }],
      }),
    });
    if (!r.ok) return res.status(502).json({ error: "The AI service did not respond. Please try again later." });
    const data = await r.json();
    return res.status(200).json({ plan: data.choices?.[0]?.message?.content?.trim() || "" });
  } catch {
    return res.status(502).json({ error: "The AI service did not respond. Please try again later." });
  }
}
