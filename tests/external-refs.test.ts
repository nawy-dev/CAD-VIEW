import { describe, expect, it } from 'vitest';
import { parseDxf } from '../src/core/dxf/parser';
import { buildScene } from '../src/core/scene/build';
import { dxf, g, section } from './helpers';

const defs = (handle: string, kind: string, path: string) =>
  section('OBJECTS', g(0, kind) + g(5, handle) + g(1, path));

describe('IMAGE وUNDERLAY: إطار واسم الملف', () => {
  it('IMAGE: إطار من متجهي البكسل وحجم الصورة، وتسمية باسم الملف من OBJECTS، ويبقى في التنبيه', () => {
    const img =
      g(0, 'IMAGE') + g(8, 'IMG') + g(10, 100) + g(20, 200) + g(11, 0.5) + g(21, 0) + g(12, 0) + g(22, 0.5) +
      g(13, 400) + g(23, 200) + g(340, 'a1');
    const doc = parseDxf(dxf(section('ENTITIES', img), defs('A1', 'IMAGEDEF', 'C:\\survey\\site-scan.jpg')));
    const scene = buildScene(doc);
    const frame = scene.batches.flatMap((b) => b.paths)[0]!;
    expect(Array.from(frame.pts).slice(0, 8)).toEqual([100, 200, 300, 200, 300, 300, 100, 300]);
    expect(scene.texts.map((x) => x.lines.join(''))).toEqual(['IMAGE: site-scan.jpg']);
    expect(scene.stats.unsupported['IMAGE']).toBe(1);
  });

  it('PDFUNDERLAY: إطار من حدود القص مع الإزاحة والتدوير والمقياس', () => {
    const u =
      g(0, 'PDFUNDERLAY') + g(8, 'PDF') + g(10, 10) + g(20, 0) + g(41, 2) + g(42, 2) + g(50, 90) +
      g(11, 0) + g(21, 0) + g(11, 5) + g(21, 3) + g(340, 'B2');
    const doc = parseDxf(dxf(section('ENTITIES', u), defs('B2', 'PDFDEFINITION', '/plans/level-1.pdf')));
    const scene = buildScene(doc);
    const pts = Array.from(scene.batches.flatMap((b) => b.paths)[0]!.pts).map((n) => Math.round(n * 1000) / 1000);
    // (0,0)→(10,0) ؛ (5,0)*2 مدوَّرة 90° → (10,10) ؛ (5,3)*2 → (10-6,10) ؛ (0,3)*2 → (4,0)
    expect(pts.slice(0, 8)).toEqual([10, 0, 10, 10, 4, 10, 4, 0]);
    expect(scene.texts[0]?.lines.join('')).toBe('PDF: level-1.pdf');
    expect(scene.stats.unsupported['PDFUNDERLAY']).toBe(1);
  });

  it('بلا حدود قص ولا تعريف: لا يسقط ولا يرمي، والتسمية تشير لعدم معرفة الملف', () => {
    const u = g(0, 'PDFUNDERLAY') + g(8, '0') + g(10, 1) + g(20, 2) + g(340, 'ZZ');
    const doc = parseDxf(dxf(section('ENTITIES', u)));
    const scene = buildScene(doc);
    expect(scene.batches.flatMap((b) => b.paths).length).toBe(0);
    expect(scene.texts[0]?.lines.join('')).toBe('PDF (?)');
  });
});
