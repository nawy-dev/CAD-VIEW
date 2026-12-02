/**
 * مخازن إحداثيات مشتركة: كل مصفوفة Float64Array تكون «نافذة» على مخزن كبير مشترك بدل مخزن مستقل.
 * السبب: نقل (transfer) مئات الآلاف من المخازن المنفصلة من الـ Worker إلى الصفحة يتباطأ تربيعيًا
 * (قيس: 100 ألف ≈ 3 ثوانٍ، 400 ألف ≈ 50 ثانية)، بينما نقل بضعة مخازن كبيرة شبه لحظي.
 */
const CHUNK = 1 << 20; // عدد عناصر المخزن الواحد (8MB)

export class FloatPool {
  private buf = new Float64Array(CHUNK);
  private used = 0;

  /** نسخة من القيم داخل المخزن المشترك (أو مخزن مستقل إن كانت كبيرة جدًا). */
  alloc(src: ArrayLike<number>): Float64Array {
    const n = src.length;
    if (n > CHUNK >> 2) return Float64Array.from(src);
    if (this.used + n > this.buf.length) {
      this.buf = new Float64Array(CHUNK);
      this.used = 0;
    }
    const out = this.buf.subarray(this.used, this.used + n);
    out.set(src as number[]);
    this.used += n;
    return out;
  }
}
