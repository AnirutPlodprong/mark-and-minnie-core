import { AuditAction, BookingStatus, UserRole } from './domain';

export interface DbUserRow {
  id: number | string;
  username: string;
  password_hash?: string;
  full_name: string;
  department?: string | null;
  role: UserRole;
  is_active: boolean;
  created_at?: string | null;
}

export interface DbRoomRow {
  id: number | string;
  code: string;
  name: string;
  building: string;
  floor: number | string;
  room_type: string;
  capacity: number | string;
  map_x?: number | string | null;
  map_y?: number | string | null;
  map_w?: number | string | null;
  map_h?: number | string | null;
  is_active: boolean;
}

export interface DbPackageRow {
  id: number | string;
  name: string;
  description?: string | null;
  price_per_person?: number | string | null;
  is_active: boolean;
}

export interface DbBookingRoomRow {
  room_id: number | string;
  guests_in_room?: number | null;
  status?: string | null;
}

export interface DbBookingRow {
  id: number | string;
  booking_no: string;
  guest_name: string;
  contact_name?: string | null;
  contact_phone?: string | null;
  check_in: string;
  check_out: string;
  num_guests: number | string;
  package_id: number | string;
  status: BookingStatus;
  color?: string | null;
  note?: string | null;
  cancel_reason?: string | null;
  booking_rooms?: DbBookingRoomRow[] | null;
  created_by?: number | string | null;
  created_at?: string | null;
  updated_by?: number | string | null;
  updated_at?: string | null;
}

export interface DbRoomBlockRow {
  id: number | string;
  room_id: number | string;
  start_date: string;
  end_date: string;
  reason: string;
  created_by?: number | string | null;
}

export interface DbAuditLogRow {
  id: number | string;
  username?: string | null;
  action: AuditAction;
  entity: string;
  entity_id?: number | null;
  entity_label?: string | null;
  summary: string;
  old_value?: Record<string, unknown> | null;
  new_value?: Record<string, unknown> | null;
  created_at?: string | null;
}
