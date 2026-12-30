import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { mapBooking } from '@/lib/mappers';

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAuth();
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
    return NextResponse.json({ error: 'DB_ERROR', message: bookingsRes.error.message }, { status: 500 });
  }

  const userMap = new Map<number, string>();
  for (const u of usersRes.data || []) {
    userMap.set(Number(u.id), u.username);
  }

  let items = (bookingsRes.data || []).map((b) => mapBooking(b, userMap));
  if (q) {
    items = items.filter((b) =>
      `${b.bookingNo} ${b.guestName} ${b.contactName} ${b.contactPhone}`.toLowerCase().includes(q)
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

  if (!guestName || !checkIn || !checkOut || checkOut <= checkIn || numGuests <= 0 || !packageId || rooms.length === 0) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'กรุณากรอกข้อมูลการจองให้ครบถ้วน และวันออกต้องอยู่หลังวันเข้าพัก' },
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
    const statusCode = data?.error === 'ROOM_NOT_AVAILABLE' || data?.error === 'ROOM_BLOCKED' ? 409 : 400;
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

  return NextResponse.json({ id: data.id, bookingNo: data.booking_no }, { status: 201 });
}
