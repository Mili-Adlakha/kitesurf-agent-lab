// Minimal Gemini client over REST (no SDK). Set GEMINI_API_KEY; GEMINI_MODEL is optional.
export function hasLlm() {
  return !!process.env.GEMINI_API_KEY;
}

export async function askJson(prompt, { model = process.env.GEMINI_MODEL ?? "gemini-2.5-flash" } = {}) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Set GEMINI_API_KEY to use the LLM experiments.");
  const res = await fetch(
    `${process.env.GEMINI_BASE_URL ?? "https://generativelanguage.googleapis.com"}/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
      }),
      signal: AbortSignal.timeout(60_000),
    },
  );
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  const usage = data.usageMetadata ?? {};
  try {
    return { json: JSON.parse(text), usage };
  } catch {
    throw new Error(`Model did not return JSON: ${text.slice(0, 300)}`);
  }
}
