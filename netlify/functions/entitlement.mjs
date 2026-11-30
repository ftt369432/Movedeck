import { verifyRequestEntitlement } from '../../server/authGuard.mjs';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export default async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }
  const ent = await verifyRequestEntitlement(req, { consumePull: false });
  if (!ent.ok) {
    return new Response(JSON.stringify(ent), {
      status: ent.status || 401,
      headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
  return new Response(JSON.stringify(ent), {
    status: 200,
    headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' },
  });
};
