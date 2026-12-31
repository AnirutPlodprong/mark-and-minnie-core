'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Col,
  Collapse,
  Divider,
  Input,
  InputNumber,
  Modal,
  Row,
  Segmented,
  Select,
  Space,
  Typography,
  message,
} from 'antd';
import {
  CopyOutlined,
  DeleteOutlined,
  PlusOutlined,
  PrinterOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import {
  Booking,
  BusinessSettings,
  DocumentLineItem,
  DocumentPayload,
  DocumentRecord,
  DocumentType,
  PackageItem,
  PaymentMethod,
  Room,
} from '@/types';
import { DEFAULT_BUSINESS_SETTINGS } from '@/lib/mappers';
import { bahtText, calcNights, formatThaiDateBE, getBookingFinancials, toThaiYYMM } from '@/utils';

const { Text } = Typography;

const DOC_META: Record<DocumentType, { th: string; en: string; defaultNote: string }> = {
  QT: {
    th: 'ใบเสนอราคา',
    en: 'QUOTATION',
    defaultNote:
      'ใบเสนอราคานี้มีอายุ 7 วันนับจากวันที่ออก\nกรุณาโอนมัดจำ 50% เพื่อยืนยันการจอง\nการจองที่ชำระมัดจำแล้วไม่สามารถคืนเงินได้ทุกกรณี',
  },
  BK: {
    th: 'ใบจองที่พัก',
    en: 'BOOKING CONFIRMATION',
    defaultNote: 'กรุณาแสดงใบจองนี้ในวันเข้าพัก\nชำระยอดคงเหลือในวันเข้าพัก',
  },
  DP: {
    th: 'ใบรับเงินมัดจำ',
    en: 'DEPOSIT RECEIPT',
    defaultNote: 'ได้รับเงินมัดจำเรียบร้อยแล้ว กรุณาชำระยอดคงเหลือในวันเข้าพัก',
  },
  RC: {
    th: 'ใบเสร็จรับเงิน',
    en: 'RECEIPT',
    defaultNote: 'ขอบคุณที่ใช้บริการ มาร์ค แอนด์ มินนี่',
  },
};

const PAYMENT_METHOD_TH: Record<PaymentMethod, string> = {
  transfer: 'โอนเงินเข้าบัญชี',
  cash: 'เงินสด',
  card: 'บัตรเครดิต',
};

export interface DocumentModalInitial {
  booking?: Booking;
  savedDoc?: DocumentRecord;
  quotePreset?: { checkIn: string; checkOut: string; roomIds: number[] };
}

interface DocumentModalProps {
  open: boolean;
  initial: DocumentModalInitial | null;
  onClose: () => void;
  rooms: Room[];
  packages: PackageItem[];
  businessSettings: BusinessSettings | null;
  onSaveDocument: (payload: {
    bookingId?: number | null;
    docType: DocumentType;
    docNo?: string;
    issuedDate: string;
    payload: DocumentPayload;
  }) => Promise<DocumentRecord>;
}

export const DocumentModal: React.FC<DocumentModalProps> = ({
  open,
  initial,
  onClose,
  rooms,
  packages,
  businessSettings,
  onSaveDocument,
}) => {
  const settings = businessSettings || DEFAULT_BUSINESS_SETTINGS;
  const previewRef = useRef<HTMLDivElement>(null);

  const [docType, setDocType] = useState<DocumentType>('QT');
  const [docNo, setDocNo] = useState<string>('');
  const [issuedDate, setIssuedDate] = useState<string>(dayjs().format('YYYY-MM-DD'));
  const [saving, setSaving] = useState(false);

  const [payload, setPayload] = useState<DocumentPayload>({
    customerName: '',
    customerPhone: '',
    customerAddress: '',
    customerTaxId: '',
    customerBranch: '',
    checkIn: dayjs().format('YYYY-MM-DD'),
    checkOut: dayjs().add(2, 'day').format('YYYY-MM-DD'),
    roomLabels: '',
    numGuests: 2,
    items: [],
    depositRequired: 0,
    depositPaid: 0,
    balancePaid: 0,
    paymentMethod: 'transfer',
    paymentDate: dayjs().format('YYYY-MM-DD'),
    note: DOC_META.QT.defaultNote,
    includeDivePolicy: false,
  });

  useEffect(() => {
    if (!open || !initial) return;
    const today = dayjs().format('YYYY-MM-DD');

    if (initial.savedDoc) {
      setDocType(initial.savedDoc.docType);
      setDocNo(initial.savedDoc.docNo);
      setIssuedDate(initial.savedDoc.issuedDate);
      setPayload(initial.savedDoc.payload);
      return;
    }

    if (initial.booking) {
      const b = initial.booking;
      const fin = getBookingFinancials(b, packages);
      const pkg = packages.find((p) => p.id === b.packageId);
      const roomLabels = b.rooms
        .map((br) => {
          const r = rooms.find((item) => item.id === br.roomId);
          return r?.name || r?.code || '';
        })
        .filter(Boolean)
        .join(', ');

      // Default doc type based on ACTUAL recorded payment status (never fake-paid!)
      const defaultType: DocumentType = fin.isFullyPaid
        ? 'RC'
        : fin.deposit > 0
          ? 'DP'
          : b.status === 'confirmed'
            ? 'BK'
            : 'QT';

      const baseUnitPrice = b.pricePerPerson > 0 ? b.pricePerPerson : (pkg?.pricePerPerson ?? 0);
      const baseQty =
        b.pricingMode === 'per_person_flat' ? b.numGuests : b.numGuests * Math.max(1, fin.nights);
      const baseDesc =
        b.pricingMode === 'per_person_flat'
          ? `${pkg?.name || 'แพ็กเกจที่พัก'} ${fin.nights} คืน (${roomLabels})`
          : `${pkg?.name || 'แพ็กเกจที่พัก'} (${b.numGuests} ท่าน × ${fin.nights} คืน · ${roomLabels})`;

      const items: DocumentLineItem[] = [
        { description: baseDesc, qty: baseQty, unitPrice: baseUnitPrice },
        ...(b.extras || []).map((ex) => ({
          description: ex.description,
          qty: ex.qty,
          unitPrice: ex.unitPrice,
        })),
      ];

      const hasDive =
        b.diveGuests > 0 ||
        (b.extras || []).some((e) => e.description.includes('ดำน้ำ')) ||
        (pkg?.name || '').includes('ดำน้ำ');

      setDocType(defaultType);
      setDocNo('');
      setIssuedDate(today);
      setPayload({
        customerName: b.guestName,
        customerPhone: b.contactPhone,
        customerAddress: b.customerAddress,
        customerTaxId: b.customerTaxId,
        customerBranch: b.customerBranch,
        checkIn: b.checkIn,
        checkOut: b.checkOut,
        roomLabels,
        numGuests: b.numGuests,
        items,
        depositRequired: Math.round(fin.total * 0.5),
        depositPaid: fin.deposit,
        balancePaid: fin.paidAdditional,
        paymentMethod: b.paymentMethod || 'transfer',
        paymentDate: b.paidDate || today,
        note:
          defaultType === 'QT'
            ? settings.quoteTerms || DOC_META.QT.defaultNote
            : DOC_META[defaultType].defaultNote,
        includeDivePolicy: hasDive,
      });
      return;
    }

    if (initial.quotePreset) {
      const { checkIn, checkOut, roomIds } = initial.quotePreset;
      const nights = calcNights(checkIn, checkOut);
      const roomLabels = roomIds
        .map((id) => {
          const r = rooms.find((item) => item.id === id);
          return r?.name || r?.code || '';
        })
        .filter(Boolean)
        .join(', ');

      setDocType('QT');
      setDocNo('');
      setIssuedDate(today);
      setPayload({
        customerName: '',
        customerPhone: '',
        customerAddress: '',
        customerTaxId: '',
        customerBranch: '',
        checkIn,
        checkOut,
        roomLabels,
        numGuests: 2,
        items: [
          {
            description: `แพ็กเกจที่พัก ${nights} คืน (${roomLabels || 'ห้องพัก'})`,
            qty: 1,
            unitPrice: 0,
          },
        ],
        depositRequired: 0,
        depositPaid: 0,
        balancePaid: 0,
        paymentMethod: 'transfer',
        paymentDate: today,
        note: settings.quoteTerms || DOC_META.QT.defaultNote,
        includeDivePolicy: false,
      });
    }
  }, [open, initial, rooms, packages, settings.quoteTerms]);

  const handleDocTypeChange = (nextType: DocumentType) => {
    setDocType(nextType);
    setDocNo('');
    setPayload((prev) => ({
      ...prev,
      note:
        nextType === 'QT'
          ? settings.quoteTerms || DOC_META.QT.defaultNote
          : DOC_META[nextType].defaultNote,
    }));
  };

  const grandTotal = useMemo(
    () => payload.items.reduce((s, item) => s + Number(item.qty || 0) * Number(item.unitPrice || 0), 0),
    [payload.items]
  );

  // Strictly compute actual received money (never auto-fill unpaid balance!)
  const totalPaid = Number(payload.depositPaid || 0) + Number(payload.balancePaid || 0);
  const remainingBalance = Math.max(0, grandTotal - totalPaid);
  const isPaidInFull = grandTotal > 0 && totalPaid >= grandTotal;
  const nights = calcNights(payload.checkIn, payload.checkOut);
  const displayDocNo = docNo || `${docType}${toThaiYYMM(issuedDate)}-AUTO`;

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = await onSaveDocument({
        bookingId: initial?.booking?.id ?? null,
        docType,
        docNo: docNo || undefined,
        issuedDate,
        payload,
      });
      setDocNo(saved.docNo);
      message.success(`บันทึกเอกสารเลขที่ ${saved.docNo} เรียบร้อยแล้ว`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'บันทึกเอกสารไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyText = async () => {
    const meta = DOC_META[docType];
    const itemLines = payload.items
      .map(
        (it, idx) =>
          `${idx + 1}. ${it.description} (${it.qty} × ฿${it.unitPrice.toLocaleString()}) = ฿${(it.qty * it.unitPrice).toLocaleString()}`
      )
      .join('\n');

    const lines = [
      `📄 ${meta.th} (${meta.en})`,
      `เลขที่: ${displayDocNo}`,
      `วันที่ออก: ${formatThaiDateBE(issuedDate)}`,
      `กิจการ: ${settings.nameTh}`,
      settings.licenseNo ? `ใบอนุญาตธุรกิจนำเที่ยว: ${settings.licenseNo}` : '',
      '--------------------------------',
      `ลูกค้า: ${payload.customerName || '-'} ${payload.customerPhone ? `(${payload.customerPhone})` : ''}`,
      `เข้าพัก: ${formatThaiDateBE(payload.checkIn)} – ${formatThaiDateBE(payload.checkOut)} (${nights} คืน)`,
      `ห้องพัก: ${payload.roomLabels || '-'} · ${payload.numGuests} ท่าน`,
      '--------------------------------',
      itemLines,
      '--------------------------------',
      `รวมทั้งสิ้น: ฿${grandTotal.toLocaleString()} (${bahtText(grandTotal)})`,
      docType === 'QT' && payload.depositRequired > 0
        ? `มัดจำเพื่อยืนยัน: ฿${payload.depositRequired.toLocaleString()}`
        : '',
      totalPaid > 0 ? `ชำระแล้วรวม: ฿${totalPaid.toLocaleString()}` : '',
      remainingBalance > 0 ? `ยอดคงเหลือ: ฿${remainingBalance.toLocaleString()}` : '',
      isPaidInFull ? '✅ ชำระครบแล้ว' : '',
      settings.bankName
        ? `\n🏦 ชำระเงิน: ${settings.bankName} ${settings.bankAccountNo} (${settings.bankAccountName})`
        : '',
      payload.note ? `\nหมายเหตุ:\n${payload.note}` : '',
      payload.includeDivePolicy ? `\n📌 ${settings.diveWeatherPolicy}` : '',
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      message.success('คัดลอกข้อความเอกสารเรียบร้อยแล้ว');
    } catch {
      message.error('ไม่สามารถคัดลอกลงคลิปบอร์ดได้');
    }
  };

  const handlePrintPdf = () => {
    const html = previewRef.current?.innerHTML;
    if (!html) return;
    const win = window.open('', '_blank', 'width=860,height=1000');
    if (!win) {
      message.warning('กรุณาอนุญาตป๊อปอัปเพื่อพิมพ์หรือบันทึกเป็น PDF');
      return;
    }
    win.document.write(`<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>${DOC_META[docType].th} ${displayDocNo}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Sarabun", "Noto Sans Thai", sans-serif; color: #0f172a; margin: 24px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; font-size: 13px; }
    th { background: #f1f5f9; }
    @media print { body { margin: 12mm; } }
  </style>
</head>
<body>${html}</body>
</html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  const missingBankInfo = !settings.phone && !settings.bankAccountNo;

  return (
    <Modal
      title="ออกเอกสาร (Document Generator)"
      open={open}
      onCancel={onClose}
      width={880}
      footer={
        <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
          <Space wrap>
            <Button icon={<CopyOutlined />} onClick={handleCopyText}>
              คัดลอกเป็นข้อความ
            </Button>
            <Button icon={<PrinterOutlined />} onClick={handlePrintPdf}>
              พิมพ์ / บันทึก PDF
            </Button>
          </Space>
          <Space>
            <Button onClick={onClose}>ปิด</Button>
            <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={handleSave}>
              {docNo ? 'บันทึกฉบับใหม่' : 'บันทึก & ออกเลขเอกสาร'}
            </Button>
          </Space>
        </Space>
      }
      destroyOnHidden
    >
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        <Segmented
          block
          value={docType}
          onChange={(v) => handleDocTypeChange(v as DocumentType)}
          options={[
            { label: 'ใบเสนอราคา (QT)', value: 'QT' },
            { label: 'ใบจอง (BK)', value: 'BK' },
            { label: 'ใบรับมัดจำ (DP)', value: 'DP' },
            { label: 'ใบเสร็จรับเงิน (RC)', value: 'RC' },
          ]}
        />

        {missingBankInfo && (
          <Alert
            type="warning"
            showIcon
            message="ยังไม่ได้ใส่เบอร์โทรและบัญชีธนาคารของกิจการ สามารถตั้งค่าได้ที่เมนู ตั้งค่า & ข้อมูลหลัก → แท็บ ข้อมูลกิจการ"
          />
        )}

        <Collapse
          size="small"
          defaultActiveKey={[]}
          items={[
            {
              key: 'edit',
              label: 'แก้ไขรายละเอียดเอกสาร & รายการราคา',
              children: (
                <Space direction="vertical" size={10} style={{ width: '100%' }}>
                  <Row gutter={10}>
                    <Col xs={12} sm={8}>
                      <Text style={{ fontSize: 12 }}>เลขที่เอกสาร (เว้นว่างเพื่อรันอัตโนมัติ)</Text>
                      <Input
                        size="small"
                        value={docNo}
                        placeholder={`${docType}${toThaiYYMM(issuedDate)}-0001`}
                        onChange={(e) => setDocNo(e.target.value)}
                      />
                    </Col>
                    <Col xs={12} sm={8}>
                      <Text style={{ fontSize: 12 }}>วันที่ออก</Text>
                      <Input
                        size="small"
                        type="date"
                        value={issuedDate}
                        onChange={(e) => setIssuedDate(e.target.value)}
                      />
                    </Col>
                    <Col xs={24} sm={8}>
                      <Text style={{ fontSize: 12 }}>ชื่อลูกค้า</Text>
                      <Input
                        size="small"
                        value={payload.customerName}
                        onChange={(e) => setPayload((p) => ({ ...p, customerName: e.target.value }))}
                      />
                    </Col>
                  </Row>

                  <Row gutter={10}>
                    <Col xs={12} sm={8}>
                      <Text style={{ fontSize: 12 }}>เบอร์โทร</Text>
                      <Input
                        size="small"
                        value={payload.customerPhone}
                        onChange={(e) => setPayload((p) => ({ ...p, customerPhone: e.target.value }))}
                      />
                    </Col>
                    <Col xs={12} sm={8}>
                      <Text style={{ fontSize: 12 }}>เลขผู้เสียภาษีลูกค้า</Text>
                      <Input
                        size="small"
                        value={payload.customerTaxId}
                        onChange={(e) => setPayload((p) => ({ ...p, customerTaxId: e.target.value }))}
                      />
                    </Col>
                    <Col xs={24} sm={8}>
                      <Text style={{ fontSize: 12 }}>สาขา</Text>
                      <Input
                        size="small"
                        value={payload.customerBranch}
                        onChange={(e) => setPayload((p) => ({ ...p, customerBranch: e.target.value }))}
                      />
                    </Col>
                  </Row>

                  <Row gutter={10}>
                    <Col xs={24}>
                      <Text style={{ fontSize: 12 }}>ที่อยู่ลูกค้า (ถ้ามี)</Text>
                      <Input
                        size="small"
                        value={payload.customerAddress}
                        onChange={(e) => setPayload((p) => ({ ...p, customerAddress: e.target.value }))}
                      />
                    </Col>
                  </Row>

                  <Row gutter={10}>
                    <Col xs={12} sm={6}>
                      <Text style={{ fontSize: 12 }}>เช็กอิน</Text>
                      <Input
                        size="small"
                        type="date"
                        value={payload.checkIn}
                        onChange={(e) => setPayload((p) => ({ ...p, checkIn: e.target.value }))}
                      />
                    </Col>
                    <Col xs={12} sm={6}>
                      <Text style={{ fontSize: 12 }}>เช็กเอาต์</Text>
                      <Input
                        size="small"
                        type="date"
                        value={payload.checkOut}
                        onChange={(e) => setPayload((p) => ({ ...p, checkOut: e.target.value }))}
                      />
                    </Col>
                    <Col xs={14} sm={8}>
                      <Text style={{ fontSize: 12 }}>ห้องพัก</Text>
                      <Input
                        size="small"
                        value={payload.roomLabels}
                        onChange={(e) => setPayload((p) => ({ ...p, roomLabels: e.target.value }))}
                      />
                    </Col>
                    <Col xs={10} sm={4}>
                      <Text style={{ fontSize: 12 }}>จำนวนคน</Text>
                      <InputNumber
                        size="small"
                        min={0}
                        style={{ width: '100%' }}
                        value={payload.numGuests}
                        onChange={(v) => setPayload((p) => ({ ...p, numGuests: Number(v || 0) }))}
                      />
                    </Col>
                  </Row>

                  <Divider style={{ margin: '6px 0' }} />

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <Text strong style={{ fontSize: 12 }}>
                        รายการ (ใส่ราคาติดลบเพื่อเป็นส่วนลด)
                      </Text>
                      <Button
                        size="small"
                        icon={<PlusOutlined />}
                        onClick={() =>
                          setPayload((p) => ({
                            ...p,
                            items: [...p.items, { description: '', qty: 1, unitPrice: 0 }],
                          }))
                        }
                      >
                        เพิ่มรายการ
                      </Button>
                    </div>
                    {payload.items.map((it, idx) => (
                      <Row key={idx} gutter={6} style={{ marginBottom: 6 }} align="middle">
                        <Col xs={12}>
                          <Input
                            size="small"
                            placeholder="รายละเอียด"
                            value={it.description}
                            onChange={(e) =>
                              setPayload((p) => ({
                                ...p,
                                items: p.items.map((row, i) =>
                                  i === idx ? { ...row, description: e.target.value } : row
                                ),
                              }))
                            }
                          />
                        </Col>
                        <Col xs={4}>
                          <InputNumber
                            size="small"
                            min={1}
                            style={{ width: '100%' }}
                            value={it.qty}
                            onChange={(v) =>
                              setPayload((p) => ({
                                ...p,
                                items: p.items.map((row, i) =>
                                  i === idx ? { ...row, qty: Number(v || 1) } : row
                                ),
                              }))
                            }
                          />
                        </Col>
                        <Col xs={6}>
                          <InputNumber
                            size="small"
                            style={{ width: '100%' }}
                            value={it.unitPrice}
                            onChange={(v) =>
                              setPayload((p) => ({
                                ...p,
                                items: p.items.map((row, i) =>
                                  i === idx ? { ...row, unitPrice: Number(v || 0) } : row
                                ),
                              }))
                            }
                          />
                        </Col>
                        <Col xs={2}>
                          <Button
                            size="small"
                            danger
                            type="text"
                            icon={<DeleteOutlined />}
                            onClick={() =>
                              setPayload((p) => ({
                                ...p,
                                items: p.items.filter((_, i) => i !== idx),
                              }))
                            }
                          />
                        </Col>
                      </Row>
                    ))}
                  </div>

                  <Row gutter={10}>
                    {docType === 'QT' && (
                      <Col xs={12} sm={8}>
                        <Text style={{ fontSize: 12 }}>มัดจำที่ต้องชำระเพื่อยืนยัน (บาท)</Text>
                        <InputNumber
                          size="small"
                          min={0}
                          style={{ width: '100%' }}
                          value={payload.depositRequired}
                          onChange={(v) =>
                            setPayload((p) => ({ ...p, depositRequired: Number(v || 0) }))
                          }
                        />
                      </Col>
                    )}
                    {docType !== 'QT' && (
                      <Col xs={12} sm={6}>
                        <Text style={{ fontSize: 12 }}>
                          {docType === 'DP' ? 'ได้รับเงินมัดจำ (บาท)' : 'ชำระมัดจำแล้ว (บาท)'}
                        </Text>
                        <InputNumber
                          size="small"
                          min={0}
                          style={{ width: '100%' }}
                          value={payload.depositPaid}
                          onChange={(v) =>
                            setPayload((p) => ({ ...p, depositPaid: Number(v || 0) }))
                          }
                        />
                      </Col>
                    )}
                    {docType === 'RC' && (
                      <Col xs={12} sm={6}>
                        <Text style={{ fontSize: 12 }}>ชำระส่วนที่เหลือ (บาท)</Text>
                        <InputNumber
                          size="small"
                          min={0}
                          style={{ width: '100%' }}
                          value={payload.balancePaid}
                          onChange={(v) =>
                            setPayload((p) => ({ ...p, balancePaid: Number(v || 0) }))
                          }
                        />
                      </Col>
                    )}
                    {(docType === 'DP' || docType === 'RC') && (
                      <>
                        <Col xs={12} sm={6}>
                          <Text style={{ fontSize: 12 }}>ชำระโดย</Text>
                          <Select
                            size="small"
                            style={{ width: '100%' }}
                            value={payload.paymentMethod}
                            onChange={(v) =>
                              setPayload((p) => ({ ...p, paymentMethod: v as PaymentMethod }))
                            }
                            options={[
                              { value: 'transfer', label: 'โอนเงินเข้าบัญชี' },
                              { value: 'cash', label: 'เงินสด' },
                              { value: 'card', label: 'บัตรเครดิต' },
                            ]}
                          />
                        </Col>
                        <Col xs={12} sm={6}>
                          <Text style={{ fontSize: 12 }}>วันที่ชำระ</Text>
                          <Input
                            size="small"
                            type="date"
                            value={payload.paymentDate}
                            onChange={(e) =>
                              setPayload((p) => ({ ...p, paymentDate: e.target.value }))
                            }
                          />
                        </Col>
                      </>
                    )}
                  </Row>

                  <div>
                    <Text style={{ fontSize: 12 }}>หมายเหตุบนเอกสาร</Text>
                    <Input.TextArea
                      rows={2}
                      value={payload.note}
                      onChange={(e) => setPayload((p) => ({ ...p, note: e.target.value }))}
                    />
                  </div>

                  <Checkbox
                    checked={payload.includeDivePolicy}
                    onChange={(e) =>
                      setPayload((p) => ({ ...p, includeDivePolicy: e.target.checked }))
                    }
                  >
                    แสดงเงื่อนไขกรณีดำน้ำไม่ได้เนื่องจากสภาพอากาศ
                  </Checkbox>
                </Space>
              ),
            },
          ]}
        />

        {/* Printable Document Preview */}
        <div
          ref={previewRef}
          style={{
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: 10,
            padding: 24,
            color: '#0f172a',
            position: 'relative',
          }}
        >
          {isPaidInFull && docType === 'RC' && (
            <div
              style={{
                position: 'absolute',
                top: 22,
                right: 26,
                border: '3px solid #15803d',
                color: '#15803d',
                padding: '4px 12px',
                borderRadius: 6,
                fontWeight: 800,
                fontSize: 14,
                transform: 'rotate(-8deg)',
                opacity: 0.85,
              }}
            >
              ชำระครบแล้ว · PAID
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              borderBottom: '2px solid #0f766e',
              paddingBottom: 12,
              marginBottom: 14,
              gap: 16,
            }}
          >
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#0f766e' }}>
                {settings.nameTh}
              </div>
              <div style={{ fontSize: 11, color: '#475569', letterSpacing: 0.5 }}>
                {settings.nameEn}
              </div>
              <div style={{ fontSize: 12, color: '#334155', marginTop: 4 }}>{settings.address}</div>
              <div style={{ fontSize: 12, color: '#334155' }}>
                {settings.licenseNo && <>ใบอนุญาตประกอบธุรกิจนำเที่ยว เลขที่ {settings.licenseNo}</>}
                {settings.taxId && <> · เลขประจำตัวผู้เสียภาษี {settings.taxId}</>}
              </div>
              {(settings.phone || settings.lineId) && (
                <div style={{ fontSize: 12, color: '#334155' }}>
                  {settings.phone && <>โทร: {settings.phone}</>}
                  {settings.lineId && <> · LINE: {settings.lineId}</>}
                </div>
              )}
            </div>

            <div style={{ textAlign: 'right', minWidth: 180 }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#0f172a' }}>
                {DOC_META[docType].th}
              </div>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#64748b' }}>
                {DOC_META[docType].en}
              </div>
              <div style={{ fontSize: 12, marginTop: 6 }}>
                เลขที่: <strong>{displayDocNo}</strong>
              </div>
              <div style={{ fontSize: 12 }}>วันที่: {formatThaiDateBE(issuedDate)}</div>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 12,
              background: '#f8fafc',
              padding: 12,
              borderRadius: 8,
              marginBottom: 14,
              fontSize: 12,
            }}
          >
            <div>
              <div>
                <strong>ลูกค้า:</strong> {payload.customerName || '-'}
              </div>
              <div>
                <strong>เบอร์โทร:</strong> {payload.customerPhone || '-'}
              </div>
              {payload.customerAddress && (
                <div>
                  <strong>ที่อยู่:</strong> {payload.customerAddress}
                </div>
              )}
              {payload.customerTaxId && (
                <div>
                  <strong>เลขผู้เสียภาษี:</strong> {payload.customerTaxId}{' '}
                  {payload.customerBranch ? `(${payload.customerBranch})` : ''}
                </div>
              )}
            </div>
            <div>
              <div>
                <strong>เช็กอิน:</strong> {formatThaiDateBE(payload.checkIn)}
              </div>
              <div>
                <strong>เช็กเอาต์:</strong> {formatThaiDateBE(payload.checkOut)} ({nights} คืน)
              </div>
              <div>
                <strong>ห้องพัก:</strong> {payload.roomLabels || '-'}
              </div>
              <div>
                <strong>ผู้เข้าพัก:</strong> {payload.numGuests} ท่าน
              </div>
            </div>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 14 }}>
            <thead>
              <tr style={{ background: '#f1f5f9' }}>
                <th style={{ border: '1px solid #cbd5e1', padding: '7px 8px', width: 42 }}>#</th>
                <th style={{ border: '1px solid #cbd5e1', padding: '7px 8px', textAlign: 'left' }}>
                  รายละเอียด
                </th>
                <th style={{ border: '1px solid #cbd5e1', padding: '7px 8px', width: 70 }}>จำนวน</th>
                <th style={{ border: '1px solid #cbd5e1', padding: '7px 8px', width: 110, textAlign: 'right' }}>
                  ราคา/หน่วย
                </th>
                <th style={{ border: '1px solid #cbd5e1', padding: '7px 8px', width: 120, textAlign: 'right' }}>
                  รวม (บาท)
                </th>
              </tr>
            </thead>
            <tbody>
              {payload.items.map((it, idx) => (
                <tr key={idx}>
                  <td style={{ border: '1px solid #cbd5e1', padding: '7px 8px', textAlign: 'center' }}>
                    {idx + 1}
                  </td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '7px 8px' }}>
                    {it.description || '-'}
                  </td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '7px 8px', textAlign: 'center' }}>
                    {it.qty}
                  </td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '7px 8px', textAlign: 'right' }}>
                    {it.unitPrice.toLocaleString()}
                  </td>
                  <td style={{ border: '1px solid #cbd5e1', padding: '7px 8px', textAlign: 'right' }}>
                    {(it.qty * it.unitPrice).toLocaleString()}
                  </td>
                </tr>
              ))}
              <tr>
                <td
                  colSpan={3}
                  style={{
                    border: '1px solid #cbd5e1',
                    padding: '8px 10px',
                    background: '#f8fafc',
                    fontSize: 12,
                  }}
                >
                  <strong>ยอดรวม (ตัวอักษร):</strong> {bahtText(grandTotal)}
                </td>
                <td
                  style={{
                    border: '1px solid #cbd5e1',
                    padding: '8px 10px',
                    textAlign: 'right',
                    fontWeight: 700,
                  }}
                >
                  รวมทั้งสิ้น
                </td>
                <td
                  style={{
                    border: '1px solid #cbd5e1',
                    padding: '8px 10px',
                    textAlign: 'right',
                    fontWeight: 700,
                    color: '#0f766e',
                    fontSize: 15,
                  }}
                >
                  ฿{grandTotal.toLocaleString()}
                </td>
              </tr>
            </tbody>
          </table>

          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, fontSize: 12 }}>
            <div style={{ flex: 1, minWidth: 260 }}>
              {settings.bankName && (
                <div
                  style={{
                    padding: 10,
                    background: '#f0fdfa',
                    border: '1px solid #ccfbf1',
                    borderRadius: 6,
                    marginBottom: 8,
                  }}
                >
                  <strong>ข้อมูลการโอนเงิน:</strong> {settings.bankName} เลขบัญชี{' '}
                  <strong>{settings.bankAccountNo}</strong> ชื่อบัญชี {settings.bankAccountName}
                </div>
              )}
              {payload.note && (
                <div style={{ whiteSpace: 'pre-line', color: '#475569' }}>
                  <strong>หมายเหตุ:</strong>
                  <br />
                  {payload.note}
                </div>
              )}
              {payload.includeDivePolicy && (
                <div
                  style={{
                    marginTop: 8,
                    padding: 8,
                    background: '#fffbeb',
                    border: '1px solid #fde68a',
                    borderRadius: 6,
                    color: '#92400e',
                  }}
                >
                  📌 {settings.diveWeatherPolicy}
                </div>
              )}
            </div>

            <div style={{ minWidth: 230, textAlign: 'right' }}>
              {docType === 'QT' && (
                <div>
                  มัดจำเพื่อยืนยัน: <strong>฿{payload.depositRequired.toLocaleString()}</strong>
                </div>
              )}
              {docType !== 'QT' && (
                <>
                  <div>
                    ชำระมัดจำแล้ว: <strong>฿{payload.depositPaid.toLocaleString()}</strong>
                  </div>
                  {docType === 'RC' && (
                    <div>
                      ชำระส่วนที่เหลือ: <strong>฿{payload.balancePaid.toLocaleString()}</strong>
                    </div>
                  )}
                  <div>
                    ยอดคงเหลือ:{' '}
                    <strong style={{ color: remainingBalance > 0 ? '#dc2626' : '#15803d' }}>
                      ฿{remainingBalance.toLocaleString()}
                    </strong>
                  </div>
                  {(docType === 'DP' || docType === 'RC') && (
                    <div style={{ color: '#64748b', marginTop: 4 }}>
                      ชำระโดย {PAYMENT_METHOD_TH[payload.paymentMethod]} วันที่{' '}
                      {formatThaiDateBE(payload.paymentDate)}
                    </div>
                  )}
                </>
              )}

              <div style={{ marginTop: 28, textAlign: 'center' }}>
                <div>..................................................</div>
                <div style={{ marginTop: 4 }}>( {settings.signerName || 'ผู้มีอำนาจลงนาม'} )</div>
                <div style={{ fontSize: 11, color: '#64748b' }}>ผู้รับเงิน / ผู้เสนอราคา</div>
              </div>
            </div>
          </div>
        </div>
      </Space>
    </Modal>
  );
};
