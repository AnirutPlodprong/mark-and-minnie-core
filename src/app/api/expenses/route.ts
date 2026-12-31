import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { mapPropertyExpense } from '@/lib/mappers';

const VALID_CATEGORIES = new Set(['water', 'electric', 'laundry', 'general']);

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const db = getDb();
  const [expRes, usersRes] = await Promise.all([
    db
      .from('property_expenses')
      .select('*')
      .order('expense_date', { ascending: false })
      .order('id', { ascending: false }),
    db.from('users').select('id, username'),
  ]);

  if (expRes.error) {
    return NextResponse.json({ error: 'DB_ERROR', message: expRes.error.message }, { status: 500 });
  }

  const userMap = new Map<number, string>();
  for (const u of usersRes.data || []) userMap.set(Number(u.id), u.username);

  return NextResponse.json({
    expenses: (expRes.data || []).map((e) => mapPropertyExpense(e, userMap)),
  });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const body = await req.json();
  const rawItems = Array.isArray(body.items) ? body.items : [body];

  const rows = [];
  for (const item of rawItems) {
    const expenseDate = String(item?.expenseDate || '').slice(0, 10);
    const category = String(item?.category || '');
    const amount = Number(item?.amount ?? -1);
    const note = String(item?.note || '').trim();

    if (!expenseDate || !VALID_CATEGORIES.has(category) || !Number.isFinite(amount) || amount < 0) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'กรุณาระบุวันที่ หมวดหมู่ และจำนวนเงินให้ถูกต้อง' },
        { status: 400 }
      );
    }

    rows.push({
      expense_date: expenseDate,
      category,
      amount,
      note,
      created_by: session.userId,
    });
  }

  if (rows.length === 0) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'กรุณาระบุรายการค่าใช้จ่ายอย่างน้อย 1 รายการ' },
      { status: 400 }
    );
  }

  const db = getDb();
  const { data, error } = await db.from('property_expenses').insert(rows).select('*');
  if (error) {
    return NextResponse.json({ error: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  const totalAmount = rows.reduce((s, r) => s + r.amount, 0);
  await db.from('audit_logs').insert({
    user_id: session.userId,
    username: session.username,
    action: 'create',
    entity: 'property_expenses',
    entity_id: data?.[0]?.id ?? null,
    entity_label: `${rows.length} รายการ`,
    summary: `บันทึกค่าใช้จ่ายที่พัก ${rows.length} รายการ รวม ฿${totalAmount.toLocaleString()}`,
    new_value: { count: rows.length, totalAmount },
  });

  const userMap = new Map<number, string>([[session.userId, session.username]]);
  return NextResponse.json(
    { expenses: (data || []).map((e) => mapPropertyExpense(e, userMap)) },
    { status: 201 }
  );
}
