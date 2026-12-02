/** يفك رموز \U+XXXX المستخدمة في ملفات DXF القديمة للحروف غير اللاتينية (مثل العربية). */
export function decodeUnicodeEscapes(s: string): string {
  if (!s.includes('\\U+') && !s.includes('\\u+')) return s;
  return s.replace(/\\[Uu]\+([0-9A-Fa-f]{4})/g, (_m, hex: string) =>
    String.fromCharCode(parseInt(hex, 16)),
  );
}

/** رموز %% الخاصة في TEXT: %%c ⌀ ، %%d ° ، %%p ± ، %%% ، وتجاهل %%u و%%o. */
export function decodeControlCodes(s: string): string {
  if (!s.includes('%%')) return s;
  return s
    .replace(/%%[cC]/g, '⌀')
    .replace(/%%[dD]/g, '°')
    .replace(/%%[pP]/g, '±')
    .replace(/%%%/g, '%')
    .replace(/%%[uUoO]/g, '');
}

/** نص TEXT جاهز للعرض. */
export function cleanPlainText(raw: string): string {
  return decodeControlCodes(decodeUnicodeEscapes(raw));
}

/**
 * ينظّف نص MTEXT: يزيل أكواد التنسيق (الخط، الحجم، اللون...) ويحوّل \P إلى سطر جديد
 * والكسور المكدّسة \S1/2; إلى 1/2.
 */
export function cleanMText(raw: string): string {
  const input = decodeControlCodes(decodeUnicodeEscapes(raw));
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i] as string;
    if (ch === '{' || ch === '}') continue;
    if (ch === '^' && input[i + 1] === 'J') {
      out += '\n'; // ^J: رمز سطر جديد (LF) بصيغة الأحرف الضابطة
      i++;
      continue;
    }
    if (ch !== '\\') {
      out += ch;
      continue;
    }
    const next = input[i + 1];
    if (next === undefined) break;
    if (next === 'P') {
      out += '\n';
      i++;
    } else if (next === '\\' || next === '{' || next === '}') {
      out += next;
      i++;
    } else if (next === '~') {
      out += ' ';
      i++;
    } else if ('fFHhCcQqTtWwAaSpX'.includes(next)) {
      // أكواد بمعاملات تنتهي بـ ;
      const end = input.indexOf(';', i);
      if (end === -1) {
        i = input.length;
      } else {
        if (next === 'S') out += input.slice(i + 2, end).replace(/[\^#]/g, '/');
        i = end;
      }
    } else if ('LlOoKk'.includes(next)) {
      i++; // مفاتيح خط سفلي/علوي/يتوسطه خط
    } else {
      i++; // هروب غير معروف: نتجاهله
    }
  }
  return out;
}

/**
 * معامل ارتفاع MTEXT من أكواد \H (مثل {\H0.3x;نص} نسبيًا أو \H2.5; مطلقًا بوحدات الرسم).
 * النص الواحد قد يخلط ارتفاعات، فنرجع معامل الارتفاع الذي يغطي أكثر الحروف المرئية
 * (لأننا نرسم MTEXT بارتفاع واحد). المجموعات { } تعيد الارتفاع السابق عند إغلاقها.
 */
export function mtextHeightScale(raw: string, baseHeight: number): number {
  if (!raw.includes('\\H') && !raw.includes('\\h')) return 1;
  const input = decodeControlCodes(decodeUnicodeEscapes(raw));
  const stack: number[] = [];
  let scale = 1;
  const weight = new Map<number, number>();
  for (let i = 0; i < input.length; i++) {
    const ch = input[i] as string;
    if (ch === '{') {
      stack.push(scale);
    } else if (ch === '}') {
      scale = stack.pop() ?? scale;
    } else if (ch === '\\') {
      const next = input[i + 1];
      if (next === 'H' || next === 'h') {
        const end = input.indexOf(';', i);
        if (end === -1) break;
        const body = input.slice(i + 2, end).trim();
        const value = parseFloat(body);
        if (Number.isFinite(value) && value > 0) {
          scale = body.endsWith('x') || body.endsWith('X') ? scale * value : baseHeight > 0 ? value / baseHeight : 1;
        }
        i = end;
      } else if (next !== undefined && 'fFCcQqTtWwAaSpX'.includes(next)) {
        const end = input.indexOf(';', i);
        if (end === -1) break;
        i = end;
      } else if (next !== undefined) {
        i++; // \P و\~ وما شابه: حرف هروب واحد
      }
    } else if (ch !== ' ' && ch !== '\n') {
      weight.set(scale, (weight.get(scale) ?? 0) + 1);
    }
  }
  let best = 1;
  let bestN = -1;
  for (const [s, n] of weight) {
    if (n > bestN) {
      best = s;
      bestN = n;
    }
  }
  return Number.isFinite(best) && best >= 1e-3 && best <= 1e3 ? best : 1;
}
