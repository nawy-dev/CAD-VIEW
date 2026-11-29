import type { View } from '../view/viewport';

/** عناصر تُرسم فوق الرسم: علامة نتيجة البحث ونقاط القياس. إحداثياتها بوحدات العالم. */
export interface Overlay {
  marker: readonly [number, number] | null;
  points: ReadonlyArray<readonly [number, number]>;
  /** نص يوضع عند منتصف خط القياس. */
  label: string | null;
}

export const EMPTY_OVERLAY: Overlay = { marker: null, points: [], label: null };

const ACCENT = '#ff8a00';

export function drawOverlay(ctx: CanvasRenderingContext2D, view: View, overlay: Overlay, background: string): void {
  const sx = (x: number) => x * view.scale + view.tx;
  const sy = (y: number) => view.ty - y * view.scale;
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = ACCENT;
  ctx.fillStyle = ACCENT;

  if (overlay.marker) {
    const x = sx(overlay.marker[0]);
    const y = sy(overlay.marker[1]);
    ctx.beginPath();
    ctx.arc(x, y, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const pts = overlay.points;
  if (pts.length === 2) {
    const [a, b] = pts as [readonly [number, number], readonly [number, number]];
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(sx(a[0]), sy(a[1]));
    ctx.lineTo(sx(b[0]), sy(b[1]));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const p of pts) {
    ctx.beginPath();
    ctx.arc(sx(p[0]), sy(p[1]), 5, 0, Math.PI * 2);
    ctx.fillStyle = background;
    ctx.fill();
    ctx.stroke();
  }

  if (pts.length === 2 && overlay.label) {
    const [a, b] = pts as [readonly [number, number], readonly [number, number]];
    const mx = (sx(a[0]) + sx(b[0])) / 2;
    const my = (sy(a[1]) + sy(b[1])) / 2 - 12;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(overlay.label).width + 14;
    ctx.fillStyle = ACCENT;
    ctx.fillRect(mx - w / 2, my - 11, w, 22);
    ctx.fillStyle = '#000';
    ctx.fillText(overlay.label, mx, my);
  }
  ctx.restore();
}
