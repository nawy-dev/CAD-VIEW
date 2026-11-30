/** تقرير تشخيص نصي قصير يلصقه المستخدم عند الإبلاغ عن بطء أو خطأ، بلا أي بيانات من محتوى الرسم. نقي بلا DOM. */

export interface OpenTimings {
  /** قراءة الملف من القرص (ms). */
  read: number;
  /** زمن بلوغ كل مرحلة منذ بدء المعالجة (ms). */
  convertAt?: number;
  parseAt?: number;
  buildAt?: number;
  /** نهاية المعالجة (ms). */
  total: number;
}

export interface ReportInput {
  name: string;
  bytes: number;
  timings: OpenTimings;
  error?: { code: string; detail?: string };
  version?: string;
  units?: number;
  primitives?: number;
  texts?: number;
  layers?: number;
  truncated?: boolean;
  unsupported?: Record<string, number>;
  device: { cores?: number; memoryGb?: number; userAgent?: string };
}

const ms = (v: number | undefined): string => (v === undefined ? '-' : `${Math.round(v)}ms`);

/** مدة كل مرحلة = الفرق بين بلوغها وبلوغ التالية (الأخيرة حتى النهاية). */
export function stageDurations(t: OpenTimings): Record<string, number> {
  const marks: Array<[string, number]> = [];
  if (t.convertAt !== undefined) marks.push(['convert', t.convertAt]);
  if (t.parseAt !== undefined) marks.push(['parse', t.parseAt]);
  if (t.buildAt !== undefined) marks.push(['build', t.buildAt]);
  const out: Record<string, number> = {};
  marks.forEach(([name, at], i) => {
    const end = marks[i + 1]?.[1] ?? t.total;
    out[name] = Math.max(0, end - at);
  });
  return out;
}

export function buildReport(r: ReportInput): string {
  const d = stageDurations(r.timings);
  const lines = [
    'CAD-VIEW diagnostic',
    `file: ${r.name.replace(/[\r\n]/g, ' ')} (${(r.bytes / 1e6).toFixed(2)} MB)`,
    r.error ? `result: ERROR ${r.error.code}${r.error.detail ? ` — ${r.error.detail.slice(0, 200)}` : ''}` : 'result: OK',
    `time: read ${ms(r.timings.read)} | convert ${ms(d['convert'])} | parse ${ms(d['parse'])} | build ${ms(d['build'])} | total ${ms(r.timings.total)}`,
  ];
  if (!r.error) {
    lines.push(
      `dxf: version ${r.version ?? '?'} | units ${r.units ?? 'unspecified'}`,
      `scene: ${r.primitives ?? 0} primitives | ${r.texts ?? 0} texts | ${r.layers ?? 0} layers${r.truncated ? ' | TRUNCATED' : ''}`,
    );
    const u = Object.entries(r.unsupported ?? {})
      .map(([k, v]) => `${k}×${v}`)
      .join(', ');
    lines.push(`not drawn: ${u || 'none'}`);
  }
  lines.push(
    `device: ${r.device.cores ?? '?'} cores | ${r.device.memoryGb ?? '?'} GB | ${(r.device.userAgent ?? '').slice(0, 120)}`,
  );
  return lines.join('\n');
}
