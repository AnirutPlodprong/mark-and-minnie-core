import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { mapUser } from '@/lib/mappers';

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const db = getDb();
  const { data, error } = await db
    .from('users')
    .select('id, username, full_name, department, role, is_active, created_at')
    .order('id');

  if (error) {
    return NextResponse.json({ error: 'DB_ERROR', message: error.message }, { status: 500 });
  }
  return NextResponse.json({ users: (data || []).map(mapUser) });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const body = await req.json();
  const username = String(body.username || '').trim().toLowerCase();
  const password = String(body.password || '');
  const fullName = String(body.fullName || '').trim();
  const department = String(body.department || '').trim();
  const role = body.role === 'admin' ? 'admin' : 'staff';

  if (!username || password.length < 6 || !fullName) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'กรุณากรอก Username, ชื่อ-นามสกุล และรหัสผ่านอย่างน้อย 6 ตัวอักษร' },
      { status: 400 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const db = getDb();
  const { data, error } = await db
    .from('users')
    .insert({
      username,
      password_hash: passwordHash,
      full_name: fullName,
      department,
      role,
      is_active: true,
    })
    .select('id, username, full_name, department, role, is_active, created_at')
    .single();

  if (error) {
    const status = error.code === '23505' ? 409 : 500;
    return NextResponse.json(
      { error: 'DB_ERROR', message: status === 409 ? `Username "${username}" ถูกใช้งานแล้ว` : error.message },
      { status }
    );
  }

  await db.from('audit_logs').insert({
    user_id: session.userId,
    username: session.username,
    action: 'create',
    entity: 'users',
    entity_id: data.id,
    entity_label: username,
    summary: `เพิ่มผู้ใช้งาน ${username} (${fullName} · ${role})`,
    new_value: { username, full_name: fullName, role, department },
  });

  return NextResponse.json({ user: mapUser(data) }, { status: 201 });
}
