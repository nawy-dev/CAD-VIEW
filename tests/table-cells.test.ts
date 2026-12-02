import { describe, expect, it } from 'vitest';
import { parseDxf } from '../src/core/dxf/parser';
import { buildScene } from '../src/core/scene/build';
import { rec } from './helpers';

const cell = (x0: number, y0: number, x1: number, y1: number) =>
  rec('LINE', [8, '0'], [10, x0], [20, y0], [11, x1], [21, y0]) +
  rec('LINE', [8, '0'], [10, x1], [20, y0], [11, x1], [21, y1]) +
  rec('LINE', [8, '0'], [10, x1], [20, y1], [11, x0], [21, y1]) +
  rec('LINE', [8, '0'], [10, x0], [20, y1], [11, x0], [21, y0]);
const mt = (x: number, y: number, s: string) => rec('MTEXT', [8, '0'], [10, x], [20, y], [40, 2], [1, s], [71, 0]);

describe('محاذاة نصوص خانات الجداول', () => {
  const doc = (body: string) =>
    parseDxf(
      '0\nSECTION\n2\nBLOCKS\n0\nBLOCK\n8\n0\n2\n*T7\n70\n0\n10\n0\n20\n0\n30\n0\n' +
        body +
        '0\nENDBLK\n8\n0\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nENDSEC\n0\nEOF\n',
    );
  it('نقطة في مركز الخانة: وسط×وسط (5)', () => {
    const d = doc(cell(0, 0, 100, 50) + mt(50, 25, 'VALUE'));
    const m = d.blocks.get('*T7')!.entities.find((e) => e.type === 'MTEXT');
    expect(m && m.type === 'MTEXT' ? m.attachment : 0).toBe(5);
  });
  it('نقطة قرب الزاوية العليا اليسرى: أعلى اليسار (1)', () => {
    const d = doc(cell(0, 0, 100, 50) + mt(3, 45, 'LABEL'));
    const m = d.blocks.get('*T7')!.entities.find((e) => e.type === 'MTEXT');
    expect(m && m.type === 'MTEXT' ? m.attachment : 0).toBe(1);
  });
  it('بلوك غير جدول لا يُمَس، والنص يبقى 0 فيُعامل وسطًا', () => {
    const d = parseDxf(
      '0\nSECTION\n2\nBLOCKS\n0\nBLOCK\n8\n0\n2\nPLAIN\n70\n0\n10\n0\n20\n0\n30\n0\n' + cell(0, 0, 100, 50) + mt(3, 45, 'X') + '0\nENDBLK\n8\n0\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n0\nENDSEC\n0\nEOF\n',
    );
    const m = d.blocks.get('PLAIN')!.entities.find((e) => e.type === 'MTEXT');
    expect(m && m.type === 'MTEXT' ? m.attachment : -1).toBe(0);
    expect(buildScene(d).texts.length).toBe(0);
  });
});
