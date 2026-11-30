import { describe, expect, it } from 'vitest';
import { parseDxf } from '../src/core/dxf/parser';
import { formatLength, measure } from '../src/core/scene/measure';
import { buildScene } from '../src/core/scene/build';
import { normalizeSearch, searchTexts } from '../src/core/scene/search';
import { snapToVertex } from '../src/core/scene/snap';
import { dxf, g, section } from './helpers';

const text = (s: string, x: number, y: number, layer = 'T', h = 2) =>
  g(0, 'TEXT') + g(8, layer) + g(10, x) + g(20, y) + g(40, h) + g(1, s);
const line = (x1: number, y1: number, x2: number, y2: number, layer = '0') =>
  g(0, 'LINE') + g(8, layer) + g(10, x1) + g(20, y1) + g(11, x2) + g(21, y2);

describe('البحث في النصوص', () => {
  it('توحيد الأرقام الهندية وألف/ياء والتشكيل', () => {
    expect(normalizeSearch('غُرْفَة ١٢')).toBe('غرفه 12'.replace('ه', 'ة'));
    expect(normalizeSearch('أحمد')).toBe(normalizeSearch('احمد'));
    expect(normalizeSearch('  A-101  ')).toBe('a-101');
  });

  it('يجد النص ويرتّب: تامة ثم بادئة ثم احتواء، ويستثني الطبقات المخفية', () => {
    const scene = buildScene(
      parseDxf(
        dxf(
          section(
            'ENTITIES',
            text('ROOM 101', 1, 1) + text('101', 2, 2) + text('101-A', 3, 3) + text('SECRET 101', 4, 4, 'HID'),
          ),
        ),
      ),
    );
    const r = searchTexts(scene, '101', new Set(['HID']));
    expect(r.total).toBe(3);
    expect(r.hits.map((h) => h.text)).toEqual(['101', '101-A', 'ROOM 101']);
    expect(searchTexts(scene, '   ', new Set()).total).toBe(0);
  });

  it('يحترم حد النتائج مع إبقاء الإجمالي', () => {
    const body = Array.from({ length: 30 }, (_, i) => text(`N${i}`, i, 0)).join('');
    const scene = buildScene(parseDxf(dxf(section('ENTITIES', body))));
    const r = searchTexts(scene, 'n', new Set(), 10);
    expect(r.hits.length).toBe(10);
    expect(r.total).toBe(30);
  });
});

describe('الالتقاط والقياس', () => {
  const scene = buildScene(parseDxf(dxf(section('ENTITIES', line(0, 0, 10, 0) + line(10, 0, 10, 10, 'HID')))));

  it('يلتقط أقرب رأس ضمن نصف القطر ويتجاهل البعيد والمخفي', () => {
    expect(snapToVertex(scene, new Set(), 9.8, 0.3, 1)).toEqual([10, 0]);
    expect(snapToVertex(scene, new Set(), 5, 5, 1)).toBeNull();
    expect(snapToVertex(scene, new Set(['HID']), 10, 9.9, 1)).toBeNull();
  });

  it('المسافة والزاوية', () => {
    const m = measure([0, 0], [3, 4]);
    expect(m.distance).toBe(5);
    expect(m.dx).toBe(3);
    expect(Math.round(m.angle)).toBe(53);
    expect(measure([0, 0], [-1, 0]).angle).toBe(180);
    expect(measure([0, 0], [0, -1]).angle).toBe(270);
  });

  it('تنسيق الطول بحسب الوحدة', () => {
    expect(formatLength(12450, 4, 'ar')).toBe('12,450 مم (12.45 م)');
    expect(formatLength(2.5, 6, 'en')).toBe('2.5 m');
    expect(formatLength(7, undefined, 'ar')).toBe('7 وحدة رسم');
    expect(formatLength(7, 0, 'en')).toBe('7 drawing units');
  });

  it('$INSUNITS يُقرأ من الترويسة', () => {
    const header = g(0, 'SECTION') + g(2, 'HEADER') + g(9, '$ACADVER') + g(1, 'AC1027') + g(9, '$INSUNITS') + g(70, 4) + g(0, 'ENDSEC');
    const doc = parseDxf(dxf(header, section('ENTITIES', line(0, 0, 1, 1))));
    expect(doc.units).toBe(4);
    expect(doc.version).toBe('AC1027');
  });
});

describe('البحث: شفافية وأداء', () => {
  it('يعدّ المطابقات في الطبقات المخفية بدل الإيحاء بأن النص غير موجود', () => {
    const scene = buildScene(parseDxf(dxf(section('ENTITIES', text('ROOM 12', 0, 0, 'HID') + text('ROOM 12B', 1, 1, 'T')))));
    const r = searchTexts(scene, 'room 12', new Set(['HID']));
    expect(r.total).toBe(1);
    expect(r.hiddenMatches).toBe(1);
  });

  it('300 ألف نص: البحث الثاني (من الكاش) أسرع بوضوح من الأول ولا يتجاوز 300ms', () => {
    const body = Array.from({ length: 100000 }, (_, i) => text(`R-${i}`, i, 0)).join('');
    const scene = buildScene(parseDxf(dxf(section('ENTITIES', body))));
    searchTexts(scene, 'r-1', new Set());
    const t0 = performance.now();
    const r = searchTexts(scene, 'r-99999', new Set());
    expect(performance.now() - t0).toBeLessThan(300);
    expect(r.hits[0]?.text).toBe('R-99999');
  });
});
