import { describe, expect, it } from 'vitest';
import { buildReport, stageDurations } from '../src/core/diagnostics';

describe('تقرير التشخيص', () => {
  it('مدة كل مرحلة = الفرق بين بلوغها وبلوغ التالية', () => {
    expect(stageDurations({ read: 5, convertAt: 0, parseAt: 400, buildAt: 1000, total: 4000 })).toEqual({
      convert: 400,
      parse: 600,
      build: 3000,
    });
    expect(stageDurations({ read: 5, parseAt: 10, total: 110 })).toEqual({ parse: 100 });
  });

  it('تقرير النجاح يحوي الأزمنة والعدّ والناقص ولا يحوي محتوى الرسم', () => {
    const r = buildReport({
      name: 'site.dxf',
      bytes: 70e6,
      timings: { read: 40, parseAt: 0, buildAt: 3000, total: 9000 },
      version: 'AC1027',
      primitives: 123456,
      texts: 900,
      layers: 31,
      unsupported: { '3DSOLID': 44 },
      device: { cores: 8, userAgent: 'UA' },
    });
    expect(r).toContain('70.00 MB');
    expect(r).toContain('parse 3000ms | build 6000ms | total 9000ms');
    expect(r).toContain('3DSOLID×44');
    expect(r).toContain('result: OK');
  });

  it('تقرير الخطأ يحوي الرمز والتفصيل ويقتطع الطويل ويزيل أسطر الاسم', () => {
    const r = buildReport({
      name: 'a\nb.dwg',
      bytes: 1,
      timings: { read: 1, total: 50 },
      error: { code: 'PARSE', detail: 'x'.repeat(500) },
      device: {},
    });
    expect(r).toContain('ERROR PARSE');
    expect(r).toContain('file: a b.dwg');
    expect(r.split('\n').find((l) => l.startsWith('result'))!.length).toBeLessThan(260);
  });
});

describe('تقرير: أبعاد الرسم وارتفاع النصوص', () => {
  it('يعرض الأبعاد ونسبة النص للرسم ويحسب الإحصاءات', async () => {
    const { textHeightStats } = await import('../src/core/diagnostics');
    expect(textHeightStats([0, 2, 4, 100, NaN])).toEqual({ min: 2, median: 4, max: 100 });
    expect(textHeightStats([])).toBeNull();
    const r = buildReport({
      name: 'x.dxf', bytes: 1, timings: { read: 1, total: 5 }, device: {},
      extent: { w: 100000, h: 50000 }, textHeights: { min: 50, median: 100, max: 500 },
    });
    expect(r).toContain('extent: 1e+5 x 5e+4'.replace('1e+5','100000').replace('5e+4','50000'));
    expect(r).toContain('median text / extent: 0.001');
  });
});
