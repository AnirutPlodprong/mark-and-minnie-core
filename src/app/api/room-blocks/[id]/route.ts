import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const blockId = Number(id);
  if (!Number.isInteger(blockId)) {
    return NextResponse.json({ error: 'INVALID_ID' }, { status: 400 });
  }

  const db = getDb();
  const { data: existing } = await db
    .from('room_blocks')
    .select('*, rooms(code)')
    .eq('id', blockId)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  }

  const { error } = await db.from('room_blocks').delete().eq('id', blockId);
  if (error) {
    return NextResponse.json({ error: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  const roomCode = (existing.rooms as { code?: string } | null)?.code || `Room#${existing.room_id}`;
  await db.from('audit_logs').insert({
    user_id: session.userId,
    username: session.username,
    action: 'delete',
    entity: 'room_blocks',
    entity_id: blockId,
    entity_label: roomCode,
    summary: `ยกเลิกการปิดห้องชั่วคราว ${roomCode} (${existing.start_date} – ${existing.end_date})`,
    old_value: existing,
  });

  return NextResponse.json({ ok: true });
}
