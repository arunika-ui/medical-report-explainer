// Optional serverless function (Vercel) that writes a short plain-English summary with an LLM.
// It only receives test names, values, units and ranges, never the report file or the patient's name.
// Set OPENAI_API_KEY in the Vercel project settings to switch it on (OPENAI_MODEL is optional).

const SYSTEM = `You explain blood test results to a member of the public in simple, calm, everyday English.
Rules:
- Use only the results given. Do not invent values or tests.
- Do not diagnose. Say what a result "can be linked to", not what the person "has".
- Never name medicines or doses.
- Group related results (for example several low blood-count values together).
- Mention which results are in range, briefly.
- End with one sentence recommending they discuss the results with a doctor.
- At most 180 words. No headings, no bullet points, no emojis.`;

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  const key = process.env.OPENAI_API_KEY;
  if (!key) return res.status(501).json({ error: "The AI summary is not switched on for this website yet. Everything else works without it." });

  const results = Array.isArray(req.body?.results) ? req.body.results.slice(0, 80) : [];
  if (!results.length) return res.status(400).json({ error: "No results to summarise." });
  const sex = req.body?.sex === "male" ? "male" : "female";
  const lines = results.map((r) => {
    const range = r.low != null && r.high != null ? `${r.low}-${r.high}` : r.high != null ? `<${r.high}` : r.low != null ? `>${r.low}` : "n/a";
    return `${String(r.test).slice(0, 60)}: ${Number(r.value)} ${String(r.unit).slice(0, 20)} (normal ${range}) -> ${String(r.status)}`;
  }).join("\n");

  try {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.3,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: `Adult ${sex}. Results:\n${lines}` },
        ],
      }),
    });
    if (!r.ok) return res.status(502).json({ error: "The AI service did not respond. Please try again later." });
    const data = await r.json();
    return res.status(200).json({ summary: data.choices?.[0]?.message?.content?.trim() || "" });
  } catch {
    return res.status(502).json({ error: "The AI service did not respond. Please try again later." });
  }
}
