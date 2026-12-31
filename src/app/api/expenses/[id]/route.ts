import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { mapPropertyExpense } from '@/lib/mappers';

const VALID_CATEGORIES = new Set(['water', 'electric', 'laundry', 'general']);

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const expenseId = Number(id);
  if (!Number.isInteger(expenseId)) {
    return NextResponse.json({ error: 'INVALID_ID' }, { status: 400 });
  }

  const body = await req.json();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updates: Record<string, any> = { updated_at: new Date().toISOString() };
  if (body.expenseDate !== undefined) updates.expense_date = String(body.expenseDate).slice(0, 10);
  if (body.category !== undefined) {
    if (!VALID_CATEGORIES.has(String(body.category))) {
      return NextResponse.json({ error: 'VALIDATION_ERROR', message: 'หมวดหมู่ไม่ถูกต้อง' }, { status: 400 });
    }
    updates.category = String(body.category);
  }
  if (body.amount !== undefined) {
    const amt = Number(body.amount);
    if (!Number.isFinite(amt) || amt < 0) {
      return NextResponse.json({ error: 'VALIDATION_ERROR', message: 'จำนวนเงินไม่ถูกต้อง' }, { status: 400 });
    }
    updates.amount = amt;
  }
  if (body.note !== undefined) updates.note = String(body.note).trim();

  const db = getDb();
  const { data, error } = await db
    .from('property_expenses')
    .update(updates)
    .eq('id', expenseId)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  const userMap = new Map<number, string>([[session.userId, session.username]]);
  return NextResponse.json({ expense: mapPropertyExpense(data, userMap) });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const expenseId = Number(id);
  if (!Number.isInteger(expenseId)) {
    return NextResponse.json({ error: 'INVALID_ID' }, { status: 400 });
  }

  const db = getDb();
  const { data: existing } = await db
    .from('property_expenses')
    .select('*')
    .eq('id', expenseId)
    .maybeSingle();

  const { error } = await db.from('property_expenses').delete().eq('id', expenseId);
  if (error) {
    return NextResponse.json({ error: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  if (existing) {
    await db.from('audit_logs').insert({
      user_id: session.userId,
      username: session.username,
      action: 'delete',
      entity: 'property_expenses',
      entity_id: expenseId,
      entity_label: `${existing.category} (${existing.expense_date})`,
      summary: `ลบค่าใช้จ่ายที่พัก ฿${Number(existing.amount).toLocaleString()} (${existing.note || existing.category})`,
      old_value: existing,
    });
  }

  return NextResponse.json({ ok: true });
}
