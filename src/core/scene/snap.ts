import { isHidden } from '../render/draw';
import type { Scene } from './scene';

/**
 * أقرب رأس (نهاية خط/ركن مسار) إلى النقطة (wx, wy) ضمن نصف قطر radius بوحدات العالم، أو null.
 * يمرّ على المسارات المرئية فقط ويتخطى كل ما صندوقه بعيد عن النقطة.
 */
export function snapToVertex(
  scene: Scene,
  hidden: ReadonlySet<string>,
  wx: number,
  wy: number,
  radius: number,
): [number, number] | null {
  let best: [number, number] | null = null;
  let bestD = radius * radius;
  const minX = wx - radius;
  const maxX = wx + radius;
  const minY = wy - radius;
  const maxY = wy + radius;
  for (const batch of scene.batches) {
    if (isHidden(hidden, batch.layer, batch.via)) continue;
    for (const list of [batch.paths, batch.fills]) {
      for (const p of list) {
        if (p.maxX < minX || p.minX > maxX || p.maxY < minY || p.minY > maxY) continue;
        const pts = p.pts;
        for (let i = 0; i + 1 < pts.length; i += 2) {
          const dx = (pts[i] as number) - wx;
          const dy = (pts[i + 1] as number) - wy;
          const d = dx * dx + dy * dy;
          if (d <= bestD) {
            bestD = d;
            best = [pts[i] as number, pts[i + 1] as number];
          }
        }
      }
    }
  }
  return best;
}
