import { ImageResponse } from '@vercel/og';
export const config = { runtime: 'edge' };
const el = (type: string, style: any, children?: any, props: any = {}) => ({ type, props: { ...props, style: { display: 'flex', ...style }, children } });
export default function handler(req: Request) {
  const q = new URL(req.url).searchParams, live = q.get('live') === '1', n = q.get('n') || '0';
  const logo = (u: string | null) => u ? el('img', { objectFit: 'contain' }, undefined, { src: u, width: 140, height: 140 }) : el('div', { width: 140, height: 140, borderRadius: 70, background: '#2a2f45' });
  const img = el('div', { width: 500, height: 750, flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', padding: 36,
    background: 'linear-gradient(160deg,#0f1224,#1d2350)', color: '#fff', fontFamily: 'sans-serif' }, [
    el('div', { width: '100%', justifyContent: 'space-between', alignItems: 'center' }, [
      el('div', { fontSize: 24, color: '#9aa4ff' }, q.get('l') || ''),
      el('div', { fontSize: 22, padding: '6px 14px', borderRadius: 8, background: live ? '#e5173f' : '#333a66' }, live ? 'LIVE' : q.get('s') || '')]),
    el('div', { flexDirection: 'column', alignItems: 'center' }, [
      el('div', { alignItems: 'center' }, [logo(q.get('h')), el('div', { fontSize: 30, color: '#9aa4ff', margin: '0 24px' }, 'VS'), logo(q.get('a'))]),
      el('div', { fontSize: 38, fontWeight: 700, marginTop: 28, textAlign: 'center', justifyContent: 'center' }, q.get('t') || '')]),
    el('div', { width: '100%', justifyContent: 'space-between', alignItems: 'center' }, [
      el('div', { fontSize: 34, fontWeight: 700 }, q.get('time') || ''),
      el('div', { fontSize: 22, color: n === '0' ? '#888' : '#5dffb0' }, `${n} channels`)])]);
  return new ImageResponse(img as any, { width: 500, height: 750, headers: { 'cache-control': 'public, s-maxage=300, max-age=300' } });
}
