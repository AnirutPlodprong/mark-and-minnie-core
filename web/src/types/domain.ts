export type UserRole = 'admin' | 'staff';

export type BookingStatus = 'confirmed' | 'tentative' | 'cancelled';

export type AuditAction = 'create' | 'update' | 'cancel' | 'delete';

export interface SessionPayload {
  userId: number;
  username: string;
  fullName: string;
  role: UserRole;
  department: string;
}

export interface User {
  id: number;
  username: string;
  fullName: string;
  role: UserRole;
  department: string;
  isActive: boolean;
  createdAt: string;
}

export interface Room {
  id: number;
  code: string;
  name: string;
  building: string;
  floor: number;
  roomType: string;
  capacity: number;
  mapX: number;
  mapY: number;
  mapW: number;
  mapH: number;
  isActive: boolean;
}

export interface PackageItem {
  id: number;
  name: string;
  description: string;
  pricePerPerson: number;
  isActive: boolean;
}

export interface BookingRoomItem {
  roomId: number;
  guestsInRoom?: number | null;
}

export interface Booking {
  id: number;
  bookingNo: string;
  guestName: string;
  contactName: string;
  contactPhone: string;
  checkIn: string; // YYYY-MM-DD (inclusive)
  checkOut: string; // YYYY-MM-DD (exclusive, BR-01)
  numGuests: number;
  packageId: number;
  status: BookingStatus;
  color: string;
  note?: string;
  cancelReason?: string | null;
  rooms: BookingRoomItem[];
  createdBy: string;
  createdAt: string;
  updatedBy?: string | null;
  updatedAt?: string | null;
}

export interface RoomBlock {
  id: number;
  roomId: number;
  startDate: string; // YYYY-MM-DD (inclusive)
  endDate: string; // YYYY-MM-DD (exclusive)
  reason: string;
  createdBy: string;
}

export interface AuditLog {
  id: number;
  user: string;
  action: AuditAction;
  entity: string;
  entityId?: number | null;
  entityLabel: string;
  summary: string;
  oldValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
  createdAt: string;
}

export type RoomDayStatus = 'available' | 'confirmed' | 'tentative' | 'blocked' | 'inactive';

export interface RoomStatusInfo {
  status: RoomDayStatus;
  booking?: Booking;
  block?: RoomBlock;
}
