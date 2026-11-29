import { describe, expect, it } from 'vitest';
import { parseDxf } from '../src/core/dxf/parser';
import { buildScene } from '../src/core/scene/build';
import { dxf, g, section } from './helpers';

const paths = (s: ReturnType<typeof buildScene>) => s.batches.flatMap((b) => b.paths);

describe('LEADER / MULTILEADER', () => {
  it('LEADER يُرسم كمسار مفتوح بعدد رؤوسه ولا يُحصى كغير مدعوم', () => {
    const e = g(0, 'LEADER') + g(8, '0') + g(76, 3) + g(10, 0) + g(20, 0) + g(10, 5) + g(20, 5) + g(10, 9) + g(20, 5);
    const s = buildScene(parseDxf(dxf(section('ENTITIES', e))));
    const p = paths(s);
    expect(p.length).toBe(1);
    expect(Array.from(p[0]!.pts)).toEqual([0, 0, 5, 5, 9, 5]);
    expect(p[0]!.closed).toBe(false);
    expect(s.stats.unsupported['LEADER']).toBeUndefined();
  });

  it('MULTILEADER: كل LEADER_LINE مسار، ونقطة الجذر خارجها لا تُرسم، والنص يُحصى', () => {
    const e =
      g(0, 'MULTILEADER') + g(8, 'ANN') + g(302, 'LEADER{') + g(10, 100) + g(20, 100) +
      g(304, 'LEADER_LINE{') + g(10, 0) + g(20, 0) + g(10, 4) + g(20, 4) + g(305, '}') +
      g(304, 'LEADER_LINE{') + g(10, 1) + g(20, 1) + g(10, 2) + g(20, 3) + g(305, '}') +
      g(303, '}') + g(304, 'نص');
    const s = buildScene(parseDxf(dxf(section('ENTITIES', e))));
    expect(paths(s).length).toBe(2);
    expect(s.stats.unsupported['MULTILEADER(text)']).toBe(1); // نص بلا موقع/ارتفاع: لا يُرسم ويُحصى
    expect(s.layers.some((l) => l.name === 'ANN')).toBe(true);
  });

  it('MULTILEADER بلا خطوط لا يرمي خطأً', () => {
    const s = buildScene(parseDxf(dxf(section('ENTITIES', g(0, 'MULTILEADER') + g(8, '0')))));
    expect(paths(s).length).toBe(0);
  });

  it('LEADER مع normal سالب لا ينعكس (رؤوسه بإحداثيات العالم)', () => {
    const e = g(0, 'LEADER') + g(8, '0') + g(210, 0) + g(220, 0) + g(230, -1) + g(10, 1) + g(20, 1) + g(10, 5) + g(20, 1);
    const p = paths(buildScene(parseDxf(dxf(section('ENTITIES', e)))));
    expect(Array.from(p[0]!.pts)).toEqual([1, 1, 5, 1]);
  });

  it('MULTILEADER بلا 305 لا يبتلع نقاطًا بعد إغلاق LEADER{', () => {
    const e =
      g(0, 'MULTILEADER') + g(8, '0') + g(302, 'LEADER{') + g(304, 'LEADER_LINE{') + g(10, 0) + g(20, 0) + g(10, 4) + g(20, 4) +
      g(303, '}') + g(301, '}') + g(10, 50) + g(20, 50) + g(10, 60) + g(20, 60);
    const p = paths(buildScene(parseDxf(dxf(section('ENTITIES', e)))));
    expect(p.length).toBe(1);
    expect(Array.from(p[0]!.pts)).toEqual([0, 0, 4, 4]);
  });

  it('MULTILEADER: نص CONTEXT_DATA يُرسم عند موقعه (12/22) بارتفاعه (41)', () => {
    const e =
      g(0, 'MULTILEADER') + g(8, 'ANN') + g(300, 'CONTEXT_DATA{') + g(40, 1) + g(41, 2.5) + g(12, 10) + g(22, 20) +
      g(304, 'A-101') + g(302, 'LEADER{') + g(304, 'LEADER_LINE{') + g(10, 0) + g(20, 0) + g(10, 9) + g(20, 19) +
      g(305, '}') + g(303, '}') + g(301, '}');
    const s = buildScene(parseDxf(dxf(section('ENTITIES', e))));
    expect(paths(s).length).toBe(1);
    expect(s.texts.map((t) => t.lines.join(''))).toEqual(['A-101']);
    expect(s.texts[0]?.height).toBe(2.5);
    expect(s.stats.unsupported['MULTILEADER(text)']).toBeUndefined();
  });
});
