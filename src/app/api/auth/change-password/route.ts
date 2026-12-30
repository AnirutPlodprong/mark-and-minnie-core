import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { requireAuth } from '@/lib/auth';
import { getDb } from '@/lib/supabase';

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const body = await req.json();
  const currentPassword = String(body.currentPassword || '');
  const newPassword = String(body.newPassword || '');

  if (!currentPassword || newPassword.length < 6) {
    return NextResponse.json(
      { error: 'INVALID_INPUT', message: 'รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร' },
      { status: 400 }
    );
  }

  const db = getDb();
  const { data: user, error } = await db
    .from('users')
    .select('id, password_hash')
    .eq('id', session.userId)
    .single();

  if (error || !user) {
    return NextResponse.json({ error: 'NOT_FOUND', message: 'ไม่พบบัญชีผู้ใช้' }, { status: 404 });
  }

  const ok = await bcrypt.compare(currentPassword, user.password_hash);
  if (!ok) {
    return NextResponse.json({ error: 'WRONG_PASSWORD', message: 'รหัสผ่านเดิมไม่ถูกต้อง' }, { status: 400 });
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  const { error: updateErr } = await db
    .from('users')
    .update({ password_hash: passwordHash })
    .eq('id', session.userId);

  if (updateErr) {
    return NextResponse.json({ error: 'DB_ERROR', message: updateErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
