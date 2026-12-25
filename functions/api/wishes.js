// =====================================================================
// Shared Christmas Tree Wish Guestbook API
// (EdgeOne Pages Functions + Cloudflare Pages Functions)
// Route: functions/api/wishes.js -> /api/wishes
// Storage: KV namespace bound with variable name `wishes_kv`. EdgeOne
//          injects it as a bare global; Cloudflare passes it as
//          context.env.wishes_kv.
// =====================================================================

const KV_KEY = 'wishes_v1';
// Wishes the owner removed on 2026-12-25; filtered out and purged from KV on read.
const REMOVED_WISH_IDS = new Set(['wish-1798212819920-2ln3uw']);
const MAX_STORED_WISHES = 500;
const ALLOWED_ORNAMENTS = ['apple', 'star', 'stocking', 'snowflake'];
const ALLOWED_ORIGIN = 'https://jiejie0932.github.io';

// Same seed wishes as DEFAULT_WISHES in app.js, appended after user wishes
// so first visitors still see them. Seeds are never written to KV.
const SEED_WISHES = [
  { id: 'seed-1', name: '饥饿状态的食物', message: '欢迎来到我的冬日林中圣诞小屋！推门进来喝杯热咖啡、吃顿圣诞大餐，愿新的一年胃暖心暖、万事顺意！', ornament: 'apple', createdAt: '2026-12-24 20:00' },
  { id: 'seed-2', name: '蕾姆', message: 'メリークリスマス、ご主人様！热可可和红苹果都准备好了，不管外面的雪下多大，屋里永远为你留着最暖的灯火。', ornament: 'snowflake', createdAt: '2026-12-24 20:15' },
  { id: 'seed-3', name: '森西 · 迷宫饭', message: '行走菇炖红龙肉浓汤已经咕嘟冒泡啦！好好吃饭可是生者的特权，圣诞夜一定要吃得热乎乎的！', ornament: 'star', createdAt: '2026-12-24 20:30' },
  { id: 'seed-4', name: '极地特快列车长', message: '下一站「饥饿状态的食物 站」！只要心怀期待，铃铛的声音就会一直为你响起，圣诞快乐！', ornament: 'stocking', createdAt: '2026-12-24 21:00' },
];

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Token',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
  // Same-origin requests need no CORS grant; the GitHub Pages mirror does.
  if (origin === ALLOWED_ORIGIN) {
    headers['Access-Control-Allow-Origin'] = ALLOWED_ORIGIN;
  }
  return headers;
}

function jsonResponse(request, status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders(request),
    },
  });
}

function getKv(env) {
  // EdgeOne injects the bound namespace as a bare global; Cloudflare
  // passes it on context.env. Prefer whichever is present.
  if (typeof wishes_kv !== 'undefined' && wishes_kv) return wishes_kv;
  return (env && env.wishes_kv) || null;
}

async function readUserWishes(kv) {
  try {
    const raw = await kv.get(KV_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    const kept = parsed.filter((w) => !REMOVED_WISH_IDS.has(w && w.id));
    if (kept.length !== parsed.length) {
      try { await kv.put(KV_KEY, JSON.stringify(kept)); } catch { /* display filter still applies */ }
    }
    return kept;
  } catch {
    return [];
  }
}

function formatShanghaiTime(date) {
  const shifted = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())} ${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`;
}

function sanitizeClientId(value) {
  if (typeof value !== 'string') return null;
  const id = value.trim();
  return id.length > 0 && id.length <= 64 && /^[A-Za-z0-9_-]+$/.test(id) ? id : null;
}

export async function onRequest({ request, env }) {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: { 'Cache-Control': 'no-store', ...corsHeaders(request) },
    });
  }

  if (!['GET','POST','DELETE'].includes(request.method)) {
    return jsonResponse(request, 405, { error: 'method_not_allowed' });
  }

  const kv = getKv(env);
  if (!kv) {
    return jsonResponse(request, 503, { error: 'kv_not_bound' });
  }

  if (request.method === 'GET') {
    const userWishes = await readUserWishes(kv);
    return jsonResponse(request, 200, { wishes: [...userWishes, ...SEED_WISHES] });
  }


  if (request.method === 'DELETE') {
    const token = request.headers.get('X-Admin-Token') || '';
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
    const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
    if (hex !== 'a8f9a35df31c535c3adab37c5d3b02b570e4a51d8e6964b7fcf435579c9aa4f3') {
      return jsonResponse(request, 401, { error: 'unauthorized' });
    }
    let body;
    try { body = await request.json(); } catch { return jsonResponse(request, 400, { error: 'invalid_json' }); }
    const userWishes = await readUserWishes(kv);
    const updated = userWishes.filter((w) => w.id !== body?.id);
    await kv.put(KV_KEY, JSON.stringify(updated));
    return jsonResponse(request, 200, { wishes: [...updated, ...SEED_WISHES], deleted: userWishes.length - updated.length });
  }

  // POST: add a wish (or deduplicate a re-uploaded local wish by clientId).
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(request, 400, { error: 'invalid_json' });
  }

  const name = (typeof body?.name === 'string' ? body.name.trim() : '').slice(0, 18) || '雪夜来客';
  const message = (typeof body?.message === 'string' ? body.message.trim() : '').slice(0, 120);
  if (!message) {
    return jsonResponse(request, 400, { error: 'message_required' });
  }
  const ornament = ALLOWED_ORNAMENTS.includes(body?.ornament) ? body.ornament : 'star';
  const clientId = sanitizeClientId(body?.clientId);

  const userWishes = await readUserWishes(kv);
  if (clientId && userWishes.some((w) => w.id === clientId)) {
    return jsonResponse(request, 200, { wishes: [...userWishes, ...SEED_WISHES] });
  }

  const wish = {
    id: clientId || `wish-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    message,
    ornament,
    createdAt: formatShanghaiTime(new Date()),
  };
  const updated = [wish, ...userWishes].slice(0, MAX_STORED_WISHES);
  await kv.put(KV_KEY, JSON.stringify(updated));
  return jsonResponse(request, 200, { wishes: [...updated, ...SEED_WISHES] });
}
