import dayjs from 'dayjs';
import { Booking, Room, RoomBlock, RoomStatusInfo } from '../types';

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
 * Format YYYY-MM-DD to Thai short date DD/MM/YYYY (AD) or readable Thai format.
 */
export function formatDateShort(dateStr: string): string {
  return dayjs(dateStr).format('DD/MM/YYYY');
}

const THAI_DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const THAI_MONTHS_SHORT = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
];
const THAI_MONTHS_FULL = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
];

export function formatThaiFullDate(dateStr: string): string {
  const dt = dayjs(dateStr);
  return `วัน${THAI_DAYS[dt.day()]}ที่ ${dt.date()} ${THAI_MONTHS_SHORT[dt.month()]} ${dt.year()}`;
}

export function formatThaiMonthYear(date: dayjs.Dayjs): string {
  return `${THAI_MONTHS_FULL[date.month()]} ${date.year()}`;
}

export function formatThaiDayShort(dateStr: string): string {
  const dt = dayjs(dateStr);
  return `${dt.date()} ${THAI_MONTHS_SHORT[dt.month()]}`;
}

/**
 * Get the status of a specific room on a specific date.
 */
export function getRoomStatusOnDate(
  room: Room,
  date: string,
  bookings: Booking[],
  roomBlocks: RoomBlock[]
): RoomStatusInfo {
  if (!room.isActive) {
    return { status: 'inactive' };
  }

  const block = roomBlocks.find(
    (rb) => rb.roomId === room.id && isDateInRange(date, rb.startDate, rb.endDate)
  );
  if (block) {
    return { status: 'blocked', block };
  }

  const activeBooking = bookings.find(
    (b) =>
      b.status !== 'cancelled' &&
      b.rooms.some((r) => r.roomId === room.id) &&
      isDateInRange(date, b.checkIn, b.checkOut)
  );

  if (activeBooking) {
    return {
      status: activeBooking.status === 'tentative' ? 'tentative' : 'confirmed',
      booking: activeBooking,
    };
  }

  return { status: 'available' };
}

/**
 * Find rooms available throughout the entire [checkIn, checkOut) range.
 * Optionally excludes a specific bookingId (when editing an existing booking).
 */
export function getAvailableRoomsForRange(
  rooms: Room[],
  bookings: Booking[],
  roomBlocks: RoomBlock[],
  checkIn: string,
  checkOut: string,
  excludeBookingId?: number
): { available: Room[]; conflicts: Map<number, string> } {
  const available: Room[] = [];
  const conflicts = new Map<number, string>();

  if (!checkIn || !checkOut || checkOut <= checkIn) {
    return { available: [], conflicts };
  }

  for (const room of rooms) {
    if (!room.isActive) {
      conflicts.set(room.id, 'ปิดใช้งานถาวร');
      continue;
    }

    const block = roomBlocks.find(
      (rb) => rb.roomId === room.id && rangesOverlap(rb.startDate, rb.endDate, checkIn, checkOut)
    );
    if (block) {
      conflicts.set(room.id, `ปิดชั่วคราว: ${block.reason}`);
      continue;
    }

    const conflictBooking = bookings.find(
      (b) =>
        b.id !== excludeBookingId &&
        b.status !== 'cancelled' &&
        b.rooms.some((r) => r.roomId === room.id) &&
        rangesOverlap(b.checkIn, b.checkOut, checkIn, checkOut)
    );

    if (conflictBooking) {
      conflicts.set(
        room.id,
        `จองโดย ${conflictBooking.guestName} (${conflictBooking.bookingNo})`
      );
      continue;
    }

    available.push(room);
  }

  return { available, conflicts };
}

/**
 * Get summary of a specific date: occupied rooms, available rooms, blocked rooms, and groups staying.
 */
export function getDaySummary(
  date: string,
  rooms: Room[],
  bookings: Booking[],
  roomBlocks: RoomBlock[]
) {
  const activeRooms = rooms.filter((r) => r.isActive);
  const occupiedRoomIds = new Set<number>();
  const blockedRoomIds = new Set<number>();

  const dayBookings = bookings.filter(
    (b) => b.status !== 'cancelled' && isDateInRange(date, b.checkIn, b.checkOut)
  );

  for (const b of dayBookings) {
    for (const r of b.rooms) {
      occupiedRoomIds.add(r.roomId);
    }
  }

  for (const rb of roomBlocks) {
    if (isDateInRange(date, rb.startDate, rb.endDate)) {
      blockedRoomIds.add(rb.roomId);
    }
  }

  const availableRooms = activeRooms.filter(
    (r) => !occupiedRoomIds.has(r.id) && !blockedRoomIds.has(r.id)
  );

  return {
    date,
    totalRooms: activeRooms.length,
    occupiedCount: occupiedRoomIds.size,
    blockedCount: blockedRoomIds.size,
    availableRooms,
    bookings: dayBookings,
    totalGuests: dayBookings.reduce((sum, b) => sum + b.numGuests, 0),
  };
}
