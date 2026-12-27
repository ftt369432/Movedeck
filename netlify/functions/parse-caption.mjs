import { parseWorkoutCaptionWithGemini } from '../../server/geminiCaption.mjs';
import { verifyRequestEntitlement } from '../../server/authGuard.mjs';

export default async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });
  }

  const ent = await verifyRequestEntitlement(req, { consumePull: false });
  if (!ent.ok) {
    return new Response(JSON.stringify(ent), {
      status: ent.status || 401,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' },
    });
  }

  try {
    const body = await req.json();
    const data = await parseWorkoutCaptionWithGemini(body?.text || '', body?.videoUrl || '', body?.photos || []);
    return new Response(JSON.stringify({ ok: true, data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'AI parse failed' }),
      { status: 502, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' } }
    );
  }
};
