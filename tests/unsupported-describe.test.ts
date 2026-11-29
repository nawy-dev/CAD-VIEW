import { describe, expect, it } from 'vitest';
import { describeUnsupported } from '../src/i18n/unsupported';
import { parseDxf } from '../src/core/dxf/parser';
import { dxf, g, section } from './helpers';

describe('وصف العناصر غير المرسومة', () => {
  it('كل الأنواع تُعرض بلا اقتطاع، مرتبة بالأكثر، مع وصف مفهوم', () => {
    const u: Record<string, number> = {};
    for (let i = 0; i < 9; i++) u[`TYPE${i}`] = i + 1;
    u['3DSOLID'] = 44;
    const items = describeUnsupported(u, 'ar');
    expect(items.length).toBe(10);
    expect(items[0]?.type).toBe('3DSOLID');
    expect(items[0]?.label).toContain('مجسمات');
  });

  it('نوع مجهول يظهر باسمه الخام ورسالة عامة، والإنجليزية متاحة', () => {
    const [a] = describeUnsupported({ FOO: 2 }, 'en');
    expect(a?.label).toBe('FOO');
    expect(a?.hint).toContain('not support');
  });

  it('أصفار تُستبعد، وورقة الرسم والتهشير مغطّيان في اللغتين', () => {
    const items = describeUnsupported({ PAPERSPACE: 3, 'HATCH(pattern)': 1, ZERO: 0 }, 'ar');
    expect(items.map((i) => i.type)).toEqual(['PAPERSPACE', 'HATCH(pattern)']);
    expect(describeUnsupported({ PAPERSPACE: 1 }, 'en')[0]?.label).toContain('Layout');
  });

  it('عناصر ورقة الرسم (67=1) تُحصى ولا تُعرض مع الموديل', () => {
    const e = g(0, 'LINE') + g(8, '0') + g(10, 0) + g(20, 0) + g(11, 1) + g(21, 1);
    const paper = g(0, 'LINE') + g(8, '0') + g(67, 1) + g(10, 0) + g(20, 0) + g(11, 5) + g(21, 5);
    const doc = parseDxf(dxf(section('ENTITIES', e + paper + paper)));
    expect(doc.entities.length).toBe(1);
    expect(doc.unsupported['PAPERSPACE']).toBe(2);
  });
});
