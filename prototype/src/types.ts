export type UserRole = 'admin' | 'staff';

export type BookingStatus = 'confirmed' | 'tentative' | 'cancelled';

export type RoomType = 'Standard' | 'Deluxe' | 'Dorm' | 'Villa';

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
  building: 'A' | 'B';
  floor: 1 | 2;
  roomType: RoomType;
  capacity: number;
  wing: 'north' | 'south'; // north = top of corridor, south = bottom of corridor
  order: number;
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
  guestsInRoom?: number;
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
  cancelReason?: string;
  rooms: BookingRoomItem[];
  createdBy: string;
  createdAt: string;
  updatedBy?: string;
  updatedAt?: string;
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
  action: 'create' | 'update' | 'cancel';
  entity: 'bookings' | 'rooms' | 'packages' | 'room_blocks';
  entityLabel: string;
  summary: string;
  oldValue?: string;
  newValue?: string;
  createdAt: string;
}

export type RoomDayStatus = 'available' | 'confirmed' | 'tentative' | 'blocked' | 'inactive';

export interface RoomStatusInfo {
  status: RoomDayStatus;
  booking?: Booking;
  block?: RoomBlock;
}
