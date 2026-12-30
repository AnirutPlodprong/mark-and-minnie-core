import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { mapPackage } from '@/lib/mappers';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const pkgId = Number(id);
  if (!Number.isInteger(pkgId)) {
    return NextResponse.json({ error: 'INVALID_ID' }, { status: 400 });
  }

  const body = await req.json();
  const db = getDb();
  const { data: existing } = await db.from('packages').select('*').eq('id', pkgId).maybeSingle();
  if (!existing) {
    return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updates: Record<string, any> = {};
  if (body.name !== undefined) updates.name = String(body.name).trim();
  if (body.description !== undefined) updates.description = String(body.description).trim();
  if (body.pricePerPerson !== undefined) updates.price_per_person = Number(body.pricePerPerson);
  if (body.isActive !== undefined) updates.is_active = Boolean(body.isActive);

  const { data, error } = await db
    .from('packages')
    .update(updates)
    .eq('id', pkgId)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  await db.from('audit_logs').insert({
    user_id: session.userId,
    username: session.username,
    action: 'update',
    entity: 'packages',
    entity_id: pkgId,
    entity_label: data.name,
    summary: `แก้ไข Package "${data.name}"`,
    old_value: existing,
    new_value: data,
  });

  return NextResponse.json({ package: mapPackage(data) });
}
