import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { mapRoom } from '@/lib/mappers';

export async function GET() {
  const { errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const db = getDb();
  const { data, error } = await db
    .from('rooms')
    .select('*')
    .order('building')
    .order('floor')
    .order('code');

  if (error) {
    return NextResponse.json({ error: 'DB_ERROR', message: error.message }, { status: 500 });
  }
  return NextResponse.json({ rooms: (data || []).map(mapRoom) });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const body = await req.json();
  const code = String(body.code || '').trim().toUpperCase();
  const name = String(body.name || '').trim();
  const building = String(body.building || '').trim();
  const floor = Number(body.floor ?? 1);
  const roomType = String(body.roomType || 'Standard').trim();
  const capacity = Number(body.capacity ?? 2);
  const mapX = Number(body.mapX ?? 24);
  const mapY = Number(body.mapY ?? 24);
  const mapW = Number(body.mapW ?? 148);
  const mapH = Number(body.mapH ?? 104);

  const isSellable = body.isSellable === undefined ? true : Boolean(body.isSellable);

  if (!code || !name || !building || capacity <= 0) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'กรุณากรอกข้อมูลห้องพักให้ครบถ้วน' },
      { status: 400 }
    );
  }

  const db = getDb();
  const { data, error } = await db
    .from('rooms')
    .insert({
      code,
      name,
      building,
      floor,
      room_type: roomType,
      capacity,
      map_x: mapX,
      map_y: mapY,
      map_w: mapW,
      map_h: mapH,
      is_active: true,
      is_sellable: isSellable,
    })
    .select('*')
    .single();

  if (error) {
    const status = error.code === '23505' ? 409 : 500;
    return NextResponse.json(
      { error: 'DB_ERROR', message: status === 409 ? `รหัสห้อง ${code} มีอยู่ในระบบแล้ว` : error.message },
      { status }
    );
  }

  await db.from('audit_logs').insert({
    user_id: session.userId,
    username: session.username,
    action: 'create',
    entity: 'rooms',
    entity_id: data.id,
    entity_label: code,
    summary: `เพิ่มห้องพัก ${code} (${name}, อาคาร ${building} ชั้น ${floor}, ${capacity} คน)`,
    new_value: data,
  });

  return NextResponse.json({ room: mapRoom(data) }, { status: 201 });
}
