import { describe, expect, it } from 'vitest';
import { LoadError } from '../src/core/dxf/errors';
import { tokenize } from '../src/core/dxf/tokenizer';

describe('tokenize', () => {
  it('يقرأ الأزواج ويقصّ مسافات رمز المجموعة', () => {
    const t = tokenize('  0\nSECTION\n  2\nENTITIES\n  0\nEOF\n');
    expect(t.length).toBe(3);
    expect(Array.from(t.codes.subarray(0, 3))).toEqual([0, 2, 0]);
    expect(t.values.slice(0, 3)).toEqual(['SECTION', 'ENTITIES', 'EOF']);
  });

  it('يدعم نهايات الأسطر CRLF و CR و LF', () => {
    for (const eol of ['\r\n', '\r', '\n']) {
      const t = tokenize(['0', 'SECTION', '2', 'HEADER', '0', 'EOF', ''].join(eol));
      expect(t.length).toBe(3);
      expect(t.values[1]).toBe('HEADER');
    }
  });

  it('يتوقف عند EOF ويتجاهل ما بعده', () => {
    const t = tokenize('0\nEOF\nهذا\nكلام زائد\n');
    expect(t.length).toBe(1);
  });

  it('يتجاهل التعليقات (999)', () => {
    const t = tokenize('999\nتعليق\n0\nSECTION\n2\nHEADER\n');
    expect(t.length).toBe(2);
    expect(t.values[0]).toBe('SECTION');
  });

  it('يتحمل أسطرًا فارغة في آخر الملف', () => {
    const t = tokenize('0\nSECTION\n2\nHEADER\n\n\n\n');
    expect(t.length).toBe(2);
  });

  it('يحتفظ بقيمة النص كما هي بما فيها المسافات', () => {
    const t = tokenize('1\n  نص بمسافات  \n');
    expect(t.values[0]).toBe('  نص بمسافات  ');
  });

  it('يرمي NOT_DXF عند رمز مجموعة غير رقمي', () => {
    expect(() => tokenize('hello\nworld\n')).toThrow(LoadError);
    try {
      tokenize('hello\nworld\n');
    } catch (error) {
      expect((error as LoadError).code).toBe('NOT_DXF');
    }
  });

  it('يرمي NOT_DXF عند رمز مجموعة فارغ في وسط الملف', () => {
    expect(() => tokenize('0\nSECTION\n\nX\n2\nHEADER\n')).toThrow(LoadError);
  });
});

describe('tokenize: حالات حدّية للقراءة التدفقية', () => {
  it('فاصل أسطر مختلط (CRLF وCR وLF) وآخر سطر بلا فاصل', () => {
    const t = tokenize('0\r\nSECTION\r2\nENTITIES\n0\nEOF');
    expect(Array.from(t.codes.subarray(0, t.length))).toEqual([0, 2, 0]);
    expect(t.values.slice(0, t.length)).toEqual(['SECTION', 'ENTITIES', 'EOF']);
  });

  it('سطر رمز أخير بلا قيمة يُهمل', () => {
    const t = tokenize('0\nSECTION\n2');
    expect(t.length).toBe(1);
  });

  it('رقم السطر في رسالة الخطأ صحيح', () => {
    let msg = '';
    try {
      tokenize('0\nSECTION\n2\nHEADER\nabc\nX\n');
    } catch (e) {
      msg = (e as Error).message;
    }
    expect(msg).toContain('السطر 5');
  });

  it('أكثر من 1024 زوجًا (نمو المخزن)', () => {
    const parts: string[] = [];
    for (let i = 0; i < 5000; i++) parts.push('10', String(i));
    parts.push('0', 'EOF', '');
    const t = tokenize(parts.join('\n'));
    expect(t.length).toBe(5001);
    expect(t.codes[4999]).toBe(10);
    expect(t.values[4999]).toBe('4999');
  });
});
