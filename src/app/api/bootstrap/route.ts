import { NextResponse } from 'next/server';
import { attachSessionCookie, requireAuth, signSessionToken } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import {
  DEFAULT_BUSINESS_SETTINGS,
  mapAuditLog,
  mapBooking,
  mapBusinessSettings,
  mapDocument,
  mapPackage,
  mapPropertyExpense,
  mapRoom,
  mapRoomBlock,
  mapUser,
} from '@/lib/mappers';

export async function GET() {
  const { session, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const db = getDb();
  const isAdmin = session.role === 'admin';

  const [
    roomsRes,
    pkgsRes,
    bookingsRes,
    blocksRes,
    usersRes,
    auditRes,
    expensesRes,
    settingsRes,
    docsRes,
  ] = await Promise.all([
    db.from('rooms').select('*').order('building').order('floor').order('code'),
    db.from('packages').select('*').order('id'),
    db
      .from('bookings')
      .select('*, booking_rooms(room_id, guests_in_room, status)')
      .order('created_at', { ascending: false }),
    db.from('room_blocks').select('*').order('start_date', { ascending: false }),
    db
      .from('users')
      .select('id, username, full_name, department, role, is_active, created_at')
      .order('id'),
    isAdmin
      ? db.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(200)
      : Promise.resolve({ data: [], error: null }),
    isAdmin
      ? db
          .from('property_expenses')
          .select('*')
          .order('expense_date', { ascending: false })
          .order('id', { ascending: false })
      : Promise.resolve({ data: [], error: null }),
    isAdmin
      ? db.from('business_settings').select('*').eq('id', 1).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    isAdmin
      ? db.from('documents').select('*').order('created_at', { ascending: false }).limit(300)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const firstCoreError =
    roomsRes.error ||
    pkgsRes.error ||
    bookingsRes.error ||
    blocksRes.error ||
    usersRes.error ||
    auditRes.error;

  if (firstCoreError) {
    console.error('Bootstrap DB error:', firstCoreError);
    return NextResponse.json(
      { error: 'DB_ERROR', message: firstCoreError.message },
      { status: 500 }
    );
  }

  // v2 tables (expenses, business_settings, documents) degrade gracefully if migration v2 hasn't been applied yet
  const userRows = usersRes.data || [];
  const userMap = new Map<number, string>();
  for (const u of userRows) {
    userMap.set(Number(u.id), u.username);
  }

  const payload = {
    user: session,
    rooms: (roomsRes.data || []).map(mapRoom),
    packages: (pkgsRes.data || []).map(mapPackage),
    bookings: (bookingsRes.data || []).map((b) => mapBooking(b, userMap, isAdmin)),
    roomBlocks: (blocksRes.data || []).map((rb) => mapRoomBlock(rb, userMap)),
    users: isAdmin ? userRows.map(mapUser) : [],
    auditLogs: isAdmin ? (auditRes.data || []).map(mapAuditLog) : [],
    expenses:
      isAdmin && !expensesRes.error
        ? (expensesRes.data || []).map((e) => mapPropertyExpense(e, userMap))
        : [],
    businessSettings: isAdmin
      ? !settingsRes.error
        ? mapBusinessSettings(settingsRes.data)
        : { ...DEFAULT_BUSINESS_SETTINGS }
      : null,
    documents:
      isAdmin && !docsRes.error
        ? (docsRes.data || []).map((d) => mapDocument(d, userMap))
        : [],
  };

  const token = await signSessionToken(session);
  const res = NextResponse.json(payload);
  return attachSessionCookie(res, token);
}
