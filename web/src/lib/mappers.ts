import dayjs from 'dayjs';
import { AuditLog, Booking, PackageItem, Room, RoomBlock, User } from '@/types';

export function formatBangkokTimestamp(ts?: string | null): string {
  if (!ts) return '';
  return dayjs(ts).format('YYYY-MM-DD HH:mm');
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapUser(row: any): User {
  return {
    id: Number(row.id),
    username: row.username,
    fullName: row.full_name,
    department: row.department || '',
    role: row.role,
    isActive: Boolean(row.is_active),
    createdAt: formatBangkokTimestamp(row.created_at),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapRoom(row: any): Room {
  return {
    id: Number(row.id),
    code: row.code,
    name: row.name,
    building: row.building,
    floor: Number(row.floor),
    roomType: row.room_type,
    capacity: Number(row.capacity),
    mapX: Number(row.map_x ?? 24),
    mapY: Number(row.map_y ?? 24),
    mapW: Number(row.map_w ?? 148),
    mapH: Number(row.map_h ?? 104),
    isActive: Boolean(row.is_active),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapPackage(row: any): PackageItem {
  return {
    id: Number(row.id),
    name: row.name,
    description: row.description || '',
    pricePerPerson: Number(row.price_per_person ?? 0),
    isActive: Boolean(row.is_active),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapBooking(row: any, userMap: Map<number, string>): Booking {
  const bookingRooms = Array.isArray(row.booking_rooms) ? row.booking_rooms : [];
  return {
    id: Number(row.id),
    bookingNo: row.booking_no,
    guestName: row.guest_name,
    contactName: row.contact_name || '',
    contactPhone: row.contact_phone || '',
    checkIn: String(row.check_in).slice(0, 10),
    checkOut: String(row.check_out).slice(0, 10),
    numGuests: Number(row.num_guests),
    packageId: Number(row.package_id),
    status: row.status,
    color: row.color || '#2563EB',
    note: row.note || '',
    cancelReason: row.cancel_reason || null,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rooms: bookingRooms.map((br: any) => ({
      roomId: Number(br.room_id),
      guestsInRoom: br.guests_in_room ?? null,
    })),
    createdBy: userMap.get(Number(row.created_by)) || 'admin',
    createdAt: formatBangkokTimestamp(row.created_at),
    updatedBy: row.updated_by ? userMap.get(Number(row.updated_by)) || 'admin' : null,
    updatedAt: row.updated_at ? formatBangkokTimestamp(row.updated_at) : null,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapRoomBlock(row: any, userMap: Map<number, string>): RoomBlock {
  return {
    id: Number(row.id),
    roomId: Number(row.room_id),
    startDate: String(row.start_date).slice(0, 10),
    endDate: String(row.end_date).slice(0, 10),
    reason: row.reason,
    createdBy: userMap.get(Number(row.created_by)) || 'admin',
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapAuditLog(row: any): AuditLog {
  return {
    id: Number(row.id),
    user: row.username || 'system',
    action: row.action,
    entity: row.entity,
    entityId: row.entity_id ?? null,
    entityLabel: row.entity_label || '',
    summary: row.summary,
    oldValue: row.old_value ?? null,
    newValue: row.new_value ?? null,
    createdAt: formatBangkokTimestamp(row.created_at),
  };
}
