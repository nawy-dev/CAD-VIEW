import { describe, expect, it } from 'vitest';
import { FloatPool } from '../src/core/scene/pool';
import { sceneBuffers } from '../src/loader/open-core';
import { buildScene } from '../src/core/scene/build';
import { parseDxf } from '../src/core/dxf/parser';
import { entitiesDoc, rec } from './helpers';

describe('FloatPool', () => {
  it('ينسخ القيم في نوافذ مستقلة على مخزن مشترك', () => {
    const p = new FloatPool();
    const a = p.alloc([1, 2, 3]);
    const b = p.alloc([4, 5]);
    expect([...a]).toEqual([1, 2, 3]);
    expect([...b]).toEqual([4, 5]);
    expect(a.buffer).toBe(b.buffer);
    b[0] = 99;
    expect(a[2]).toBe(3);
  });
  it('مصفوفة كبيرة جدًا تأخذ مخزنًا مستقلًا', () => {
    const p = new FloatPool();
    const big = p.alloc(new Array(400000).fill(1));
    expect(big.length).toBe(400000);
  });
  it('آلاف المسارات تشترك في عدد قليل جدًا من المخازن', () => {
    const lines = Array.from({ length: 5000 }, (_, i) => rec('LINE', [8, '0'], [10, i], [20, 0], [11, i + 1], [21, 1]));
    const sc = buildScene(parseDxf(entitiesDoc(...lines)));
    expect(sc.batches.reduce((n, b) => n + b.paths.length, 0)).toBeGreaterThan(1000);
    expect(sceneBuffers(sc).length).toBeLessThanOrEqual(2);
  });
});
