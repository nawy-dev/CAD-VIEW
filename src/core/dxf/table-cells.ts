import type { DxfBlock, DxfEntity } from './types';

/**
 * نصوص خانات الجداول (بلوكات *T…) تُحفظ بنقطة محاذاة 0 غير صالحة، مع أن بعضها وسط الخانة (القيم)
 * وبعضها أعلى اليسار (التسميات). الفرق الوحيد موضع النقطة داخل الخانة التي ترسمها خطوط البلوك نفسه،
 * فنستنتج المحاذاة من موضعها: قريبة من اليسار/اليمين/الأعلى/الأسفل أو في الوسط.
 */
interface VSeg { x: number; y0: number; y1: number }
interface HSeg { y: number; x0: number; x1: number }

function collectSegments(entities: readonly DxfEntity[], tol: number): { v: VSeg[]; h: HSeg[] } {
  const v: VSeg[] = [];
  const h: HSeg[] = [];
  const add = (ax: number, ay: number, bx: number, by: number): void => {
    if (Math.abs(ax - bx) <= tol && Math.abs(ay - by) > tol) v.push({ x: ax, y0: Math.min(ay, by), y1: Math.max(ay, by) });
    else if (Math.abs(ay - by) <= tol && Math.abs(ax - bx) > tol) h.push({ y: ay, x0: Math.min(ax, bx), x1: Math.max(ax, bx) });
  };
  for (const e of entities) {
    if (e.type === 'LINE') add(e.a.x, e.a.y, e.b.x, e.b.y);
    else if (e.type === 'POLYLINE') {
      const p = e.vertices;
      for (let i = 0; i + 1 < p.length; i++) add((p[i] as { x: number }).x, (p[i] as { y: number }).y, (p[i + 1] as { x: number }).x, (p[i + 1] as { y: number }).y);
      if (e.closed && p.length > 2) {
        const a = p[p.length - 1] as { x: number; y: number };
        const b = p[0] as { x: number; y: number };
        add(a.x, a.y, b.x, b.y);
      }
    }
  }
  return { v, h };
}

/** يعدّل attachment لنصوص MTEXT غير الصالحة داخل كتلة جدول. يعيد عدد ما عُدِّل. */
export function inferCellAlignments(block: DxfBlock): number {
  if (!block.name.startsWith('*T') && !block.name.startsWith('*t')) return 0;
  const texts = block.entities.filter((e) => e.type === 'MTEXT' && !(e.attachment >= 1 && e.attachment <= 9));
  if (texts.length === 0) return 0;
  let span = 1;
  for (const e of block.entities) {
    if (e.type === 'LINE') span = Math.max(span, Math.abs(e.a.x), Math.abs(e.a.y), Math.abs(e.b.x), Math.abs(e.b.y));
  }
  const tol = span * 1e-6;
  const { v, h } = collectSegments(block.entities, tol);
  if (v.length < 2 || h.length < 2) return 0;
  if (texts.length * (v.length + h.length) > 30_000_000) return 0; // حماية من كتل ضخمة جدًا
  let changed = 0;
  for (const e of texts) {
    if (e.type !== 'MTEXT') continue;
    const { x, y } = e.position;
    let left = -Infinity;
    let right = Infinity;
    for (const s of v) {
      if (y < s.y0 - tol || y > s.y1 + tol) continue;
      if (s.x <= x + tol && s.x > left) left = s.x;
      if (s.x > x + tol && s.x < right) right = s.x;
    }
    let bottom = -Infinity;
    let top = Infinity;
    for (const s of h) {
      if (x < s.x0 - tol || x > s.x1 + tol) continue;
      if (s.y <= y + tol && s.y > bottom) bottom = s.y;
      if (s.y > y + tol && s.y < top) top = s.y;
    }
    if (!Number.isFinite(left) || !Number.isFinite(right) || !Number.isFinite(bottom) || !Number.isFinite(top)) continue;
    const dx = (x - left) / (right - left);
    const dyTop = (top - y) / (top - bottom);
    const col = dx < 0.25 ? 0 : dx > 0.75 ? 2 : 1;
    const row = dyTop < 0.25 ? 0 : dyTop > 0.75 ? 2 : 1;
    e.attachment = 1 + row * 3 + col;
    e.attInferred = true;
    changed++;
  }
  return changed;
}
