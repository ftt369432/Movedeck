/**
 * Apify Async Social Actor Runner (Instagram, TikTok, Facebook, YouTube)
 * Starts runs in ~300ms and polls in ~200ms — never hits Netlify's 10s serverless timeout.
 */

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

export async function startApifySocialRun(platform, sourceUrl) {
  const token = (process.env.APIFY_API_TOKEN || '').trim();
  if (!token) return null;

  const cfg = getActorConfig(platform, sourceUrl);
  if (!cfg) return null;

  const endpoint = `https://api.apify.com/v2/acts/${cfg.actor}/runs?token=${encodeURIComponent(token)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cfg.input),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json?.data?.id || null;
}

export async function checkApifySocialRun(runId) {
  const token = (process.env.APIFY_API_TOKEN || '').trim();
  if (!token || !runId) return { done: true, item: null };

  const runRes = await fetch(
    `https://api.apify.com/v2/actor-runs/${encodeURIComponent(runId)}?token=${encodeURIComponent(token)}`
  );
  if (!runRes.ok) return { done: true, item: null };

  const runJson = await runRes.json();
  const status = runJson?.data?.status;
  const datasetId = runJson?.data?.defaultDatasetId;

  if (status === 'READY' || status === 'RUNNING') {
    return { done: false };
  }
  if (status !== 'SUCCEEDED' || !datasetId) {
    return { done: true, item: null };
  }

  const itemsRes = await fetch(
    `https://api.apify.com/v2/datasets/${encodeURIComponent(datasetId)}/items?token=${encodeURIComponent(token)}&limit=1`
  );
  if (!itemsRes.ok) return { done: true, item: null };
  const items = await itemsRes.json();
  const item = Array.isArray(items) ? items[0] : null;
  if (!item || typeof item !== 'object') return { done: true, item: null };

  const baseCaption = pickFirstString(item.caption, item.text, item.description, item.title, item.message);
  const owner = (item.ownerUsername || '').toLowerCase();
  const creatorComments = [];
  if (Array.isArray(item.latestComments)) {
    for (const c of item.latestComments) {
      const cUser = (c?.ownerUsername || '').toLowerCase();
      if (c?.text && (!owner || cUser === owner)) {
        creatorComments.push(c.text.trim());
      }
    }
  }
  const caption = creatorComments.length
    ? `${baseCaption}\n\nCreator Tips:\n${creatorComments.slice(0, 3).join('\n')}`
    : baseCaption;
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
    done: true,
    item: {
      caption,
      title: pickFirstString(item.title, caption.split(/\r?\n/)[0]?.slice(0, 80)),
      creator,
      photos,
      imageUrl: photos[0] || '',
    },
  };
}
