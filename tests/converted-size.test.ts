import { describe, expect, it } from 'vitest';
import { LoadError } from '../src/core/dxf/errors';
import { MAX_CONVERTED_BYTES, MAX_FILE_BYTES, openDrawing, openDrawingCore } from '../src/loader/open-core';

/** رأس DWG صالح التعرّف (AC1027) بحجم صغير. */
const smallDwg = (): ArrayBuffer => {
  const b = new Uint8Array(64);
  b.set(new TextEncoder().encode('AC1027'));
  return b.buffer;
};

describe('حد الحجم مع تحويل DWG', () => {
  it('السقف المخصص للناتج المحوَّل أوسع من حد الملف الأصلي', () => {
    expect(MAX_CONVERTED_BYTES).toBeGreaterThan(MAX_FILE_BYTES);
  });

  it('openDrawing يحترم الحد الممرَّر', () => {
    const buf = new Uint8Array(20).buffer;
    let code: string | undefined;
    try {
      openDrawing('x.dxf', buf, undefined, 10);
    } catch (e) {
      code = (e as LoadError).code;
    }
    expect(code).toBe('TOO_LARGE');
  });

  it('DWG صغير يتحوّل لـ DXF أكبر من 150MB ولا يُرفض بسبب الحجم', async () => {
    const big = new Uint8Array(MAX_FILE_BYTES + 1024 * 1024); // أكبر من حد الملف الأصلي
    let code: string | undefined;
    try {
      await openDrawingCore('a.dwg', smallDwg(), async () => big);
    } catch (e) {
      code = (e as LoadError).code;
    }
    expect(code).not.toBe('TOO_LARGE'); // يفشل لاحقًا لأن المحتوى أصفار، لا بسبب الحجم
  });

  it('DWG أصلي أكبر من 150MB ما زال يُرفض', async () => {
    const huge = new Uint8Array(MAX_FILE_BYTES + 1);
    huge.set(new TextEncoder().encode('AC1027'));
    await expect(openDrawingCore('a.dwg', huge.buffer, async () => new Uint8Array(1))).rejects.toThrow();
  });
});
