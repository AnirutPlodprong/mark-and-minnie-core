import {
  AuditLog,
  Booking,
  BookingRoomItem,
  PackageItem,
  Room,
  RoomBlock,
  SessionPayload,
  User,
  UserRole,
} from './domain';

export interface BootstrapResponse {
  user: SessionPayload;
  rooms: Room[];
  packages: PackageItem[];
  bookings: Booking[];
  roomBlocks: RoomBlock[];
  users: User[];
  auditLogs: AuditLog[];
}

export interface BookingMutationPayload {
  guestName: string;
  contactName: string;
  contactPhone: string;
  checkIn: string;
  checkOut: string;
  numGuests: number;
  packageId: number;
  status: 'confirmed' | 'tentative';
  color: string;
  note?: string;
  rooms: BookingRoomItem[];
}

export interface BookingMutationResponse {
  id: number;
  bookingNo: string;
}

export interface RoomLayoutItem {
  id: number;
  mapX: number;
  mapY: number;
  mapW: number;
  mapH: number;
}

export interface CreateRoomPayload {
  code: string;
  name: string;
  building: string;
  floor: number;
  roomType: string;
  capacity: number;
}

export interface CreatePackagePayload {
  name: string;
  description: string;
  pricePerPerson: number;
}

export interface CreateRoomBlockPayload {
  roomId: number;
  startDate: string;
  endDate: string;
  reason: string;
}

export interface CreateUserPayload {
  username: string;
  password: string;
  fullName: string;
  department: string;
  role: UserRole;
}

export interface UpdateUserPayload {
  fullName?: string;
  department?: string;
  role?: UserRole;
  isActive?: boolean;
  password?: string;
}
