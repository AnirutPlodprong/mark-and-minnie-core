import dayjs from 'dayjs';

const THAI_DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];
const THAI_MONTHS_FULL = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

/**
 * Check if two half-open date ranges [aStart, aEnd) and [bStart, bEnd) overlap.
 * Follows BR-01: check_out day is NOT counted as occupied.
 */
export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && aEnd > bStart;
}

/**
 * Check if a single date (YYYY-MM-DD) falls inside [start, end).
 */
export function isDateInRange(date: string, start: string, end: string): boolean {
  return start <= date && date < end;
}

/**
 * Calculate number of nights between checkIn and checkOut.
 */
export function calcNights(checkIn: string, checkOut: string): number {
  const diff = dayjs(checkOut).diff(dayjs(checkIn), 'day');
  return Math.max(0, diff);
}

/**
 * Format YYYY-MM-DD to DD/MM/YYYY.
 */
export function formatDateShort(dateStr: string): string {
  return dayjs(dateStr).format('DD/MM/YYYY');
}

export function formatThaiFullDate(dateStr: string): string {
  const dt = dayjs(dateStr);
  return `วัน${THAI_DAYS[dt.day()]}ที่ ${dt.date()} ${THAI_MONTHS_SHORT[dt.month()]} ${dt.year() + 543}`;
}

export function formatThaiDateBE(dateStr: string): string {
  if (!dateStr) return '-';
  const dt = dayjs(dateStr);
  return `${dt.date()} ${THAI_MONTHS_SHORT[dt.month()]} ${dt.year() + 543}`;
}

export function formatThaiMonthYear(date: dayjs.Dayjs): string {
  return `${THAI_MONTHS_FULL[date.month()]} ${date.year() + 543}`;
}

export function formatThaiDayShort(dateStr: string): string {
  const dt = dayjs(dateStr);
  return `${dt.date()} ${THAI_MONTHS_SHORT[dt.month()]}`;
}

/**
 * Return 4-digit Thai Buddhist Era YYMM (e.g. Dec 2026 -> "6912").
 */
export function toThaiYYMM(dateStr?: string): string {
  const dt = dateStr ? dayjs(dateStr) : dayjs();
  const beYear = String((dt.year() + 543) % 100).padStart(2, '0');
  const month = String(dt.month() + 1).padStart(2, '0');
  return `${beYear}${month}`;
}
