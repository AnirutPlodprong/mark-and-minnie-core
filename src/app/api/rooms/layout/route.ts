import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';

interface LayoutItem {
  id: number;
  mapX: number;
  mapY: number;
  mapW?: number;
  mapH?: number;
}

export async function PATCH(req: NextRequest) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const body = await req.json();
  const items: LayoutItem[] = Array.isArray(body.items) ? body.items : [];
  if (items.length === 0) {
    return NextResponse.json({ error: 'INVALID_INPUT', message: 'ไม่มีข้อมูลตำแหน่งห้อง' }, { status: 400 });
  }

  const db = getDb();
  for (const item of items) {
    const updatePayload: Record<string, number> = {
      map_x: Math.max(0, Math.round(Number(item.mapX))),
      map_y: Math.max(0, Math.round(Number(item.mapY))),
    };
    if (item.mapW !== undefined) updatePayload.map_w = Math.max(100, Math.round(Number(item.mapW)));
    if (item.mapH !== undefined) updatePayload.map_h = Math.max(76, Math.round(Number(item.mapH)));

    const { error } = await db.from('rooms').update(updatePayload).eq('id', Number(item.id));
    if (error) {
      return NextResponse.json({ error: 'DB_ERROR', message: error.message }, { status: 500 });
    }
  }

  await db.from('audit_logs').insert({
    user_id: session.userId,
    username: session.username,
    action: 'update',
    entity: 'rooms',
    entity_label: 'ROOM_MAP',
    summary: `ปรับตำแหน่งผังห้องพักจำนวน ${items.length} ห้อง`,
    new_value: { count: items.length },
  });

  return NextResponse.json({ ok: true, updated: items.length });
}
