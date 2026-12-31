import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { mapRoom } from '@/lib/mappers';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const roomId = Number(id);
  if (!Number.isInteger(roomId)) {
    return NextResponse.json({ error: 'INVALID_ID' }, { status: 400 });
  }

  const body = await req.json();
  const db = getDb();

  const { data: existing } = await db.from('rooms').select('*').eq('id', roomId).maybeSingle();
  if (!existing) {
    return NextResponse.json({ error: 'NOT_FOUND', message: 'ไม่พบห้องพัก' }, { status: 404 });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updates: Record<string, any> = {};
  if (body.code !== undefined) updates.code = String(body.code).trim().toUpperCase();
  if (body.name !== undefined) updates.name = String(body.name).trim();
  if (body.building !== undefined) updates.building = String(body.building).trim();
  if (body.floor !== undefined) updates.floor = Number(body.floor);
  if (body.roomType !== undefined) updates.room_type = String(body.roomType).trim();
  if (body.capacity !== undefined) updates.capacity = Number(body.capacity);
  if (body.isActive !== undefined) updates.is_active = Boolean(body.isActive);
  if (body.isSellable !== undefined) updates.is_sellable = Boolean(body.isSellable);
  if (body.mapX !== undefined) updates.map_x = Math.round(Number(body.mapX));
  if (body.mapY !== undefined) updates.map_y = Math.round(Number(body.mapY));
  if (body.mapW !== undefined) updates.map_w = Math.round(Number(body.mapW));
  if (body.mapH !== undefined) updates.map_h = Math.round(Number(body.mapH));

  const { data, error } = await db
    .from('rooms')
    .update(updates)
    .eq('id', roomId)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  await db.from('audit_logs').insert({
    user_id: session.userId,
    username: session.username,
    action: 'update',
    entity: 'rooms',
    entity_id: roomId,
    entity_label: data.code,
    summary: `แก้ไขข้อมูลห้องพัก ${data.code}`,
    old_value: existing,
    new_value: data,
  });

  return NextResponse.json({ room: mapRoom(data) });
}
