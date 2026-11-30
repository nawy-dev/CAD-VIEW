import { arcPoints, ellipsePoints, DEG } from './arc';
import { splinePoints } from './spline';

/** حافة من حدود HATCH (إحداثيات OCS، والزوايا بالدرجات). */
export type HatchEdge =
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number }
  | { kind: 'arc'; cx: number; cy: number; r: number; start: number; end: number; ccw: boolean }
  | {
      kind: 'ellipse';
      cx: number;
      cy: number;
      mx: number;
      my: number;
      ratio: number;
      start: number;
      end: number;
      ccw: boolean;
    }
  | { kind: 'spline'; degree: number; knots: number[]; weights: number[]; control: Array<{ x: number; y: number }> };

function edgePoints(edge: HatchEdge): number[] {
  switch (edge.kind) {
    case 'line':
      return [edge.x1, edge.y1, edge.x2, edge.y2];
    case 'arc': {
      if (!(edge.r > 0)) return [];
      if (edge.ccw) return arcPoints(edge.cx, edge.cy, edge.r, edge.start, edge.end);
      return reversePoints(arcPoints(edge.cx, edge.cy, edge.r, edge.end, edge.start));
    }
    case 'ellipse': {
      if (!(edge.ratio > 0)) return [];
      const pts = ellipsePoints(edge.cx, edge.cy, edge.mx, edge.my, edge.ratio, edge.start * DEG, edge.end * DEG).points;
      return edge.ccw ? pts : reversePoints(ellipsePoints(edge.cx, edge.cy, edge.mx, edge.my, edge.ratio, edge.end * DEG, edge.start * DEG).points);
    }
    case 'spline':
      return splinePoints({
        degree: edge.degree,
        knots: edge.knots,
        weights: edge.weights,
        controlPoints: edge.control,
        fitPoints: [],
      });
  }
}

function reversePoints(pts: number[]): number[] {
  const out: number[] = [];
  for (let i = pts.length - 2; i >= 0; i -= 2) out.push(pts[i] as number, pts[i + 1] as number);
  return out;
}

const dist2 = (pts: number[], i: number, x: number, y: number): number =>
  ((pts[i] as number) - x) ** 2 + ((pts[i + 1] as number) - y) ** 2;

/**
 * يسلسل حواف حلقة واحدة في مسار مغلق مسطح. إن جاءت حافة معكوسة الاتجاه تُقلب
 * لتتصل بنهاية السابقة، ويُحذف الرأس المكرر عند كل وصلة.
 */
export function edgesToLoop(edges: readonly HatchEdge[]): number[] {
  const out: number[] = [];
  for (const edge of edges) {
    let pts = edgePoints(edge);
    if (pts.length < 4) continue;
    if (out.length >= 2) {
      const lastX = out[out.length - 2] as number;
      const lastY = out[out.length - 1] as number;
      if (dist2(pts, 0, lastX, lastY) > dist2(pts, pts.length - 2, lastX, lastY)) pts = reversePoints(pts);
      // أول نقطة تطابق آخر نقطة تقريبًا: نتجاوزها
      pts = dist2(pts, 0, lastX, lastY) < 1e-12 ? pts.slice(2) : pts;
    }
    for (const v of pts) out.push(v);
  }
  // الإغلاق ضمني: لا نكرّر النقطة الأولى في نهاية المسار
  if (out.length >= 6 && dist2(out, out.length - 2, out[0] as number, out[1] as number) < 1e-12) out.length -= 2;
  return out;
}

function pointInLoop(x: number, y: number, loop: readonly number[]): boolean {
  let inside = false;
  const n = loop.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = loop[2 * i] as number;
    const yi = loop[2 * i + 1] as number;
    const xj = loop[2 * j] as number;
    const yj = loop[2 * j + 1] as number;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const MAX_NESTING_LOOPS = 200;

/**
 * نمط الجزر (الرمز 75): 0 عادي (even-odd على كل الحلقات)، 1 خارجي (الخارجية وثقوبها المباشرة فقط)،
 * 2 تجاهل (الحلقات الخارجية فقط وتُملأ كاملة). العمق = عدد الحلقات الحاوية للحلقة.
 */
export function filterIslandStyle(loops: number[][], style: number): number[][] {
  if ((style !== 1 && style !== 2) || loops.length < 2 || loops.length > MAX_NESTING_LOOPS) return loops;
  const maxDepth = style === 1 ? 1 : 0;
  return loops.filter((loop, i) => {
    let depth = 0;
    for (let k = 0; k < loops.length; k++) {
      if (k !== i && pointInLoop(loop[0] as number, loop[1] as number, loops[k] as number[])) depth++;
    }
    return depth <= maxDepth;
  });
}

/** سطر من تعريف نمط HATCH (قيم نهائية مكبّرة ومدوّرة كما تُخزَّن في الملف). */
export interface PatternLine {
  /** الزاوية بالدرجات (53). */
  angle: number;
  /** نقطة على أول خط (43/44). */
  bx: number;
  by: number;
  /** إزاحة الخط التالي في إطار الخط نفسه: على طوله ox وعموديًا oy (45/46). */
  ox: number;
  oy: number;
}

const MAX_SEGMENTS = 20000;

/**
 * يولّد خطوط تهشير النمط داخل الحلقات (قاعدة even-odd: الثقوب تُحترم).
 * يرجع نقاط نهايات مقاطع منفصلة [x1,y1,x2,y2,...] أو null إن كان النمط أكثف من الحد (maxScanlines)
 * أو بلا مسافة صالحة، فيُترك للمستدعي أن يكتفي بالحدود وينبّه المستخدم.
 * الشرطات والنقاط داخل النمط تُرسم خطًا متصلًا (تقريب).
 */
export function patternSegments(loops: number[][], lines: PatternLine[], maxScanlines = 250): Float64Array | null {
  if (lines.length === 0 || loops.length === 0) return null;
  const out: number[] = [];
  let scanlines = 0;

  for (const line of lines) {
    const a = line.angle * DEG;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const nx = -dy;
    const ny = dx;
    const step = Math.abs(line.oy);
    if (!(step > 1e-12) || !Number.isFinite(step)) return null;
    const c0 = line.bx * nx + line.by * ny;

    let cmin = Infinity;
    let cmax = -Infinity;
    for (const l of loops) {
      for (let i = 0; i + 1 < l.length; i += 2) {
        const c = (l[i] as number) * nx + (l[i + 1] as number) * ny;
        if (c < cmin) cmin = c;
        if (c > cmax) cmax = c;
      }
    }
    if (!(cmax > cmin)) continue;
    const kFirst = Math.ceil((cmin - c0) / step);
    const kLast = Math.floor((cmax - c0) / step);
    scanlines += Math.max(0, kLast - kFirst + 1);
    if (scanlines > maxScanlines) return null;

    for (let k = kFirst; k <= kLast; k++) {
      const c = c0 + k * step;
      const us: number[] = [];
      for (const l of loops) {
        const n = l.length;
        for (let i = 0; i + 1 < n; i += 2) {
          const j = i + 2 < n ? i + 2 : 0;
          const px = l[i] as number;
          const py = l[i + 1] as number;
          const qx = l[j] as number;
          const qy = l[j + 1] as number;
          const sp = px * nx + py * ny - c;
          const sq = qx * nx + qy * ny - c;
          if ((sp <= 0 && sq > 0) || (sq <= 0 && sp > 0)) {
            const t = sp / (sp - sq);
            us.push((px + (qx - px) * t) * dx + (py + (qy - py) * t) * dy);
          }
        }
      }
      us.sort((x, y) => x - y);
      for (let i = 0; i + 1 < us.length; i += 2) {
        const u1 = us[i] as number;
        const u2 = us[i + 1] as number;
        if (u2 - u1 < 1e-12) continue;
        out.push(dx * u1 + nx * c, dy * u1 + ny * c, dx * u2 + nx * c, dy * u2 + ny * c);
        if (out.length > MAX_SEGMENTS * 4) return null;
      }
    }
  }
  return out.length > 0 ? Float64Array.from(out) : null;
}
