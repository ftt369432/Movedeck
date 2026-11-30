/**
 * Apify Social Proxy & Actor Extractor (Instagram, TikTok, Facebook, YouTube)
 * Activates automatically when APIFY_API_TOKEN is set in server env (.env.local / Netlify).
 */

const APIFY_TIMEOUT_MS = 22000;

function getActorConfig(platform, sourceUrl) {
  switch (platform) {
    case 'instagram':
      return {
        actor: 'apify~instagram-scraper',
        input: { directUrls: [sourceUrl], resultsType: 'posts', resultsLimit: 1 },
      };
    case 'tiktok':
      return {
        actor: 'clockworks~tiktok-scraper',
        input: { postURLs: [sourceUrl], resultsPerPage: 1 },
      };
    case 'facebook':
      return {
        actor: 'apify~facebook-posts-scraper',
        input: { startUrls: [{ url: sourceUrl }], resultsLimit: 1 },
      };
    case 'youtube':
      return {
        actor: 'streamers~youtube-scraper',
        input: { startUrls: [{ url: sourceUrl }], maxResults: 1 },
      };
    default:
      return null;
  }
}

function pickFirstString(...vals) {
  for (const v of vals) {
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return '';
}

function collectImages(item) {
  const urls = [];
  const add = (u) => {
    if (typeof u === 'string' && /^https?:\/\//i.test(u) && !urls.includes(u)) {
      urls.push(u);
    }
  };
  add(item.displayUrl);
  add(item.thumbnailUrl);
  add(item.coverUrl);
  add(item.videoMeta?.coverUrl);
  if (Array.isArray(item.images)) item.images.forEach(add);
  if (Array.isArray(item.media)) {
    item.media.forEach((m) => add(m?.thumbnail || m?.image?.uri || m?.url));
  }
  if (Array.isArray(item.childPosts)) {
    item.childPosts.forEach((c) => add(c?.displayUrl));
  }
  return urls.slice(0, 12);
}

export async function fetchSocialViaApify(platform, sourceUrl) {
  const token = (process.env.APIFY_API_TOKEN || '').trim();
  if (!token) return null;

  const cfg = getActorConfig(platform, sourceUrl);
  if (!cfg) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), APIFY_TIMEOUT_MS);

  try {
    const endpoint = `https://api.apify.com/v2/acts/${cfg.actor}/run-sync-get-dataset-items?token=${encodeURIComponent(
      token
    )}&timeout=20`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cfg.input),
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const items = await res.json();
    const item = Array.isArray(items) ? items[0] : null;
    if (!item || typeof item !== 'object') return null;

    const caption = pickFirstString(
      item.caption,
      item.text,
      item.description,
      item.title,
      item.message
    );
    const creator = pickFirstString(
      item.ownerUsername ? `@${item.ownerUsername}` : '',
      item.authorMeta?.name,
      item.authorMeta?.nickName,
      item.channelName,
      item.pageName,
      item.user?.name
    );
    const photos = collectImages(item);

    return {
      caption,
      title: pickFirstString(item.title, caption.split(/\r?\n/)[0]?.slice(0, 80)),
      creator,
      photos,
      imageUrl: photos[0] || '',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
