import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { mapBusinessSettings } from '@/lib/mappers';

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const db = getDb();
  const { data, error } = await db.from('business_settings').select('*').eq('id', 1).maybeSingle();
  if (error) {
    return NextResponse.json({ error: 'DB_ERROR', message: error.message }, { status: 500 });
  }
  return NextResponse.json({ settings: mapBusinessSettings(data) });
}

export async function PUT(req: NextRequest) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const body = await req.json();
  const row = {
    id: 1,
    name_th: String(body.nameTh || '').trim(),
    name_en: String(body.nameEn || '').trim(),
    address: String(body.address || '').trim(),
    phone: String(body.phone || '').trim(),
    line_id: String(body.lineId || '').trim(),
    tax_id: String(body.taxId || '').trim(),
    license_no: String(body.licenseNo || '').trim(),
    bank_name: String(body.bankName || '').trim(),
    bank_account_no: String(body.bankAccountNo || '').trim(),
    bank_account_name: String(body.bankAccountName || '').trim(),
    signer_name: String(body.signerName || '').trim(),
    quote_terms: String(body.quoteTerms || '').trim(),
    dive_weather_policy: String(body.diveWeatherPolicy || '').trim(),
    updated_at: new Date().toISOString(),
  };

  const db = getDb();
  const { data, error } = await db
    .from('business_settings')
    .upsert(row, { onConflict: 'id' })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: 'DB_ERROR', message: error.message }, { status: 500 });
  }

  await db.from('audit_logs').insert({
    user_id: session.userId,
    username: session.username,
    action: 'update',
    entity: 'business_settings',
    entity_id: 1,
    entity_label: row.name_th || 'ข้อมูลกิจการ',
    summary: 'อัปเดตข้อมูลกิจการและบัญชีธนาคารสำหรับออกเอกสาร',
    new_value: row,
  });

  return NextResponse.json({ settings: mapBusinessSettings(data) });
}
