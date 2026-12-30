import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { mapBooking } from '@/lib/mappers';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const bookingId = Number(id);
  if (!Number.isInteger(bookingId)) {
    return NextResponse.json({ error: 'INVALID_ID' }, { status: 400 });
  }

  const db = getDb();
  const [bookingRes, usersRes] = await Promise.all([
    db
      .from('bookings')
      .select('*, booking_rooms(room_id, guests_in_room, status)')
      .eq('id', bookingId)
      .maybeSingle(),
    db.from('users').select('id, username'),
  ]);

  if (bookingRes.error) {
    return NextResponse.json({ error: 'DB_ERROR', message: bookingRes.error.message }, { status: 500 });
  }
  if (!bookingRes.data) {
    return NextResponse.json({ error: 'NOT_FOUND', message: 'ไม่พบรายการจอง' }, { status: 404 });
  }

  const userMap = new Map<number, string>();
  for (const u of usersRes.data || []) userMap.set(Number(u.id), u.username);

  return NextResponse.json({ booking: mapBooking(bookingRes.data, userMap) });
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const bookingId = Number(id);
  if (!Number.isInteger(bookingId)) {
    return NextResponse.json({ error: 'INVALID_ID' }, { status: 400 });
  }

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

  const { data, error } = await db.rpc('update_booking_tx', {
    p_booking_id: bookingId,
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
    console.error('update_booking_tx error:', error);
    return NextResponse.json({ error: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  if (!data?.ok) {
    const statusCode =
      data?.error === 'NOT_FOUND'
        ? 404
        : data?.error === 'ROOM_NOT_AVAILABLE' || data?.error === 'ROOM_BLOCKED'
          ? 409
          : 400;
    return NextResponse.json(
      {
        error: data?.error || 'UPDATE_FAILED',
        message:
          data?.message ||
          (data?.error === 'ROOM_BLOCKED'
            ? 'ห้องบางห้องถูกปิดใช้งานหรือปิดปรับปรุงในช่วงวันที่เลือก'
            : 'ห้องบางห้องถูกจองแล้วในช่วงวันที่ใหม่'),
        conflicts: data?.conflicts || [],
      },
      { status: statusCode }
    );
  }

  return NextResponse.json({ id: data.id, bookingNo: data.booking_no });
}
