import { describe, expect, it } from 'vitest';
import { patternSegments } from '../src/core/geometry/hatch';
import { parseDxf } from '../src/core/dxf/parser';
import { buildScene } from '../src/core/scene/build';
import { dxf, g, section } from './helpers';

const square = [0, 0, 10, 0, 10, 10, 0, 10];

describe('تهشير النمط', () => {
  it('خطوط أفقية بمسافة 2 داخل مربع 10×10', () => {
    const seg = patternSegments([square], [{ angle: 0, bx: 0, by: 0, ox: 0, oy: 2 }])!;
    expect(seg.length / 4).toBe(5); // y = 2,4,6,8 + حافة y=0 تُحتسب ضمن (0,10]
    for (let i = 0; i < seg.length; i += 4) {
      expect(seg[i + 1]).toBe(seg[i + 3]); // أفقي
      expect(Math.min(seg[i]!, seg[i + 2]!)).toBeCloseTo(0);
      expect(Math.max(seg[i]!, seg[i + 2]!)).toBeCloseTo(10);
    }
  });

  it('الثقوب تُحترم (even-odd): خط يعبر مربعًا بداخله مربع ثقب يعطي مقطعين', () => {
    const hole = [4, 4, 6, 4, 6, 6, 4, 6];
    const seg = patternSegments([square, hole], [{ angle: 0, bx: 0, by: 5, ox: 0, oy: 100 }])!;
    expect(seg.length / 4).toBe(2);
  });

  it('خط مائل 45° يقص عند الحدود، ونمط أكثف من الحد يرجع null', () => {
    const seg = patternSegments([square], [{ angle: 45, bx: 0, by: 0, ox: 0, oy: 3 }])!;
    expect(seg.length).toBeGreaterThan(0);
    for (let i = 0; i < seg.length; i++) expect(seg[i]!).toBeGreaterThanOrEqual(-1e-9);
    expect(patternSegments([square], [{ angle: 0, bx: 0, by: 0, ox: 0, oy: 0.001 }])).toBeNull();
    expect(patternSegments([square], [{ angle: 0, bx: 0, by: 0, ox: 0, oy: 0 }])).toBeNull();
  });

  it('HATCH بنمط يُرسم بخطوط ولا يُحتسب كناقص، بدون بيانات نمط يبقى ناقصًا', () => {
    const base =
      g(0, 'HATCH') + g(8, '0') + g(2, 'ANSI31') + g(70, 0) + g(91, 1) + g(92, 2) + g(72, 0) + g(73, 1) + g(93, 4) +
      g(10, 0) + g(20, 0) + g(10, 10) + g(20, 0) + g(10, 10) + g(20, 10) + g(10, 0) + g(20, 10) + g(75, 0);
    const withPattern =
      base + g(76, 1) + g(52, 0) + g(41, 1) + g(77, 0) + g(78, 1) + g(53, 0) + g(43, 0) + g(44, 0) + g(45, 0) + g(46, 2) +
      g(79, 0) + g(47, 1) + g(98, 0);
    const a = buildScene(parseDxf(dxf(section('ENTITIES', withPattern))));
    expect(a.stats.unsupported['HATCH(pattern)']).toBeUndefined();
    const segs = a.batches.flatMap((b) => b.paths).filter((p) => p.disjoint);
    expect(segs.length).toBe(1);
    expect(segs[0]!.pts.length / 4).toBe(5);
    expect(a.batches.flatMap((b) => b.paths).some((p) => p.closed)).toBe(true); // الحدود

    const b = buildScene(parseDxf(dxf(section('ENTITIES', base))));
    expect(b.stats.unsupported['HATCH(pattern)']).toBe(1);
  });
});
