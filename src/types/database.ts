import {
  AuditAction,
  BookingExtraItem,
  BookingStatus,
  DocumentPayload,
  DocumentType,
  ExpenseCategory,
  PaymentMethod,
  PricingMode,
  UserRole,
} from './domain';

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
  is_sellable?: boolean | null;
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
  pricing_mode?: PricingMode | null;
  price_per_person?: number | string | null;
  extras?: BookingExtraItem[] | null;
  total_amount?: number | string | null;
  deposit_amount?: number | string | null;
  paid_amount?: number | string | null;
  paid_date?: string | null;
  payment_method?: PaymentMethod | null;
  customer_address?: string | null;
  customer_tax_id?: string | null;
  customer_branch?: string | null;
  dive_guests?: number | string | null;
  dive_rate?: number | string | null;
  food_guests?: number | string | null;
  food_rate?: number | string | null;
  food_nights?: number | string | null;
  internal_cost?: number | string | null;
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

export interface DbPropertyExpenseRow {
  id: number | string;
  expense_date: string;
  category: ExpenseCategory;
  amount: number | string;
  note?: string | null;
  created_by?: number | string | null;
  created_at?: string | null;
}

export interface DbBusinessSettingsRow {
  id: number;
  name_th?: string | null;
  name_en?: string | null;
  address?: string | null;
  phone?: string | null;
  line_id?: string | null;
  tax_id?: string | null;
  license_no?: string | null;
  bank_name?: string | null;
  bank_account_no?: string | null;
  bank_account_name?: string | null;
  signer_name?: string | null;
  quote_terms?: string | null;
  dive_weather_policy?: string | null;
}

export interface DbDocumentRow {
  id: number | string;
  booking_id?: number | string | null;
  doc_type: DocumentType;
  doc_no: string;
  issued_date: string;
  payload?: DocumentPayload | null;
  created_by?: number | string | null;
  created_at?: string | null;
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
