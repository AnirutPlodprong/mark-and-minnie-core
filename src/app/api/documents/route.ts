import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getDb } from '@/lib/supabase';
import { mapDocument } from '@/lib/mappers';
import { toThaiYYMM } from '@/utils';

const VALID_DOC_TYPES = new Set(['QT', 'BK', 'DP', 'RC']);

export async function GET(req: NextRequest) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(req.url);
  const bookingIdParam = searchParams.get('bookingId');

  const db = getDb();
  let query = db.from('documents').select('*').order('created_at', { ascending: false }).limit(200);
  if (bookingIdParam) {
    query = query.eq('booking_id', Number(bookingIdParam));
  }

  const [docsRes, usersRes] = await Promise.all([query, db.from('users').select('id, username')]);
  if (docsRes.error) {
    return NextResponse.json({ error: 'DB_ERROR', message: docsRes.error.message }, { status: 500 });
  }

  const userMap = new Map<number, string>();
  for (const u of usersRes.data || []) userMap.set(Number(u.id), u.username);

  return NextResponse.json({
    documents: (docsRes.data || []).map((d) => mapDocument(d, userMap)),
  });
}

export async function POST(req: NextRequest) {
  const { session, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const body = await req.json();
  const docType = String(body.docType || '');
  const issuedDate = String(body.issuedDate || '').slice(0, 10);
  const bookingId = body.bookingId ? Number(body.bookingId) : null;
  const payload = body.payload || {};

  if (!VALID_DOC_TYPES.has(docType) || !issuedDate) {
    return NextResponse.json(
      { error: 'VALIDATION_ERROR', message: 'ประเภทเอกสารหรือวันที่ออกไม่ถูกต้อง' },
      { status: 400 }
    );
  }

  const db = getDb();
  let docNo = String(body.docNo || '').trim();

  if (!docNo) {
    const yymm = toThaiYYMM(issuedDate);
    const { data: seqData, error: seqErr } = await db.rpc('next_document_no', {
      p_doc_type: docType,
      p_yymm: yymm,
    });
    if (seqErr || !seqData) {
      return NextResponse.json(
        { error: 'DB_ERROR', message: seqErr?.message || 'ไม่สามารถออกเลขที่เอกสารได้' },
        { status: 500 }
      );
    }
    docNo = String(seqData);
  }

  const { data, error } = await db
    .from('documents')
    .insert({
      booking_id: bookingId,
      doc_type: docType,
      doc_no: docNo,
      issued_date: issuedDate,
      payload,
      created_by: session.userId,
    })
    .select('*')
    .single();

  if (error) {
    const status = error.code === '23505' ? 409 : 500;
    return NextResponse.json(
      {
        error: 'DB_ERROR',
        message: status === 409 ? `เลขที่เอกสาร ${docNo} ซ้ำในระบบ` : error.message,
      },
      { status }
    );
  }

  await db.from('audit_logs').insert({
    user_id: session.userId,
    username: session.username,
    action: 'create',
    entity: 'documents',
    entity_id: data.id,
    entity_label: docNo,
    summary: `ออกเอกสาร ${docNo} (${payload?.customerName || 'ลูกค้า'})`,
    new_value: { doc_no: docNo, doc_type: docType, booking_id: bookingId },
  });

  const userMap = new Map<number, string>([[session.userId, session.username]]);
  return NextResponse.json({ document: mapDocument(data, userMap) }, { status: 201 });
}
