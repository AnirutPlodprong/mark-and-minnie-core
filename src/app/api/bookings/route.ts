import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { mapBooking } from '@/lib/mappers';

function extractV2BookingColumns(body: Record<string, unknown>) {
  const pricingMode =
    body.pricingMode === 'per_person_flat' ? 'per_person_flat' : 'per_person_per_night';
  const pricePerPerson = Math.max(0, Number(body.pricePerPerson ?? 0));
  const rawExtras = Array.isArray(body.extras) ? body.extras : [];
  const extras = rawExtras
    .map((e: Record<string, unknown>) => ({
      description: String(e?.description || '').trim(),
      qty: Number(e?.qty ?? 1),
      unitPrice: Number(e?.unitPrice ?? 0),
    }))
    .filter((e) => e.description.length > 0);
  const totalAmount = Number(body.totalAmount ?? 0);
  const depositAmount = Math.max(0, Number(body.depositAmount ?? 0));
  const paidAmount = Math.max(0, Number(body.paidAmount ?? 0));
  const paidDate = body.paidDate ? String(body.paidDate).slice(0, 10) : null;
  const paymentMethod =
    body.paymentMethod === 'cash' || body.paymentMethod === 'card'
      ? body.paymentMethod
      : 'transfer';
  const customerAddress = String(body.customerAddress || '').trim();
  const customerTaxId = String(body.customerTaxId || '').trim();
  const customerBranch = String(body.customerBranch || '').trim();
  const diveGuests = Math.max(0, Math.round(Number(body.diveGuests ?? 0)));
  const diveRate = Math.max(0, Number(body.diveRate ?? 400));
  const foodGuests = Math.max(0, Math.round(Number(body.foodGuests ?? 0)));
  const foodRate = Math.max(0, Number(body.foodRate ?? 450));
  const foodNights = Math.max(0, Math.round(Number(body.foodNights ?? 0)));
  const internalCost = Math.max(
    0,
    Number(
      body.internalCost ??
        diveGuests * diveRate + foodGuests * foodRate * foodNights
    )
  );

  return {
    pricing_mode: pricingMode,
    price_per_person: pricePerPerson,
    extras,
    total_amount: totalAmount,
    deposit_amount: depositAmount,
    paid_amount: paidAmount,
    paid_date: paidDate,
    payment_method: paymentMethod,
    customer_address: customerAddress,
    customer_tax_id: customerTaxId,
    customer_branch: customerBranch,
    dive_guests: diveGuests,
    dive_rate: diveRate,
    food_guests: foodGuests,
    food_rate: foodRate,
    food_nights: foodNights,
    internal_cost: internalCost,
  };
}

export async function GET(req: NextRequest) {
  const { session, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim().toLowerCase();
  const status = searchParams.get('status') || '';
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';

  const db = getDb();
  let query = db
    .from('bookings')
    .select('*, booking_rooms(room_id, guests_in_room, status)')
    .order('created_at', { ascending: false });

  if (status && status !== 'ALL') {
    query = query.eq('status', status);
  }
  if (from) {
    query = query.gt('check_out', from);
  }
  if (to) {
    query = query.lt('check_in', to);
  }

  const [bookingsRes, usersRes] = await Promise.all([
    query,
    db.from('users').select('id, username'),
  ]);

  if (bookingsRes.error) {
    return NextResponse.json(
      { error: 'DB_ERROR', message: bookingsRes.error.message },
      { status: 500 }
    );
  }

  const userMap = new Map<number, string>();
  for (const u of usersRes.data || []) {
    userMap.set(Number(u.id), u.username);
  }

  const isAdmin = session.role === 'admin';
  let items = (bookingsRes.data || []).map((b) => mapBooking(b, userMap, isAdmin));
  if (q) {
    items = items.filter((b) =>
      `${b.bookingNo} ${b.guestName} ${b.contactName} ${b.contactPhone} ${b.note || ''} ${b.customerAddress} ${b.customerTaxId}`
        .toLowerCase()
        .includes(q)
    );
  }

  return NextResponse.json({ bookings: items });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const body = await req.json();
  const guestName = String(body.guestName || '').trim();
  const contactName = String(body.contactName || '').trim();
  const contactPhone = String(body.contactPhone || '').trim();
  const checkIn = String(body.checkIn || '');
  const checkOut = String(body.checkOut || '');
  const numGuests = Number(body.numGuests || 0);
  const packageId = Number(body.packageId || 0);
  const status = body.status === 'tentative' ? 'tentative' : 'confirmed';
  const color = String(body.color || '#2563EB');
  const note = String(body.note || '').trim();
  const rooms = Array.isArray(body.rooms) ? body.rooms : [];

  if (
    !guestName ||
    !checkIn ||
    !checkOut ||
    checkOut <= checkIn ||
    numGuests <= 0 ||
    !packageId ||
    rooms.length === 0
  ) {
    return NextResponse.json(
      {
        error: 'VALIDATION_ERROR',
        message: 'กรุณากรอกข้อมูลการจองให้ครบถ้วน และวันออกต้องอยู่หลังวันเข้าพัก',
      },
      { status: 400 }
    );
  }

  const db = getDb();
  const rpcRooms = rooms.map((r: { roomId: number; guestsInRoom?: number | null }) => ({
    room_id: Number(r.roomId),
    guests_in_room: r.guestsInRoom ?? null,
  }));

  const { data, error } = await db.rpc('create_booking_tx', {
    p_guest_name: guestName,
    p_contact_name: contactName,
    p_contact_phone: contactPhone,
    p_check_in: checkIn,
    p_check_out: checkOut,
    p_num_guests: numGuests,
    p_package_id: packageId,
    p_status: status,
    p_color: color,
    p_note: note,
    p_rooms: rpcRooms,
    p_user_id: session.userId,
    p_username: session.username,
  });

  if (error) {
    console.error('create_booking_tx error:', error);
    return NextResponse.json({ error: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  if (!data?.ok) {
    const statusCode =
      data?.error === 'ROOM_NOT_AVAILABLE' || data?.error === 'ROOM_BLOCKED' ? 409 : 400;
    return NextResponse.json(
      {
        error: data?.error || 'BOOKING_FAILED',
        message:
          data?.message ||
          (data?.error === 'ROOM_BLOCKED'
            ? 'ห้องบางห้องถูกปิดใช้งานหรือปิดปรับปรุงในช่วงวันที่เลือก'
            : 'ห้องบางห้องถูกจองแล้วในช่วงวันที่เลือก'),
        conflicts: data?.conflicts || [],
      },
      { status: statusCode }
    );
  }

  // Persist v2 financial / tax / cost columns (if migration v2 is applied)
  const v2Cols = extractV2BookingColumns(body);
  const { error: v2Err } = await db.from('bookings').update(v2Cols).eq('id', data.id);
  if (v2Err) {
    console.warn('v2 booking columns update skipped/failed:', v2Err.message);
  }

  return NextResponse.json({ id: data.id, bookingNo: data.booking_no }, { status: 201 });
}
