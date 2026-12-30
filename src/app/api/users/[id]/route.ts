import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { mapUser } from '@/lib/mappers';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const userId = Number(id);
  if (!Number.isInteger(userId)) {
    return NextResponse.json({ error: 'INVALID_ID' }, { status: 400 });
  }

  const body = await req.json();
  const db = getDb();
  const { data: existing } = await db
    .from('users')
    .select('id, username, full_name, department, role, is_active')
    .eq('id', userId)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  }

  // Prevent admin from disabling their own account
  if (userId === session.userId && body.isActive === false) {
    return NextResponse.json(
      { error: 'FORBIDDEN', message: 'ไม่สามารถปิดใช้งานบัญชีของตนเองได้' },
      { status: 400 }
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updates: Record<string, any> = {};
  if (body.fullName !== undefined) updates.full_name = String(body.fullName).trim();
  if (body.department !== undefined) updates.department = String(body.department).trim();
  if (body.role !== undefined && (body.role === 'admin' || body.role === 'staff')) {
    updates.role = body.role;
  }
  if (body.isActive !== undefined) updates.is_active = Boolean(body.isActive);
  if (body.password && String(body.password).length >= 6) {
    updates.password_hash = await bcrypt.hash(String(body.password), 10);
  }

  const { data, error } = await db
    .from('users')
    .update(updates)
    .eq('id', userId)
    .select('id, username, full_name, department, role, is_active, created_at')
    .single();

  if (error) {
    return NextResponse.json({ error: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  await db.from('audit_logs').insert({
    user_id: session.userId,
    username: session.username,
    action: 'update',
    entity: 'users',
    entity_id: userId,
    entity_label: data.username,
    summary: `แก้ไขข้อมูลผู้ใช้งาน ${data.username}`,
    old_value: existing,
    new_value: {
      full_name: data.full_name,
      department: data.department,
      role: data.role,
      is_active: data.is_active,
    },
  });

  return NextResponse.json({ user: mapUser(data) });
}
