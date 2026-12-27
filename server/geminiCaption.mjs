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

async function fetchVideoInlinePart(videoUrl) {
  if (!videoUrl || !/^https?:\/\//i.test(videoUrl)) return null;
  try {
    const res = await fetch(videoUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const cl = Number(res.headers.get('content-length') || 0);
    if (cl > 15 * 1024 * 1024) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > 15 * 1024 * 1024) return null;
    return { inlineData: { mimeType: 'video/mp4', data: buf.toString('base64') } };
  } catch {
    return null;
  }
}

async function fetchPhotoInlineParts(photos = []) {
  const urls = (Array.isArray(photos) ? photos : []).filter((u) => typeof u === 'string' && /^https?:\/\//i.test(u)).slice(0, 8);
  if (urls.length === 0) return [];
  const results = await Promise.all(
    urls.map(async (u) => {
      try {
        const res = await fetch(u, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
          signal: AbortSignal.timeout(4500),
        });
        if (!res.ok) return null;
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length === 0 || buf.length > 2 * 1024 * 1024) return null;
        const mimeType = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
        return { inlineData: { mimeType, data: buf.toString('base64') } };
      } catch {
        return null;
      }
    })
  );
  return results.filter(Boolean);
}

export async function parseWorkoutCaptionWithGemini(rawText, videoUrl = '', photos = []) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return { usedAi: false, exercises: [] };
  }

  const prompt = `You are a fitness routine formatter. CAREFULLY READ ALL ON-SCREEN TEXT IN EVERY ATTACHED CAROUSEL PHOTO / SLIDE (such as "1- ...", "3- Farmers carry", sets/reps overlays), watch/listen to the attached video (if present), AND read the caption below.
CRITICAL: Extract EVERY single exercise shown, written on the photos, spoken aloud, or listed in the caption — in exact order! If photos show numbered moves (1, 2, 3, 4, 5, 6...), include ALL of them.
Return ONLY a valid JSON object with keys:
- "title": a clean, concise workout name (3-7 words, NO clickbait hooks or hashtags)
- "summary": a clean 1-2 sentence description of what the workout trains (no hashtags)
- "durationMin": estimated workout minutes as a number (e.g. 20)
- "exercises": array of { "name": string, "sets": string, "reps": string, "restSec": number } (if sets/reps aren't stated, use sensible defaults like "3" and "10-12 reps")

CAPTION / TRANSCRIPT:
${String(rawText || '').slice(0, 8000)}`;

  const [photoParts, videoPart] = await Promise.all([
    fetchPhotoInlineParts(photos),
    photos.length > 1 ? Promise.resolve(null) : fetchVideoInlinePart(videoUrl),
  ]);
  const parts = [...photoParts, ...(videoPart ? [videoPart] : []), { text: prompt }];

  for (const model of ['gemini-3.5-flash-lite', 'gemini-3.8-flash']) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(videoPart || photoParts.length ? 28000 : 12000),
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
      if (!res.ok) continue;

      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.exercises) ? parsed.exercises : [];

      return {
        usedAi: true,
        title: typeof parsed.title === 'string' ? parsed.title.trim() : undefined,
        summary: typeof parsed.summary === 'string' ? parsed.summary.trim() : undefined,
        durationMin: typeof parsed.durationMin === 'number' && parsed.durationMin > 0 ? parsed.durationMin : undefined,
        exercises: list.map((e) => ({
          name: String(e?.name || 'Exercise'),
          sets: String(e?.sets || '3'),
          reps: String(e?.reps || '12 reps'),
          restSec: Number(e?.restSec || 45),
        })),
      };
    } catch {
      // try fallback model
    }
  }

  return { usedAi: false, exercises: [] };
}
