export const TASKS: Record<string, string> = {
  headline: 'Write three short, factual headline options for this news text. Do not add facts. Text:\n',
  summary: 'Write a two-sentence neutral summary of this news text. Do not add facts. Text:\n',
  translate_te: 'Translate this news text into natural Telugu. Keep names and numbers unchanged. Text:\n',
};
/** Calls Gemini on the server only. The key never reaches the browser. */
export async function geminiDraft(prompt: string, model: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('disabled');
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 400, temperature: 0.4 } }),
  });
  if (!r.ok) throw new Error('upstream ' + r.status);
  const j = await r.json();
  return String(j?.candidates?.[0]?.content?.parts?.[0]?.text ?? '').slice(0, 4000);
}
