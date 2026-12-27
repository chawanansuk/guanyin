// ข้อความที่หน้าเซียมซีใช้ร่วมกัน
export const GRADE_TH = {'上': 'ใบดี', '中': 'ใบกลาง', '下': 'ใบให้เพิ่มความรอบคอบ'} as const;

const DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
/** เลขจีนของ 1–100 เช่น 27 → 二十七 */
export function hanNumber(n: number): string {
  if (n === 100) return '一百';
  const tens = Math.floor(n / 10), ones = n % 10;
  return (tens > 1 ? DIGITS[tens] : '') + (tens ? '十' : '') + DIGITS[ones];
}
