/** أسماء وحدات $INSUNITS ومعاملاتها إلى المتر. */
const UNITS: Record<number, { ar: string; en: string; toMeters: number }> = {
  1: { ar: 'بوصة', en: 'in', toMeters: 0.0254 },
  2: { ar: 'قدم', en: 'ft', toMeters: 0.3048 },
  4: { ar: 'مم', en: 'mm', toMeters: 0.001 },
  5: { ar: 'سم', en: 'cm', toMeters: 0.01 },
  6: { ar: 'م', en: 'm', toMeters: 1 },
  7: { ar: 'كم', en: 'km', toMeters: 1000 },
};

export interface Measurement {
  distance: number;
  dx: number;
  dy: number;
  /** الزاوية بالدرجات عن محور X الموجب، في [0, 360). */
  angle: number;
}

export function measure(a: readonly [number, number], b: readonly [number, number]): Measurement {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const angle = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
  return { distance: Math.hypot(dx, dy), dx, dy, angle };
}

function num(v: number): string {
  const abs = Math.abs(v);
  const digits = abs >= 1000 ? 1 : abs >= 10 ? 2 : abs >= 1 ? 3 : 4;
  return v.toLocaleString('en-US', { maximumFractionDigits: digits, useGrouping: abs >= 10000 });
}

/** يصيغ طولًا بوحدة الرسم، ويضيف المتر بين قوسين لوحدات غير المتر. بلا وحدة: يقول "وحدة رسم". */
export function formatLength(value: number, units: number | undefined, lang: 'ar' | 'en'): string {
  const u = units !== undefined ? UNITS[units] : undefined;
  if (!u) return `${num(value)} ${lang === 'ar' ? 'وحدة رسم' : 'drawing units'}`;
  const own = `${num(value)} ${u[lang]}`;
  if (u.toMeters === 1) return own;
  const meters = value * u.toMeters;
  return `${own} (${num(meters)} ${lang === 'ar' ? 'م' : 'm'})`;
}

export function unitsKnown(units: number | undefined): boolean {
  return units !== undefined && units in UNITS;
}
