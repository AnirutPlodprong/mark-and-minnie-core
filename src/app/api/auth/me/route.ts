import { NextResponse } from 'next/server';
import { attachSessionCookie, getSession, signSessionToken } from '@/lib/auth';
import { getDb } from '@/lib/supabase';

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  // Re-verify user is still active & pick up role changes
  const db = getDb();
  const { data: user } = await db
    .from('users')
    .select('id, username, full_name, department, role, is_active')
    .eq('id', session.userId)
    .maybeSingle();

  if (!user || !user.is_active) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const freshSession = {
    userId: Number(user.id),
    username: user.username,
    fullName: user.full_name,
    role: user.role as 'admin' | 'staff',
    department: user.department || '',
  };

  // Rolling 60-min session refresh
  const token = await signSessionToken(freshSession);
  const res = NextResponse.json({ user: freshSession });
  return attachSessionCookie(res, token);
}
