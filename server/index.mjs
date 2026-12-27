import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractWorkoutFromUrl, finalizeWorkoutApifyRun } from './extractCore.mjs';
import { loadLocalEnv, parseWorkoutCaptionWithGemini } from './geminiCaption.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadLocalEnv(path.resolve(__dirname, '..'));

const PORT = Number(process.env.MOVEDECK_PORT || 8792);

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 256_000) reject(new Error('Request body too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  const reqUrl = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);

  if (reqUrl.pathname === '/api/image-proxy') {
    const imgUrl = reqUrl.searchParams.get('url') || '';
    if (!/^https?:\/\//i.test(imgUrl)) {
      res.writeHead(400);
      res.end('Invalid URL');
      return;
    }
    try {
      const upstream = await fetch(imgUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(5000),
      });
      if (!upstream.ok) {
        res.writeHead(502);
        res.end('Upstream error');
        return;
      }
      const ct = upstream.headers.get('content-type') || 'image/jpeg';
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.writeHead(200, {
        'Content-Type': ct,
        'Cache-Control': 'public, max-age=86400',
        'Access-Control-Allow-Origin': '*',
      });
      res.end(buf);
    } catch {
      res.writeHead(502);
      res.end('Proxy failed');
    }
    return;
  }

  if (reqUrl.pathname === '/api/entitlement') {
    sendJson(res, 200, { ok: true, enforced: false, isPro: false, accessTier: 'free', pullsUsed: 0, freeLimit: 10 });
    return;
  }

  if (reqUrl.pathname === '/api/health') {
    sendJson(res, 200, {
      ok: true,
      service: 'movedeck-extractor',
      port: PORT,
      aiReady: Boolean(process.env.GEMINI_API_KEY),
    });
    return;
  }

  if (reqUrl.pathname === '/api/extract') {
    try {
      let targetUrl = reqUrl.searchParams.get('url') || '';
      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        targetUrl = body.url || targetUrl;
      }
      const data = await extractWorkoutFromUrl(targetUrl);
      sendJson(res, 200, { ok: true, data });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Extraction failed' });
    }
    return;
  }

  if (reqUrl.pathname === '/api/extract-status' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const out = await finalizeWorkoutApifyRun(body.runId, body.baseResult || {});
      sendJson(res, 200, { ok: true, ...out });
    } catch (err) {
      sendJson(res, 400, { ok: false, error: err instanceof Error ? err.message : 'Status check failed' });
    }
    return;
  }

  if (reqUrl.pathname === '/api/parse-caption' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const data = await parseWorkoutCaptionWithGemini(body.text || '', body.videoUrl || '', body.photos || []);
      sendJson(res, 200, { ok: true, data });
    } catch (err) {
      sendJson(res, 502, { ok: false, error: err instanceof Error ? err.message : 'AI parse failed' });
    }
    return;
  }

  sendJson(res, 404, { ok: false, error: 'Route not found' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[MoveDeck Extractor] Live at http://127.0.0.1:${PORT} (AI: ${process.env.GEMINI_API_KEY ? 'ON' : 'OFF'})`);
});
