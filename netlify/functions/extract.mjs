import { extractWorkoutFromUrl } from '../../server/extractCore.mjs';
import { verifyRequestEntitlement } from '../../server/authGuard.mjs';

export default async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });
  }

  const ent = await verifyRequestEntitlement(req, { consumePull: true });
  if (!ent.ok) {
    return new Response(JSON.stringify(ent), {
      status: ent.status || 401,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
      },
    });
  }

  try {
    const reqUrl = new URL(req.url);
    let targetUrl = reqUrl.searchParams.get('url') || '';
    if (req.method === 'POST') {
      const body = await req.json();
      targetUrl = body?.url || targetUrl;
    }
    const data = await extractWorkoutFromUrl(targetUrl);
    return new Response(JSON.stringify({ ok: true, data }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'Extraction failed' }),
      {
        status: 400,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Access-Control-Allow-Origin': '*',
        },
      }
    );
  }
};
