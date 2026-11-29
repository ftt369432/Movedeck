import fs from 'node:fs';
import path from 'node:path';

export function loadLocalEnv(baseDir) {
  for (const fname of ['.env.local', '.env']) {
    const full = path.join(baseDir, fname);
    if (!fs.existsSync(full)) continue;
    const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (key && !process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

export async function parseWorkoutCaptionWithGemini(rawText) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return { usedAi: false, exercises: [] };
  }

  const prompt = `Extract exercises from this workout caption. Return ONLY valid JSON object: { "exercises": [ { "name": string, "sets": string, "reps": string, "restSec": number } ] }. No markdown code fences.\n\nCAPTION:\n${String(rawText).slice(0, 8000)}`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API ${res.status}: ${errText.slice(0, 140)}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  const parsed = JSON.parse(text);
  const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.exercises) ? parsed.exercises : [];

  return {
    usedAi: true,
    exercises: list.map((e) => ({
      name: String(e?.name || 'Exercise'),
      sets: String(e?.sets || '3'),
      reps: String(e?.reps || '12 reps'),
      restSec: Number(e?.restSec || 45),
    })),
  };
}
