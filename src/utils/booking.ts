import dayjs, { Dayjs } from 'dayjs';
import { Booking, PackageItem, Room, RoomBlock, RoomStatusInfo } from '@/types';
import { calcNights, formatThaiDateBE, formatThaiDayShort, isDateInRange, rangesOverlap } from './date';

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
  if (!room.isSellable) {
    return { status: 'office' };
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
    if (!room.isSellable) {
      conflicts.set(room.id, 'ห้องสำนักงาน (ไม่เปิดขาย)');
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
 * Only counts sellable active rooms toward capacity/occupancy denominators.
 */
export function getDaySummary(
  date: string,
  rooms: Room[],
  bookings: Booking[],
  roomBlocks: RoomBlock[]
) {
  const sellableRooms = rooms.filter((r) => r.isActive && r.isSellable);
  const sellableIds = new Set(sellableRooms.map((r) => r.id));
  const occupiedRoomIds = new Set<number>();
  const blockedRoomIds = new Set<number>();

  const dayBookings = bookings.filter(
    (b) => b.status !== 'cancelled' && isDateInRange(date, b.checkIn, b.checkOut)
  );

  for (const b of dayBookings) {
    for (const r of b.rooms) {
      if (sellableIds.has(r.roomId)) occupiedRoomIds.add(r.roomId);
    }
  }

  for (const rb of roomBlocks) {
    if (sellableIds.has(rb.roomId) && isDateInRange(date, rb.startDate, rb.endDate)) {
      blockedRoomIds.add(rb.roomId);
    }
  }

  const availableRooms = sellableRooms.filter(
    (r) => !occupiedRoomIds.has(r.id) && !blockedRoomIds.has(r.id)
  );

  return {
    date,
    totalRooms: sellableRooms.length,
    occupiedCount: occupiedRoomIds.size,
    blockedCount: blockedRoomIds.size,
    availableRooms,
    bookings: dayBookings,
    totalGuests: dayBookings.reduce((sum, b) => sum + b.numGuests, 0),
  };
}

/**
 * Compute monthly occupancy KPIs (matching Mark & Minnie Booking artifact metrics).
 */
export function getMonthlyOccupancyStats(
  month: Dayjs,
  rooms: Room[],
  bookings: Booking[],
  roomBlocks: RoomBlock[]
) {
  const daysInMonth = month.daysInMonth();
  const sellableCount = rooms.filter((r) => r.isActive && r.isSellable).length;
  const totalRoomNights = sellableCount * daysInMonth;

  let soldRoomNights = 0;
  let fullNights = 0;

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = month.date(d).format('YYYY-MM-DD');
    const s = getDaySummary(dateStr, rooms, bookings, roomBlocks);
    soldRoomNights += s.occupiedCount;
    if (sellableCount > 0 && s.availableRooms.length === 0 && s.occupiedCount > 0) {
      fullNights += 1;
    }
  }

  const occupancyPct =
    totalRoomNights > 0 ? Math.round((soldRoomNights / totalRoomNights) * 100) : 0;

  return {
    daysInMonth,
    sellableCount,
    soldRoomNights,
    totalRoomNights,
    fullNights,
    occupancyPct,
  };
}

/**
 * Compute effective total, paid amount, and balance for a booking.
 * Falls back to Package × Guests × Nights when legacy booking has totalAmount === 0.
 */
export function getBookingFinancials(booking: Booking, packages: PackageItem[]) {
  const nights = calcNights(booking.checkIn, booking.checkOut);
  const pkg = packages.find((p) => p.id === booking.packageId);
  const fallbackBase = (pkg?.pricePerPerson ?? 0) * booking.numGuests * nights;
  const extrasSum = (booking.extras || []).reduce(
    (sum, item) => sum + Number(item.qty || 0) * Number(item.unitPrice || 0),
    0
  );

  let total = Number(booking.totalAmount || 0);
  if (total === 0) {
    if (booking.pricePerPerson > 0) {
      const base =
        booking.pricingMode === 'per_person_flat'
          ? booking.pricePerPerson * booking.numGuests
          : booking.pricePerPerson * booking.numGuests * nights;
      total = base + extrasSum;
    } else {
      total = fallbackBase + extrasSum;
    }
  }

  const deposit = Number(booking.depositAmount || 0);
  const paidAdditional = Number(booking.paidAmount || 0);
  const paidTotal = deposit + paidAdditional;
  const balance = Math.max(0, total - paidTotal);
  const isFullyPaid = total > 0 && paidTotal >= total;

  const internalCost =
    Number(booking.internalCost || 0) ||
    Number(booking.diveGuests || 0) * Number(booking.diveRate || 400) +
      Number(booking.foodGuests || 0) *
        Number(booking.foodRate || 450) *
        Number(booking.foodNights || 0);

  return {
    nights,
    extrasSum,
    total,
    deposit,
    paidAdditional,
    paidTotal,
    balance,
    isFullyPaid,
    internalCost,
  };
}

/**
 * Build a ready-to-paste LINE availability summary message.
 */
export function buildLineAvailabilityMessage(
  checkIn: string,
  checkOut: string,
  availableRooms: Room[],
  selectedRoomIds?: number[]
): string {
  const nights = calcNights(checkIn, checkOut);
  const list =
    selectedRoomIds && selectedRoomIds.length > 0
      ? availableRooms.filter((r) => selectedRoomIds.includes(r.id))
      : availableRooms;

  const header = `📅 เช็กห้องว่าง Mark & Minnie\nเช็กอิน: ${formatThaiDateBE(checkIn)}\nเช็กเอาต์: ${formatThaiDateBE(checkOut)} (${nights} คืน)`;

  if (list.length === 0) {
    return `${header}\n\nขออภัยค่ะ ช่วงวันดังกล่าวไม่มีห้องว่างครบทุกคืน`;
  }

  const byBuilding = new Map<string, string[]>();
  for (const r of list) {
    const key = r.building || 'อื่นๆ';
    if (!byBuilding.has(key)) byBuilding.set(key, []);
    byBuilding.get(key)!.push(r.name || r.code);
  }

  const lines = Array.from(byBuilding.entries()).map(
    ([b, names]) => `• ฝั่ง${b}: ${names.join(', ')}`
  );

  return `${header}\n\n✅ ห้องว่างทั้งหมด ${list.length} ห้อง:\n${lines.join('\n')}\n\nหากสนใจจองห้องไหน แจ้งจำนวนผู้เข้าพักและวันที่สะดวกได้เลยนะคะ 🙏`;
}

export function isDateInBookingInclusiveOut(dateStr: string, b: Booking): boolean {
  return b.checkIn <= dateStr && dateStr <= b.checkOut;
}

export function getMonthRange(month: Dayjs): { start: string; endExclusive: string } {
  return {
    start: month.startOf('month').format('YYYY-MM-DD'),
    endExclusive: month.add(1, 'month').startOf('month').format('YYYY-MM-DD'),
  };
}

export function formatThaiDayCompact(dateStr: string): string {
  return formatThaiDayShort(dateStr);
}
