const mem = new Map<string, { v: any; e: number }>();
const U = () => process.env.KV_REST_API_URL, T = () => process.env.KV_REST_API_TOKEN;
export async function cached<T>(k: string, ttl: number, fn: () => Promise<T>): Promise<T> {
  const h = mem.get(k);
  if (h && h.e > Date.now()) return h.v;
  const hd = { Authorization: `Bearer ${T()}` };
  if (U() && T()) {
    try {
      const r = await (await fetch(`${U()}/get/${encodeURIComponent(k)}`, { headers: hd })).json();
      if (r.result) { const v = JSON.parse(r.result); mem.set(k, { v, e: Date.now() + ttl * 1000 }); return v; }
    } catch {}
  }
  const v = await fn();
  mem.set(k, { v, e: Date.now() + ttl * 1000 });
  if (U() && T()) {
    try { await fetch(`${U()}/set/${encodeURIComponent(k)}?EX=${ttl}`, { method: 'POST', headers: hd, body: JSON.stringify(v) }); } catch {}
  }
  return v;
}
