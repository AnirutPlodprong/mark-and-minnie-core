import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const bookingId = Number(id);
  if (!Number.isInteger(bookingId)) {
    return NextResponse.json({ error: 'INVALID_ID' }, { status: 400 });
  }

  const body = await req.json();
  const reason = String(body.reason || '').trim();
  if (!reason) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'กรุณาระบุเหตุผลการยกเลิก' },
      { status: 400 }
    );
  }

  const db = getDb();
  const { data, error } = await db.rpc('cancel_booking_tx', {
    p_booking_id: bookingId,
    p_reason: reason,
    p_user_id: session.userId,
    p_username: session.username,
  });

  if (error) {
    return NextResponse.json({ error: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  if (!data?.ok) {
    return NextResponse.json({ error: data?.error || 'CANCEL_FAILED' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, id: data.id, bookingNo: data.booking_no });
}
