import { Booking, Room, RoomBlock, RoomStatusInfo } from '@/types';
import { isDateInRange, rangesOverlap } from './date';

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
