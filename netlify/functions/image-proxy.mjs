const ALLOWED_CDN_RE = /^https?:\/\/[^/]*(fbcdn\.net|cdninstagram\.com|instagram\.com|tiktokcdn\.com|tiktokcdn-us\.com|muscdn\.com|ytimg\.com|ggpht\.com|googleusercontent\.com|pinimg\.com)/i;

export default async (req) => {
  const reqUrl = new URL(req.url);
  const target = reqUrl.searchParams.get('url') || '';

  if (!target || !ALLOWED_CDN_RE.test(target)) {
    return new Response('Invalid or disallowed image URL', { status: 400 });
  }

  try {
    const upstream = await fetch(target, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
      redirect: 'follow',
    });

    if (!upstream.ok) {
      return new Response(`Upstream returned ${upstream.status}`, { status: 502 });
    }

    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    const buffer = await upstream.arrayBuffer();

    return new Response(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, s-maxage=86400',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (err) {
    return new Response(err instanceof Error ? err.message : 'Proxy fetch failed', { status: 502 });
  }
};
