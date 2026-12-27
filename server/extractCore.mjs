/**
 * MoveDeck Live Exercise, Multi-Photo & Social Workout Extractor
 * Zero external npm dependencies — runs on Node 20+ (local server & Netlify Functions).
 */
import { checkApifySocialRun, startApifySocialRun } from './apifySocial.mjs';
import { parseWorkoutCaptionWithGemini } from './geminiCaption.mjs';

const FETCH_TIMEOUT_MS = 4500;

export function extractUrlFromInput(rawInput = '') {
  const trimmed = String(rawInput).trim();
  const match = trimmed.match(/https?:\/\/[^\s<>"']+/i);
  if (match) return match[0].replace(/[.,!?;:)\]]+$/, '');
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(trimmed)) return `https://${trimmed}`;
  return '';
}

export function detectPlatform(urlStr) {
  try {
    const host = new URL(urlStr).hostname.toLowerCase().replace(/^www\./, '');
    if (host.includes('instagram.com') || host === 'instagr.am') return 'instagram';
    if (host.includes('tiktok.com')) return 'tiktok';
    if (host.includes('facebook.com') || host === 'fb.watch' || host === 'fb.com') return 'facebook';
    if (host.includes('youtube.com') || host === 'youtu.be') return 'youtube';
    if (host.includes('pinterest.com') || host === 'pin.it') return 'pinterest';
    if (host.includes('twitter.com') || host === 'x.com') return 'x';
    if (host.includes('reddit.com') || host === 'redd.it') return 'reddit';
    return 'web';
  } catch {
    return 'web';
  }
}

export function extractCreatorFromUrl(urlStr, platform) {
  try {
    const u = new URL(urlStr);
    const parts = u.pathname.split('/').filter(Boolean);
    if (platform === 'tiktok') {
      const handle = parts.find((p) => p.startsWith('@'));
      if (handle) return handle;
    }
    if (platform === 'instagram' && parts[0] && !['p', 'reel', 'reels', 'tv', 'stories', 'explore'].includes(parts[0])) {
      return `@${parts[0]}`;
    }
    if (platform === 'facebook' && parts[0] && !['reel', 'watch', 'share', 'photo', 'video', 'groups'].includes(parts[0])) {
      return parts[0];
    }
    if (platform === 'youtube' && parts[0]?.startsWith('@')) {
      return parts[0];
    }
    return u.hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function decodeHtmlEntities(str = '') {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveAbsoluteUrl(src, baseUrl) {
  if (!src) return '';
  const cleaned = decodeHtmlEntities(src).trim();
  if (!cleaned || cleaned.startsWith('data:') || cleaned.startsWith('javascript:')) return '';
  try {
    return new URL(cleaned, baseUrl).href;
  } catch {
    return '';
  }
}

function isUsefulPhotoUrl(url) {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  const lower = url.toLowerCase();
  if (lower.endsWith('.svg') || lower.includes('.svg?') || lower.endsWith('.ico')) return false;
  const junk = ['sprite', 'pixel', 'spacer', 'blank', 'favicon', 'logo', 'icon-', 'avatar', 'emoji', 'badge', '1x1'];
  return !junk.some((token) => lower.includes(token));
}

function getMetaContent(html, attrName, attrValue) {
  const pattern = new RegExp(
    `<meta[^>]*${attrName}=["']${attrValue}["'][^>]*content=["']([^"']+)["'][^>]*>|<meta[^>]*content=["']([^"']+)["'][^>]*${attrName}=["']${attrValue}["'][^>]*>`,
    'i'
  );
  const match = html.match(pattern);
  return decodeHtmlEntities(match?.[1] || match?.[2] || '');
}

function extractAllPhotosFromHtml(html, baseUrl, seedImages = []) {
  const seen = new Set();
  const photos = [];

  const add = (raw) => {
    const abs = resolveAbsoluteUrl(raw, baseUrl);
    if (abs && isUsefulPhotoUrl(abs) && !seen.has(abs)) {
      seen.add(abs);
      photos.push(abs);
    }
  };

  for (const s of seedImages) add(s);

  // Pull all og:image & twitter:image tags
  const metaImgRe = /<meta[^>]*(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image(?::src)?)["'][^>]*content=["']([^"']+)["'][^>]*>/gi;
  let m;
  while ((m = metaImgRe.exec(html)) !== null) {
    add(m[1]);
  }

  // Pull <img> src / data-src / data-lazy-src (skipping tiny widths < 120px)
  const imgTagRe = /<img\b([^>]+)>/gi;
  while ((m = imgTagRe.exec(html)) !== null && photos.length < 12) {
    const attrs = m[1];
    const widthMatch = attrs.match(/\bwidth=["']?(\d+)/i);
    if (widthMatch && Number(widthMatch[1]) > 0 && Number(widthMatch[1]) < 120) continue;

    const srcMatch =
      attrs.match(/\bdata-lazy-src=["']([^"']+)["']/i) ||
      attrs.match(/\bdata-src=["']([^"']+)["']/i) ||
      attrs.match(/\bsrc=["']([^"']+)["']/i);
    if (srcMatch?.[1]) add(srcMatch[1]);
  }

  return photos.slice(0, 12);
}

function extractExercisesFromJsonLd(html, baseUrl) {
  const exercises = [];
  const photos = [];
  let title = '';
  let description = '';
  let creator = '';

  const scriptRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim().replace(/^\uFEFF/, ''));
      const nodes = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.['@graph'])
          ? parsed['@graph']
          : [parsed];

      for (const node of nodes) {
        if (!node || typeof node !== 'object') continue;
        if (!title && node.headline) title = decodeHtmlEntities(node.headline);
        if (!title && node.name && node['@type'] !== 'WebSite' && node['@type'] !== 'Organization') {
          title = decodeHtmlEntities(node.name);
        }
        if (!description && node.description) description = decodeHtmlEntities(node.description);
        if (!creator && node.author) {
          creator = decodeHtmlEntities(
            typeof node.author === 'string'
              ? node.author
              : Array.isArray(node.author)
                ? node.author[0]?.name || ''
                : node.author.name || ''
          );
        }

        const imgs = Array.isArray(node.image) ? node.image : node.image ? [node.image] : [];
        for (const img of imgs) {
          const url = typeof img === 'string' ? img : img?.url || img?.contentUrl || '';
          if (url) photos.push(resolveAbsoluteUrl(url, baseUrl));
        }

        if (Array.isArray(node.step)) {
          for (const st of node.step) {
            const name = decodeHtmlEntities(typeof st === 'string' ? st : st?.name || st?.text || '');
            const stepImg = typeof st?.image === 'string' ? st.image : st?.image?.url || '';
            if (stepImg) photos.push(resolveAbsoluteUrl(stepImg, baseUrl));
            if (name) {
              exercises.push({
                name,
                sets: '3',
                reps: '12 reps',
                restSec: 45,
                photoUrl: resolveAbsoluteUrl(stepImg, baseUrl),
              });
            }
          }
        }
      }
    } catch {
      // ignore invalid JSON-LD blocks
    }
  }

  return { title, description, creator, exercises, photos };
}

function extractExercisesFromHeadings(html) {
  const results = [];
  const headingRe = /<(?:h[234]|li)[^>]*>([\s\S]*?)<\/(?:h[234]|li)>/gi;
  let m;
  while ((m = headingRe.exec(html)) !== null && results.length < 15) {
    const text = decodeHtmlEntities(m[1].replace(/<[^>]+>/g, ''));
    const looksNumbered = /^\d+[.)]\s+/.test(text);
    const looksExercise =
      /\b(squat|lunge|push[- ]?up|pull[- ]?up|plank|deadlift|row|press|curl|crunch|burpee|jumping jack|stretch|bridge|raise|dip|kick|march|walk|sets?|reps?|sec|min)\b/i.test(
        text
      );
    if ((looksNumbered || looksExercise) && text.length >= 4 && text.length <= 95) {
      const clean = text.replace(/^\d+[.)]\s*/, '').trim();
      if (!results.some((r) => r.name.toLowerCase() === clean.toLowerCase())) {
        results.push({
          name: clean,
          sets: '3',
          reps: '12 reps',
          restSec: 45,
          photoUrl: '',
        });
      }
    }
  }
  return results;
}

async function fetchYouTubeDescription(urlStr) {
  try {
    const res = await fetchWithTimeout(urlStr);
    if (!res.ok) return '';
    const html = await res.text();
    const m = html.match(/"shortDescription":"((?:\\.|[^"\\])*)"/);
    if (!m?.[1]) return '';
    return JSON.parse(`"${m[1]}"`);
  } catch {
    return '';
  }
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

async function tryOEmbed(urlStr, platform) {
  let endpoint = '';
  if (platform === 'tiktok') {
    endpoint = `https://www.tiktok.com/oembed?url=${encodeURIComponent(urlStr)}`;
  } else if (platform === 'youtube') {
    endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(urlStr)}&format=json`;
  }
  if (!endpoint) return null;
  try {
    const res = await fetchWithTimeout(endpoint, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      title: decodeHtmlEntities(data.title || ''),
      creator: decodeHtmlEntities(data.author_name || ''),
      imageUrl: data.thumbnail_url || '',
      sourceSite: data.provider_name || platform,
    };
  } catch {
    return null;
  }
}

export async function extractWorkoutFromUrl(rawInput) {
  const sourceUrl = extractUrlFromInput(rawInput);
  if (!sourceUrl) {
    throw new Error('Please paste a valid workout link from Instagram, TikTok, YouTube, Facebook, or a website.');
  }

  const platform = detectPlatform(sourceUrl);
  const fallbackCreator = extractCreatorFromUrl(sourceUrl, platform);
  const urlHost = new URL(sourceUrl).hostname.replace(/^www\./, '');

  const result = {
    sourceUrl,
    platform,
    title: '',
    description: '',
    imageUrl: '',
    photos: [],
    creator: fallbackCreator,
    creatorAvatarUrl: '',
    sourceSite: urlHost,
    durationMin: 25,
    exercises: [],
    extractionMethod: 'fallback',
    needsCaptionPaste: false,
  };

  if (platform === 'tiktok' || platform === 'youtube') {
    const oembed = await tryOEmbed(sourceUrl, platform);
    if (oembed) {
      result.title = oembed.title || result.title;
      result.creator = oembed.creator || result.creator;
      result.imageUrl = oembed.imageUrl || '';
      if (oembed.imageUrl) result.photos = [oembed.imageUrl];
      result.sourceSite = oembed.sourceSite || result.sourceSite;
      result.extractionMethod = 'oembed';
      if (platform === 'youtube') {
        const ytDesc = await fetchYouTubeDescription(sourceUrl);
        if (ytDesc) {
          result.description = ytDesc.slice(0, 600);
          const lines = ytDesc.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
          for (const line of lines) {
            const m = line.match(/^[-•*\d.)]*\s*(\d+)\s*[x×]\s*([^\s]+)\s+(.+)$/i);
            if (m) {
              result.exercises.push({ name: m[3].trim(), sets: m[1], reps: m[2].trim(), restSec: 45, photoUrl: '' });
            } else if (
              line.length >= 4 &&
              line.length <= 75 &&
              /\b(squat|lunge|push[- ]?up|pull[- ]?up|plank|deadlift|row|press|curl|crunch|burpee|stretch|bridge|raise|dip)\b/i.test(line)
            ) {
              result.exercises.push({
                name: line.replace(/^[-•*\d.)]+\s*/, '').trim(),
                sets: '3',
                reps: '12 reps',
                restSec: 45,
                photoUrl: '',
              });
            }
          }
        }
      }
      result.needsCaptionPaste = result.exercises.length === 0;
      const minMatch = result.title.match(/(\d+)\s*(?:min|minute)/i);
      if (minMatch) result.durationMin = Number(minMatch[1]);
      if (result.exercises.length > 0 || !process.env.APIFY_API_TOKEN) {
        return result;
      }
    }
  }

  const isSocialWall =
    platform === 'instagram' || platform === 'facebook' || platform === 'tiktok' || platform === 'youtube';
  if (isSocialWall && process.env.APIFY_API_TOKEN) {
    try {
      const runId = await startApifySocialRun(platform, sourceUrl);
      if (runId) {
        return {
          ...result,
          pendingRunId: runId,
          extractionMethod: 'apify-social',
          needsCaptionPaste: true,
        };
      }
    } catch {
      // Fall through to standard metadata fetch
    }
  }

  try {
    const response = await fetchWithTimeout(sourceUrl);
    if (response.ok) {
      const html = await response.text();
      const ld = extractExercisesFromJsonLd(html, sourceUrl);

      const ogTitle = getMetaContent(html, 'property', 'og:title') || getMetaContent(html, 'name', 'twitter:title');
      const ogDesc = getMetaContent(html, 'property', 'og:description') || getMetaContent(html, 'name', 'description');
      const ogSite = getMetaContent(html, 'property', 'og:site_name');
      const titleTag = decodeHtmlEntities(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '');

      result.title = ld.title || ogTitle || titleTag;
      result.description = ld.description || ogDesc;
      result.creator = ld.creator || result.creator;
      if (ogSite) result.sourceSite = ogSite;

      result.photos = extractAllPhotosFromHtml(html, sourceUrl, ld.photos);
      result.imageUrl = result.photos[0] || '';

      result.exercises = ld.exercises.length > 0 ? ld.exercises : extractExercisesFromHeadings(html);

      // Pair extracted photos with exercises that don't have one yet
      if (result.exercises.length > 0 && result.photos.length > 1) {
        result.exercises = result.exercises.map((ex, idx) => ({
          ...ex,
          photoUrl: ex.photoUrl || result.photos[idx + 1] || '',
        }));
      }

      const durationMatch = `${result.title} ${result.description}`.match(/(\d+)\s*(?:min|minute)/i);
      if (durationMatch) result.durationMin = Number(durationMatch[1]);

      if (result.title || result.photos.length > 0) {
        result.extractionMethod = result.exercises.length > 0 ? 'structured' : 'opengraph';
      }
    }
  } catch {
    // Graceful fallback
  }

  if (/^(instagram|log in|login|facebook|tiktok)$/i.test(result.title.trim())) {
    result.title = '';
  }

  if (!result.title) {
    const label = platform === 'web' ? urlHost : platform.charAt(0).toUpperCase() + platform.slice(1);
    result.title = result.creator && result.creator !== urlHost
      ? `Workout from ${result.creator} (${label})`
      : `Saved Workout from ${label}`;
  }

  if (result.exercises.length === 0) {
    result.needsCaptionPaste = true;
  }

  return result;
}

function fallbackParseWorkoutExercises(caption = '', photos = []) {
  const normalized = String(caption)
    .replace(/([1-9]\uFE0F?\u20E3)/g, '\n$1 ')
    .replace(/\s+[✅•▪︎▫︎▪️]\s+/g, '\n');
  const lines = normalized.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const exercises = [];
  const MOVE_RE = /\b(squat|lunge|press|row|plank|deadlift|curl|push-?up|pull-?up|pulldown|pull[- ]?down|face pull|swing|burpee|raise|fly|dip|crunch|extension|kickback|shrug)\b/i;

  for (const raw of lines) {
    const clean = raw.replace(/^[1-9]\uFE0F?\u20E3\s*/, '').replace(/^[-•*\d.)]+\s*/, '').trim();
    if (!clean || clean.length < 4 || clean.length > 90) continue;
    const isNumbered = /^[1-9]\uFE0F?\u20E3/.test(raw);
    if (isNumbered || MOVE_RE.test(clean)) {
      const namePart = clean.split(/[✅🔥💪🦍👇]/)[0].trim();
      if (namePart.length >= 4 && !exercises.some((e) => e.name.toLowerCase() === namePart.toLowerCase())) {
        exercises.push({
          name: namePart.replace(/[!.]$/, '').trim(),
          sets: '3',
          reps: '10-12 reps',
          restSec: 45,
          photoUrl: photos[exercises.length] || '',
        });
      }
    }
  }
  return exercises.slice(0, 15);
}

export async function finalizeWorkoutApifyRun(runId, baseResult) {
  const status = await checkApifySocialRun(runId);
  if (!status.done) return { done: false };
  const apifyData = status.item;
  const result = {
    ...baseResult,
    photos: Array.isArray(baseResult?.photos) ? baseResult.photos : [],
    exercises: Array.isArray(baseResult?.exercises) ? baseResult.exercises : [],
  };
  if (apifyData) {
    result.creator = apifyData.creator || result.creator;
    result.creatorAvatarUrl = apifyData.creatorAvatarUrl || result.creatorAvatarUrl || '';
    if (apifyData.photos?.length > 0) {
      result.photos = [...new Set([...apifyData.photos, ...(result.photos || [])])].slice(0, 12);
      result.imageUrl = result.photos[0] || result.imageUrl;
    }
    if (apifyData.title) result.title = apifyData.title;
    if (apifyData.caption || apifyData.videoUrl || (result.photos && result.photos.length > 0)) {
      result.description = (apifyData.caption || '').slice(0, 4000);
      result.extractionMethod = 'apify-social';
      try {
        const videoForAi = apifyData.hasTranscript ? '' : apifyData.videoUrl || '';
        const aiParsed = await parseWorkoutCaptionWithGemini(
          apifyData.caption || '',
          videoForAi,
          result.photos || []
        );
        if (aiParsed.usedAi) {
          if (aiParsed.title) result.title = aiParsed.title;
          if (aiParsed.summary) result.description = aiParsed.summary;
          if (aiParsed.durationMin) result.durationMin = aiParsed.durationMin;
          if (Array.isArray(aiParsed.exercises) && aiParsed.exercises.length > 0) {
            result.exercises = aiParsed.exercises.map((ex, idx) => ({
              ...ex,
              photoUrl: result.photos[idx] || '',
            }));
          }
        }
      } catch {
        // Fallback below
      }
      if (result.exercises.length === 0 && apifyData.caption) {
        result.exercises = fallbackParseWorkoutExercises(apifyData.caption, result.photos || []);
      }
    }
  }
  result.needsCaptionPaste = (result.exercises || []).length === 0;
  delete result.pendingRunId;
  return { done: true, data: result };
}
