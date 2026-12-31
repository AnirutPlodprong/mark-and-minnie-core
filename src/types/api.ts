import {
  AuditLog,
  Booking,
  BookingExtraItem,
  BookingRoomItem,
  BusinessSettings,
  DocumentPayload,
  DocumentRecord,
  DocumentType,
  ExpenseCategory,
  PackageItem,
  PaymentMethod,
  PricingMode,
  PropertyExpense,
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
  expenses: PropertyExpense[];
  businessSettings: BusinessSettings | null;
  documents: DocumentRecord[];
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
  // v2 fields
  pricingMode?: PricingMode;
  pricePerPerson?: number;
  extras?: BookingExtraItem[];
  totalAmount?: number;
  depositAmount?: number;
  paidAmount?: number;
  paidDate?: string | null;
  paymentMethod?: PaymentMethod;
  customerAddress?: string;
  customerTaxId?: string;
  customerBranch?: string;
  diveGuests?: number;
  diveRate?: number;
  foodGuests?: number;
  foodRate?: number;
  foodNights?: number;
  internalCost?: number;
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
  isSellable?: boolean;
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

export interface CreateExpenseItemPayload {
  expenseDate: string;
  category: ExpenseCategory;
  amount: number;
  note?: string;
}

export interface UpdateExpensePayload {
  expenseDate?: string;
  category?: ExpenseCategory;
  amount?: number;
  note?: string;
}

export interface CreateDocumentPayload {
  bookingId?: number | null;
  docType: DocumentType;
  docNo?: string;
  issuedDate: string;
  payload: DocumentPayload;
}
