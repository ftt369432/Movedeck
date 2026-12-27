import type { ExerciseItem, ExtractedWorkoutPayload, SocialPlatform } from '../types/workout';
import { getAccessToken } from './supabaseSync';

async function authJsonHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = await getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export const PLATFORM_LABELS: Record<SocialPlatform, { label: string; badgeClass: string }> = {
  instagram: { label: 'Instagram', badgeClass: 'bg-pink-500/15 text-pink-500 border-pink-500/30' },
  tiktok: { label: 'TikTok', badgeClass: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30' },
  facebook: { label: 'Facebook', badgeClass: 'bg-blue-500/15 text-blue-500 border-blue-500/30' },
  youtube: { label: 'YouTube', badgeClass: 'bg-red-500/15 text-red-500 border-red-500/30' },
  pinterest: { label: 'Pinterest', badgeClass: 'bg-rose-500/15 text-rose-500 border-rose-500/30' },
  x: { label: 'X / Twitter', badgeClass: 'bg-slate-500/15 text-slate-400 border-slate-500/30' },
  reddit: { label: 'Reddit', badgeClass: 'bg-orange-500/15 text-orange-500 border-orange-500/30' },
  web: { label: 'Website', badgeClass: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30' },
};

const CLOUD_API_ORIGIN = import.meta.env.VITE_API_BASE_URL || 'https://movedeck-app.netlify.app';

function apiUrl(path: string): string {
  const host = window.location.hostname;
  const isLocalDev = (host === 'localhost' || host === '127.0.0.1') && window.location.port !== '';
  const isRemoteWeb = host !== 'localhost' && host !== '127.0.0.1' && window.location.protocol.startsWith('http');
  return isLocalDev || isRemoteWeb ? path : `${CLOUD_API_ORIGIN}${path}`;
}

const PROXY_CDN_RE = /^https?:\/\/[^/]*(fbcdn\.net|cdninstagram\.com|tiktokcdn\.com|muscdn\.com)/i;

export function resolveDisplayImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (PROXY_CDN_RE.test(url)) {
    return apiUrl(`/api/image-proxy?url=${encodeURIComponent(url)}`);
  }
  return url;
}

export async function fetchExtractedWorkout(rawUrl: string): Promise<ExtractedWorkoutPayload> {
  const res = await fetch(apiUrl('/api/extract'), {
    method: 'POST',
    headers: await authJsonHeaders(),
    body: JSON.stringify({ url: rawUrl }),
  });
  const text = await res.text();
  let json: any;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('Extractor server returned an unexpected response. Please try again in a moment.');
  }
  if (!res.ok || !json.ok) {
    throw new Error(json.error || 'Could not read that link. Double-check the URL and try again.');
  }
  const initial = json.data as ExtractedWorkoutPayload & { pendingRunId?: string };
  if (!initial.pendingRunId) return initial;

  const runId = initial.pendingRunId;
  for (let i = 0; i < 16; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const pollRes = await fetch(apiUrl('/api/extract-status'), {
      method: 'POST',
      headers: await authJsonHeaders(),
      body: JSON.stringify({ runId, baseResult: initial }),
    });
    if (pollRes.ok) {
      const pollJson = await pollRes.json();
      if (pollJson.done && pollJson.data) {
        return pollJson.data as ExtractedWorkoutPayload;
      }
    }
  }
  return initial;
}

/**
 * Deterministic zero-API workout caption parser (e.g. "3x12 Goblet Squats", "45 sec Plank", "Push-ups 3 sets of 10").
 */
export function parseWorkoutCaptionOffline(rawText: string): ExerciseItem[] {
  const normalized = rawText
    .replace(/([1-9]\uFE0F?\u20E3)/g, '\n$1 ')
    .replace(/\s+[✅•▪︎▫︎▪️]\s+/g, '\n');
  const lines = normalized
    .split(/\r?\n/)
    .map((l) => l.replace(/^[1-9]\uFE0F?\u20E3\s*/, '').replace(/^[-•*▪︎▫︎▪️\d+.)]+\s*/, '').trim())
    .filter((l) => l.length > 3 && !l.startsWith('#'));

  const items: ExerciseItem[] = [];

  for (const line of lines) {
    // Pattern 1: "3x12 Squats" or "4 x 10 Dumbbell Rows"
    const setsXReps = line.match(/^(\d+)\s*[x×]\s*(\d+(?:-\d+)?(?:\s*(?:sec|s|min|reps|each|per side))?)\s+(.+)$/i);
    if (setsXReps) {
      items.push({ name: setsXReps[3].trim(), sets: setsXReps[1], reps: setsXReps[2].trim(), restSec: 45 });
      continue;
    }

    // Pattern 2: "Squats - 3x12" or "Plank: 45 sec"
    const nameFirst = line.match(/^(.+?)\s*[-–:|]\s*(\d+)\s*[x×]\s*(\d+(?:-\d+)?(?:\s*(?:sec|s|min|reps))?)$/i);
    if (nameFirst) {
      items.push({ name: nameFirst[1].trim(), sets: nameFirst[2], reps: nameFirst[3].trim(), restSec: 45 });
      continue;
    }

    // Pattern 3: "45 sec Jumping Jacks"
    const timed = line.match(/^(\d+\s*(?:sec|seconds|s|min|minutes))\s+(.+)$/i);
    if (timed) {
      items.push({ name: timed[2].trim(), sets: '3', reps: timed[1].trim(), restSec: 30 });
      continue;
    }

    // Only treat short lines as exercises if they look like a movement (not narrative prose sentences)
    const looksLikeProse = /[.!?]$/.test(line) && !/\b(squat|press|push|pull|curl|row|plank|lunge|deadlift|raise|fly|dip|crunch|burpee|swing|jump|stretch|sprint|bridge|kick|twist|hold|clean|snatch|kettlebell|dumbbell|barbell)\b/i.test(line);
    if (!looksLikeProse && line.length <= 60 && line.split(/\s+/).length <= 7) {
      items.push({ name: line, sets: '3', reps: '12 reps', restSec: 45 });
    }
  }

  return items;
}

export interface PolishedWorkoutResult {
  title?: string;
  summary?: string;
  durationMin?: number;
  exercises: ExerciseItem[];
  usedAi: boolean;
}

/**
 * Calls our secure server-side /api/parse-caption endpoint (uses server GEMINI_API_KEY — never exposed to browser),
 * returning full top-to-bottom structured fields (title, summary, durationMin, exercises).
 */
export async function polishWorkoutWithServerAi(rawText: string, photos: string[] = []): Promise<PolishedWorkoutResult | null> {
  try {
    const res = await fetch(apiUrl('/api/parse-caption'), {
      method: 'POST',
      headers: await authJsonHeaders(),
      body: JSON.stringify({ text: rawText, photos }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.ok && json.data?.usedAi) {
        return {
          title: typeof json.data.title === 'string' && json.data.title.trim() ? json.data.title.trim() : undefined,
          summary: typeof json.data.summary === 'string' && json.data.summary.trim() ? json.data.summary.trim() : undefined,
          durationMin: typeof json.data.durationMin === 'number' && json.data.durationMin > 0 ? json.data.durationMin : undefined,
          exercises: Array.isArray(json.data.exercises) ? (json.data.exercises as ExerciseItem[]) : [],
          usedAi: true,
        };
      }
    }
  } catch {
    // Graceful fallback
  }
  return null;
}

/**
 * Calls our secure server-side /api/parse-caption endpoint (uses server GEMINI_API_KEY — never exposed to browser),
 * with automatic instant offline fallback.
 */
export async function parseWorkoutCaptionWithServerAi(rawText: string): Promise<ExerciseItem[]> {
  const polished = await polishWorkoutWithServerAi(rawText);
  if (polished && polished.exercises.length) {
    return polished.exercises;
  }
  return parseWorkoutCaptionOffline(rawText);
}
