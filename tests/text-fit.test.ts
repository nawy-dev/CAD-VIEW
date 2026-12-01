import { describe, expect, it } from 'vitest';
import { parseDxf } from '../src/core/dxf/parser';
import { buildScene } from '../src/core/scene/build';
import { entitiesDoc, rec } from './helpers';

const text = (h: number, align: number, x2: number, y2: number) =>
  rec('TEXT', [8, '0'], [10, 0], [20, 0], [40, h], [1, 'F.G.L=6.727 M'], [72, align], [11, x2], [21, y2], [73, 0]);

describe('نص محاذاة/ملاءمة (72 = 3 أو 5)', () => {
  it('aligned: الارتفاع يُعاد حسابه من الطول بين النقطتين والاتجاه يتبعهما', () => {
    const sc = buildScene(parseDxf(entitiesDoc(text(40.98, 3, 0, 20))));
    const t = sc.texts[0]!;
    expect(t.fit).toEqual({ length: 20, mode: 'aligned' });
    expect(t.height).toBeLessThan(5); // لا 40.98
    expect(t.rotation).toBeCloseTo(Math.PI / 2);
  });
  it('fit: الارتفاع كما هو والعرض يُضبط وقت الرسم', () => {
    const sc = buildScene(parseDxf(entitiesDoc(text(2, 5, 30, 0))));
    const t = sc.texts[0]!;
    expect(t.height).toBe(2);
    expect(t.fit).toEqual({ length: 30, mode: 'fit' });
  });
  it('محاذاة عادية بلا fit', () => {
    const sc = buildScene(parseDxf(entitiesDoc(text(2, 0, 0, 0))));
    expect(sc.texts[0]!.fit).toBeUndefined();
  });
});

describe('XDATA توضيحي', () => {
  it('AcadAnnotative يُوسَم على النص', () => {
    const doc = parseDxf(entitiesDoc(rec('MTEXT', [8, '0'], [10, 0], [20, 0], [40, 5], [1, 'x'], [1001, 'AcadAnnotative'])));
    const sc = buildScene(doc);
    expect(sc.texts[0]!.src?.anno).toBe(true);
    expect(sc.texts[0]!.src?.raw).toBe('x');
  });
});
