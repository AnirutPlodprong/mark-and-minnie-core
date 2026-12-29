import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { mapRoomBlock } from '@/lib/mappers';

export async function GET() {
  const { errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const db = getDb();
  const [blocksRes, usersRes] = await Promise.all([
    db.from('room_blocks').select('*').order('start_date', { ascending: false }),
    db.from('users').select('id, username'),
  ]);

  if (blocksRes.error) {
    return NextResponse.json({ error: 'DB_ERROR', message: blocksRes.error.message }, { status: 500 });
  }

  const userMap = new Map<number, string>();
  for (const u of usersRes.data || []) userMap.set(Number(u.id), u.username);

  return NextResponse.json({
    roomBlocks: (blocksRes.data || []).map((rb) => mapRoomBlock(rb, userMap)),
  });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const body = await req.json();
  const roomId = Number(body.roomId);
  const startDate = String(body.startDate || '');
  const endDate = String(body.endDate || '');
  const reason = String(body.reason || '').trim();

  if (!roomId || !startDate || !endDate || endDate <= startDate || !reason) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'กรุณาระบุห้อง ช่วงวันที่ และเหตุผลให้ถูกต้อง' },
      { status: 400 }
    );
  }

  const db = getDb();
  const { data: room } = await db.from('rooms').select('code').eq('id', roomId).maybeSingle();
  const { data, error } = await db
    .from('room_blocks')
    .insert({
      room_id: roomId,
      start_date: startDate,
      end_date: endDate,
      reason,
      created_by: session.userId,
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  await db.from('audit_logs').insert({
    user_id: session.userId,
    username: session.username,
    action: 'create',
    entity: 'room_blocks',
    entity_id: data.id,
    entity_label: room?.code || `Room#${roomId}`,
    summary: `ปิดห้องชั่วคราว ${room?.code || roomId} (${startDate} – ${endDate}): ${reason}`,
    new_value: data,
  });

  const userMap = new Map<number, string>([[session.userId, session.username]]);
  return NextResponse.json({ roomBlock: mapRoomBlock(data, userMap) }, { status: 201 });
}
