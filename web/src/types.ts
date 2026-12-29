export type UserRole = 'admin' | 'staff';

export type BookingStatus = 'confirmed' | 'tentative' | 'cancelled';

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
  action: 'create' | 'update' | 'cancel' | 'delete';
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

export const GROUP_COLORS = [
  { label: 'น้ำเงิน', value: '#2563EB' },
  { label: 'เขียวอมฟ้า', value: '#0D9488' },
  { label: 'ม่วง', value: '#7C3AED' },
  { label: 'ส้ม', value: '#D97706' },
  { label: 'ชมพูเข้ม', value: '#DB2777' },
  { label: 'คราม', value: '#4F46E5' },
  { label: 'แดงอมส้ม', value: '#DC2626' },
  { label: 'เขียวมรกต', value: '#059669' },
] as const;
