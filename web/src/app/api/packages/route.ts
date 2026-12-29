import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { mapPackage } from '@/lib/mappers';

export async function GET() {
  const { errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const db = getDb();
  const { data, error } = await db.from('packages').select('*').order('id');
  if (error) {
    return NextResponse.json({ error: 'DB_ERROR', message: error.message }, { status: 500 });
  }
  return NextResponse.json({ packages: (data || []).map(mapPackage) });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const body = await req.json();
  const name = String(body.name || '').trim();
  const description = String(body.description || '').trim();
  const pricePerPerson = Number(body.pricePerPerson ?? 0);

  if (!name || pricePerPerson < 0) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'กรุณาระบุชื่อ Package และราคาให้ถูกต้อง' },
      { status: 400 }
    );
  }

  const db = getDb();
  const { data, error } = await db
    .from('packages')
    .insert({
      name,
      description,
      price_per_person: pricePerPerson,
      is_active: true,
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
    entity: 'packages',
    entity_id: data.id,
    entity_label: name,
    summary: `เพิ่ม Package "${name}" (฿${pricePerPerson}/คน/คืน)`,
    new_value: data,
  });

  return NextResponse.json({ package: mapPackage(data) }, { status: 201 });
}
