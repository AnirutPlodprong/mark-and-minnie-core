const THAI_NUM = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
const THAI_UNIT = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน', 'ล้าน'];

function readIntSegment(numStr: string): string {
  let out = '';
  const len = numStr.length;
  for (let i = 0; i < len; i++) {
    const digit = Number(numStr[i]);
    const pos = len - i - 1;
    if (digit === 0) continue;
    if (pos === 0 && digit === 1 && len > 1) {
      out += 'เอ็ด';
    } else if (pos === 1 && digit === 2) {
      out += 'ยี่สิบ';
    } else if (pos === 1 && digit === 1) {
      out += 'สิบ';
    } else {
      out += THAI_NUM[digit] + THAI_UNIT[pos];
    }
  }
  return out;
}

function readInteger(n: number): string {
  if (n === 0) return 'ศูนย์';
  const s = String(Math.floor(n));
  if (s.length <= 6) return readIntSegment(s);
  const head = s.slice(0, s.length - 6);
  const tail = s.slice(s.length - 6);
  return `${readInteger(Number(head))}ล้าน${readIntSegment(tail)}`;
}

/**
 * Convert a numeric amount to standard Thai Baht text (e.g. 12500 -> หนึ่งหมื่นสองพันห้าร้อยบาทถ้วน).
 */
export function bahtText(amount: number): string {
  if (!Number.isFinite(amount)) return 'ศูนย์บาทถ้วน';
  const neg = amount < 0;
  const abs = Math.round(Math.abs(amount) * 100) / 100;
  const intPart = Math.floor(abs);
  const satang = Math.round((abs - intPart) * 100);

  let result = `${readInteger(intPart)}บาท`;
  if (satang === 0) {
    result += 'ถ้วน';
  } else {
    result += `${readIntSegment(String(satang))}สตางค์`;
  }
  return neg ? `ลบ${result}` : result;
}
