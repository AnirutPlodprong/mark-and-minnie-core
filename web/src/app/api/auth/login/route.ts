import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getDb } from '@/lib/supabase';
import { attachSessionCookie, signSessionToken } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const username = String(body.username || '').trim();
    const password = String(body.password || '');

    if (!username || !password) {
      return NextResponse.json(
        { error: 'INVALID_INPUT', message: 'กรุณากรอก Username และ Password' },
        { status: 400 }
      );
    }

    const db = getDb();
    const { data: user, error } = await db
      .from('users')
      .select('id, username, password_hash, full_name, department, role, is_active')
      .eq('username', username)
      .maybeSingle();

    if (error) {
      console.error('Login DB error:', error);
      return NextResponse.json(
        { error: 'DB_ERROR', message: 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้' },
        { status: 500 }
      );
    }

    if (!user || !user.is_active) {
      return NextResponse.json(
        { error: 'INVALID_CREDENTIALS', message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง หรือบัญชีถูกปิดใช้งาน' },
        { status: 401 }
      );
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: 'INVALID_CREDENTIALS', message: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' },
        { status: 401 }
      );
    }

    const session = {
      userId: Number(user.id),
      username: user.username,
      fullName: user.full_name,
      role: user.role as 'admin' | 'staff',
      department: user.department || '',
    };

    const token = await signSessionToken(session);
    const res = NextResponse.json({ user: session });
    return attachSessionCookie(res, token);
  } catch (err) {
    console.error('Login exception:', err);
    return NextResponse.json({ error: 'SERVER_ERROR', message: 'เกิดข้อผิดพลาดในระบบ' }, { status: 500 });
  }
}
