export type UserRole = 'admin' | 'staff';

export type BookingStatus = 'confirmed' | 'tentative' | 'cancelled';

export type PricingMode = 'per_person_per_night' | 'per_person_flat';

export type PaymentMethod = 'transfer' | 'cash' | 'card';

export type ExpenseCategory = 'water' | 'electric' | 'laundry' | 'general';

export type DocumentType = 'QT' | 'BK' | 'DP' | 'RC';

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
  isSellable: boolean;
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

export interface BookingExtraItem {
  description: string;
  qty: number;
  unitPrice: number;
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
  // v2 financial, tax & internal cost fields (Admin-only financials may be 0/empty for staff)
  pricingMode: PricingMode;
  pricePerPerson: number;
  extras: BookingExtraItem[];
  totalAmount: number;
  depositAmount: number;
  paidAmount: number;
  paidDate?: string | null;
  paymentMethod: PaymentMethod;
  customerAddress: string;
  customerTaxId: string;
  customerBranch: string;
  diveGuests: number;
  diveRate: number;
  foodGuests: number;
  foodRate: number;
  foodNights: number;
  internalCost: number;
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

export interface PropertyExpense {
  id: number;
  expenseDate: string; // YYYY-MM-DD
  category: ExpenseCategory;
  amount: number;
  note: string;
  createdBy: string;
  createdAt: string;
}

export interface BusinessSettings {
  nameTh: string;
  nameEn: string;
  address: string;
  phone: string;
  lineId: string;
  taxId: string;
  licenseNo: string;
  bankName: string;
  bankAccountNo: string;
  bankAccountName: string;
  signerName: string;
  quoteTerms: string;
  diveWeatherPolicy: string;
}

export interface DocumentLineItem {
  description: string;
  qty: number;
  unitPrice: number;
}

export interface DocumentPayload {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerTaxId: string;
  customerBranch: string;
  checkIn: string;
  checkOut: string;
  roomLabels: string;
  numGuests: number;
  items: DocumentLineItem[];
  depositRequired: number;
  depositPaid: number;
  balancePaid: number;
  paymentMethod: PaymentMethod;
  paymentDate: string;
  note: string;
  includeDivePolicy: boolean;
}

export interface DocumentRecord {
  id: number;
  bookingId?: number | null;
  docType: DocumentType;
  docNo: string;
  issuedDate: string;
  payload: DocumentPayload;
  createdBy: string;
  createdAt: string;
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

export type RoomDayStatus = 'available' | 'confirmed' | 'tentative' | 'blocked' | 'inactive' | 'office';

export interface RoomStatusInfo {
  status: RoomDayStatus;
  booking?: Booking;
  block?: RoomBlock;
}
