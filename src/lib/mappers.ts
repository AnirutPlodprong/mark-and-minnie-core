import dayjs from 'dayjs';
import type {
  AuditLog,
  Booking,
  BookingExtraItem,
  BusinessSettings,
  DbAuditLogRow,
  DbBookingRoomRow,
  DbBookingRow,
  DbBusinessSettingsRow,
  DbDocumentRow,
  DbPackageRow,
  DbPropertyExpenseRow,
  DbRoomBlockRow,
  DbRoomRow,
  DbUserRow,
  DocumentPayload,
  DocumentRecord,
  PackageItem,
  PropertyExpense,
  Room,
  RoomBlock,
  User,
} from '@/types';

export const DEFAULT_BUSINESS_SETTINGS: BusinessSettings = {
  nameTh: 'มาร์ค แอนด์ มินนี่ ทัวร์ แอนด์ ออแกไนเซอร์',
  nameEn: 'MARK & MINNIE TOUR & ORGANIZER',
  address: '8/8 หมู่ที่ 1 ต.พงศ์ประศาสน์ อ.บางสะพาน จ.ประจวบคีรีขันธ์ 77140',
  phone: '',
  lineId: '',
  taxId: '',
  licenseNo: '11/13890',
  bankName: '',
  bankAccountNo: '',
  bankAccountName: '',
  signerName: 'อรฤทัย ปลอดโปร่ง',
  quoteTerms:
    'ใบเสนอราคานี้มีอายุ 7 วันนับจากวันที่ออก\nกรุณาโอนมัดจำ 50% เพื่อยืนยันการจอง\nการจองที่ชำระมัดจำแล้วไม่สามารถคืนเงินได้ทุกกรณี',
  diveWeatherPolicy:
    'กรณีมาแล้วดำน้ำไม่ได้เนื่องจากลมฟ้าอากาศ ทางเราลดราคา 10% จากแพ็กเกจที่ท่านจอง หรือเปลี่ยนเป็นอาหารกลางวันแทน 1 มื้อ ทั้งนี้ทางทัวร์ไม่สามารถคืนเงินได้ทุกกรณี',
};

export function formatBangkokTimestamp(ts?: string | null): string {
  if (!ts) return '';
  return dayjs(ts).format('YYYY-MM-DD HH:mm');
}

export function mapUser(row: DbUserRow): User {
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

export function mapRoom(row: DbRoomRow): Room {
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
    isSellable: row.is_sellable === undefined || row.is_sellable === null ? true : Boolean(row.is_sellable),
  };
}

export function mapPackage(row: DbPackageRow): PackageItem {
  return {
    id: Number(row.id),
    name: row.name,
    description: row.description || '',
    pricePerPerson: Number(row.price_per_person ?? 0),
    isActive: Boolean(row.is_active),
  };
}

export function mapBooking(
  row: DbBookingRow,
  userMap: Map<number, string>,
  includeFinancials = true
): Booking {
  const bookingRooms = Array.isArray(row.booking_rooms) ? row.booking_rooms : [];
  const rawExtras = Array.isArray(row.extras) ? row.extras : [];
  const extras: BookingExtraItem[] = includeFinancials
    ? rawExtras.map((e) => ({
        description: String(e.description || ''),
        qty: Number(e.qty ?? 1),
        unitPrice: Number(e.unitPrice ?? 0),
      }))
    : [];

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
    rooms: bookingRooms.map((br: DbBookingRoomRow) => ({
      roomId: Number(br.room_id),
      guestsInRoom: br.guests_in_room ?? null,
    })),
    pricingMode: row.pricing_mode === 'per_person_flat' ? 'per_person_flat' : 'per_person_per_night',
    pricePerPerson: includeFinancials ? Number(row.price_per_person ?? 0) : 0,
    extras,
    totalAmount: includeFinancials ? Number(row.total_amount ?? 0) : 0,
    depositAmount: includeFinancials ? Number(row.deposit_amount ?? 0) : 0,
    paidAmount: includeFinancials ? Number(row.paid_amount ?? 0) : 0,
    paidDate: includeFinancials && row.paid_date ? String(row.paid_date).slice(0, 10) : null,
    paymentMethod: row.payment_method || 'transfer',
    customerAddress: includeFinancials ? row.customer_address || '' : '',
    customerTaxId: includeFinancials ? row.customer_tax_id || '' : '',
    customerBranch: includeFinancials ? row.customer_branch || '' : '',
    diveGuests: includeFinancials ? Number(row.dive_guests ?? 0) : 0,
    diveRate: includeFinancials ? Number(row.dive_rate ?? 400) : 400,
    foodGuests: includeFinancials ? Number(row.food_guests ?? 0) : 0,
    foodRate: includeFinancials ? Number(row.food_rate ?? 450) : 450,
    foodNights: includeFinancials ? Number(row.food_nights ?? 0) : 0,
    internalCost: includeFinancials ? Number(row.internal_cost ?? 0) : 0,
    createdBy: userMap.get(Number(row.created_by)) || 'admin',
    createdAt: formatBangkokTimestamp(row.created_at),
    updatedBy: row.updated_by ? userMap.get(Number(row.updated_by)) || 'admin' : null,
    updatedAt: row.updated_at ? formatBangkokTimestamp(row.updated_at) : null,
  };
}

export function mapRoomBlock(row: DbRoomBlockRow, userMap: Map<number, string>): RoomBlock {
  return {
    id: Number(row.id),
    roomId: Number(row.room_id),
    startDate: String(row.start_date).slice(0, 10),
    endDate: String(row.end_date).slice(0, 10),
    reason: row.reason,
    createdBy: userMap.get(Number(row.created_by)) || 'admin',
  };
}

export function mapPropertyExpense(
  row: DbPropertyExpenseRow,
  userMap: Map<number, string>
): PropertyExpense {
  return {
    id: Number(row.id),
    expenseDate: String(row.expense_date).slice(0, 10),
    category: row.category,
    amount: Number(row.amount ?? 0),
    note: row.note || '',
    createdBy: userMap.get(Number(row.created_by)) || 'admin',
    createdAt: formatBangkokTimestamp(row.created_at),
  };
}

export function mapBusinessSettings(row?: DbBusinessSettingsRow | null): BusinessSettings {
  if (!row) return { ...DEFAULT_BUSINESS_SETTINGS };
  return {
    nameTh: row.name_th ?? DEFAULT_BUSINESS_SETTINGS.nameTh,
    nameEn: row.name_en ?? DEFAULT_BUSINESS_SETTINGS.nameEn,
    address: row.address ?? DEFAULT_BUSINESS_SETTINGS.address,
    phone: row.phone ?? '',
    lineId: row.line_id ?? '',
    taxId: row.tax_id ?? '',
    licenseNo: row.license_no ?? DEFAULT_BUSINESS_SETTINGS.licenseNo,
    bankName: row.bank_name ?? '',
    bankAccountNo: row.bank_account_no ?? '',
    bankAccountName: row.bank_account_name ?? '',
    signerName: row.signer_name ?? DEFAULT_BUSINESS_SETTINGS.signerName,
    quoteTerms: row.quote_terms ?? DEFAULT_BUSINESS_SETTINGS.quoteTerms,
    diveWeatherPolicy: row.dive_weather_policy ?? DEFAULT_BUSINESS_SETTINGS.diveWeatherPolicy,
  };
}

export function mapDocument(row: DbDocumentRow, userMap: Map<number, string>): DocumentRecord {
  const payload = (row.payload || {}) as DocumentPayload;
  return {
    id: Number(row.id),
    bookingId: row.booking_id != null ? Number(row.booking_id) : null,
    docType: row.doc_type,
    docNo: row.doc_no,
    issuedDate: String(row.issued_date).slice(0, 10),
    payload,
    createdBy: userMap.get(Number(row.created_by)) || 'admin',
    createdAt: formatBangkokTimestamp(row.created_at),
  };
}

export function mapAuditLog(row: DbAuditLogRow): AuditLog {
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
