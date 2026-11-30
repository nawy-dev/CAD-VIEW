import type { Scene } from './scene';
import { isHidden } from '../render/draw';

/** يوحّد النص للبحث: حروف صغيرة، أرقام هندية → لاتينية، بلا تشكيل/تطويل، ألف وياء موحّدتان. */
export function normalizeSearch(input: string): string {
  let out = '';
  for (const ch of input.toLowerCase()) {
    const c = ch.codePointAt(0) as number;
    if ((c >= 0x064b && c <= 0x065f) || c === 0x0640 || c === 0x0670) continue; // تشكيل وتطويل
    if (c >= 0x0660 && c <= 0x0669) out += String(c - 0x0660); // ٠-٩
    else if (c >= 0x06f0 && c <= 0x06f9) out += String(c - 0x06f0); // ۰-۹
    else if (c === 0x0623 || c === 0x0625 || c === 0x0622) out += 'ا'; // أ إ آ → ا
    else if (c === 0x0649) out += 'ي'; // ى → ي
    else out += ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

export interface TextHit {
  text: string;
  layer: string;
  x: number;
  y: number;
  height: number;
}

export interface SearchResult {
  hits: TextHit[];
  /** مطابقات وُجدت في طبقات مخفية (لا تظهر في hits) كي لا يظن المستخدم أن النص غير موجود. */
  hiddenMatches: number;
  /** إجمالي المطابقات (قد يزيد عن hits عند بلوغ الحد). */
  total: number;
}

const normalizedCache = new WeakMap<Scene, string[]>();

/** النصوص المطبَّعة تُحسب مرة واحدة لكل مشهد (التطبيع هو الجزء الثقيل عند كل ضغطة مفتاح). */
function normalizedTexts(scene: Scene): string[] {
  let cached = normalizedCache.get(scene);
  if (!cached) {
    cached = scene.texts.map((t) => normalizeSearch(t.lines.join(' ')));
    normalizedCache.set(scene, cached);
  }
  return cached;
}

/** يبحث في نصوص المشهد. المطابقة التامة ثم البادئة ثم الاحتواء. الطبقات المخفية تُعدّ ولا تُعرض. */
export function searchTexts(
  scene: Scene,
  query: string,
  hidden: ReadonlySet<string>,
  limit = 200,
): SearchResult {
  const needle = normalizeSearch(query);
  if (needle === '') return { hits: [], total: 0, hiddenMatches: 0 };
  const normalized = normalizedTexts(scene);
  const ranked: Array<{ rank: number; order: number; hit: TextHit }> = [];
  let total = 0;
  let hiddenMatches = 0;
  for (let order = 0; order < scene.texts.length; order++) {
    const hay = normalized[order] as string;
    const at = hay.indexOf(needle);
    if (at < 0) continue;
    const t = scene.texts[order] as Scene['texts'][number];
    if (isHidden(hidden, t.layer, t.via)) {
      hiddenMatches++;
      continue;
    }
    total++;
    const rank = hay === needle ? 0 : at === 0 ? 1 : 2;
    ranked.push({ rank, order, hit: { text: t.lines.join(' '), layer: t.layer, x: t.x, y: t.y, height: t.height } });
  }
  ranked.sort((a, b) => a.rank - b.rank || a.order - b.order);
  return { hits: ranked.slice(0, limit).map((r) => r.hit), total, hiddenMatches };
}
