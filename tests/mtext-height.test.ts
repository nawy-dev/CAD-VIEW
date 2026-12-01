import { describe, expect, it } from 'vitest';
import { mtextHeightScale } from '../src/core/dxf/text';
import { parseDxf } from '../src/core/dxf/parser';
import { buildScene } from '../src/core/scene/build';
import { dxf, g, rec, section } from './helpers';

describe('ارتفاع MTEXT من \\H', () => {
  it('بلا \\H معامل 1', () => {
    expect(mtextHeightScale('نص عادي \\Pسطر', 40)).toBe(1);
  });

  it('نسبي بـ x ومطلق، ويُطبَّق على الغالب من الحروف', () => {
    expect(mtextHeightScale('{\\H0.25x;F.G.L=7.110 M}', 40)).toBeCloseTo(0.25);
    expect(mtextHeightScale('\\H10;F.G.L', 40)).toBeCloseTo(0.25);
    expect(mtextHeightScale('{\\fArial|b0;\\H0.5x;abcdefgh}ab', 2)).toBeCloseTo(0.5);
  });

  it('المجموعة تعيد الارتفاع عند إغلاقها، والمعاملات النسبية تتراكم', () => {
    expect(mtextHeightScale('{\\H0.5x;a}bcdefgh', 1)).toBe(1); // الغالبية خارج المجموعة
    expect(mtextHeightScale('{\\H0.5x;{\\H0.5x;abc}}', 1)).toBeCloseTo(0.25);
  });

  it('يصل للمشهد: MTEXT بارتفاع 40 و\\H0.25x يُرسم بارتفاع 10', () => {
    const e = g(0, 'MTEXT') + g(8, 'T') + g(10, 0) + g(20, 0) + g(40, 40) + g(71, 1) + g(1, '{\\H0.25x;F.G.L=7.110 M}');
    const scene = buildScene(parseDxf(dxf(section('ENTITIES', e))));
    expect(scene.texts[0]?.height).toBeCloseTo(10);
  });
});

describe('mtextHeightScale: قيم متطرفة', () => {
  it('معامل ضخم يُهمل', () => {
    expect(mtextHeightScale('{\\H1e300x;abc}', 1)).toBe(1);
  });
});

import { textScaleOf } from '../src/core/geometry/matrix';

describe('textScaleOf: مقياس غير متساوٍ', () => {
  it('الارتفاع يتبع المحور الرأسي وعامل العرض يعوّض', () => {
    const r = textScaleOf([2, 0, 0, 10, 0, 0]);
    expect(r.height).toBe(10);
    expect(r.widthFactor).toBeCloseTo(0.2);
  });
  it('مقياس متساوٍ ودوران لا يغيّران شيئًا', () => {
    const c = Math.cos(1), s = Math.sin(1);
    const r = textScaleOf([3 * c, 3 * s, -3 * s, 3 * c, 5, 5]);
    expect(r.height).toBeCloseTo(3);
    expect(r.widthFactor).toBeCloseTo(1);
  });
  it('INSERT بمقياس (1، 5): نص بارتفاع 2 يصبح 10 وعرضه مُعوَّض', () => {
    const blk = section('BLOCKS', rec('BLOCK', [2, 'B'], [10, 0], [20, 0]) +
      rec('TEXT', [8, '0'], [10, 0], [20, 0], [40, 2], [1, 'abc']) + rec('ENDBLK'));
    const ents = section('ENTITIES', rec('INSERT', [8, '0'], [2, 'B'], [10, 0], [20, 0], [41, 1], [42, 5]));
    const sc = buildScene(parseDxf(dxf(blk, ents)));
    expect(sc.texts[0]?.height).toBeCloseTo(10);
    expect(sc.texts[0]?.widthFactor).toBeCloseTo(0.2);
  });
});
