import { NextResponse } from 'next/server';
import { attachSessionCookie, requireAuth, signSessionToken } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import {
  mapAuditLog,
  mapBooking,
  mapPackage,
  mapRoom,
  mapRoomBlock,
  mapUser,
} from '@/lib/mappers';

export async function GET() {
  const { session, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const db = getDb();
  const isAdmin = session.role === 'admin';

  const [roomsRes, pkgsRes, bookingsRes, blocksRes, usersRes, auditRes] = await Promise.all([
    db.from('rooms').select('*').order('building').order('floor').order('code'),
    db.from('packages').select('*').order('id'),
    db
      .from('bookings')
      .select('*, booking_rooms(room_id, guests_in_room, status)')
      .order('created_at', { ascending: false }),
    db.from('room_blocks').select('*').order('start_date', { ascending: false }),
    db.from('users').select('id, username, full_name, department, role, is_active, created_at').order('id'),
    isAdmin
      ? db.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(200)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const firstError =
    roomsRes.error ||
    pkgsRes.error ||
    bookingsRes.error ||
    blocksRes.error ||
    usersRes.error ||
    auditRes.error;

  if (firstError) {
    console.error('Bootstrap DB error:', firstError);
    return NextResponse.json({ error: 'DB_ERROR', message: firstError.message }, { status: 500 });
  }

  const userRows = usersRes.data || [];
  const userMap = new Map<number, string>();
  for (const u of userRows) {
    userMap.set(Number(u.id), u.username);
  }

  const payload = {
    user: session,
    rooms: (roomsRes.data || []).map(mapRoom),
    packages: (pkgsRes.data || []).map(mapPackage),
    bookings: (bookingsRes.data || []).map((b) => mapBooking(b, userMap)),
    roomBlocks: (blocksRes.data || []).map((rb) => mapRoomBlock(rb, userMap)),
    users: isAdmin ? userRows.map(mapUser) : [],
    auditLogs: isAdmin ? (auditRes.data || []).map(mapAuditLog) : [],
  };

  const token = await signSessionToken(session);
  const res = NextResponse.json(payload);
  return attachSessionCookie(res, token);
}
