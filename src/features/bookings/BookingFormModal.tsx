'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Col,
  Collapse,
  DatePicker,
  Divider,
  Form,
  Input,
  InputNumber,
  Modal,
  Radio,
  Row,
  Select,
  Space,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import {
  CheckCircleOutlined,
  DeleteOutlined,
  PlusOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import {
  Booking,
  BookingExtraItem,
  BookingMutationPayload,
  GROUP_COLORS,
  PackageItem,
  PaymentMethod,
  PricingMode,
  Room,
  RoomBlock,
} from '@/types';
import { calcNights, getAvailableRoomsForRange } from '@/utils';

const { Text } = Typography;

const EXTRA_PRESETS = ['คาราโอเกะ', 'วงดนตรี', 'ดำน้ำ', 'เรือ', 'อาหาร', 'เตียงเสริม'];

export interface BookingFormInitial {
  mode: 'create' | 'edit' | 'duplicate';
  booking?: Booking;
  presetCheckIn?: string;
  presetCheckOut?: string;
  presetRoomIds?: number[];
}

export type BookingFormPayload = BookingMutationPayload;

interface BookingFormModalProps {
  open: boolean;
  initial: BookingFormInitial | null;
  onClose: () => void;
  rooms: Room[];
  packages: PackageItem[];
  bookings: Booking[];
  roomBlocks: RoomBlock[];
  onSubmit: (data: BookingFormPayload, editId?: number) => Promise<void>;
}

export const BookingFormModal: React.FC<BookingFormModalProps> = ({
  open,
  initial,
  onClose,
  rooms,
  packages,
  bookings,
  roomBlocks,
  onSubmit,
}) => {
  const [form] = Form.useForm();
  const [selectedRoomIds, setSelectedRoomIds] = useState<number[]>([]);
  const [extras, setExtras] = useState<BookingExtraItem[]>([]);
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const checkInVal: Dayjs | undefined = Form.useWatch('checkIn', form);
  const checkOutVal: Dayjs | undefined = Form.useWatch('checkOut', form);
  const numGuestsVal: number = Form.useWatch('numGuests', form) || 0;
  const pricingModeVal: PricingMode = Form.useWatch('pricingMode', form) || 'per_person_per_night';
  const pricePerPersonVal: number = Form.useWatch('pricePerPerson', form) || 0;
  const depositAmountVal: number = Form.useWatch('depositAmount', form) || 0;
  const paidAmountVal: number = Form.useWatch('paidAmount', form) || 0;
  const diveGuestsVal: number = Form.useWatch('diveGuests', form) || 0;
  const diveRateVal: number = Form.useWatch('diveRate', form) || 400;
  const foodGuestsVal: number = Form.useWatch('foodGuests', form) || 0;
  const foodRateVal: number = Form.useWatch('foodRate', form) || 450;
  const foodNightsVal: number = Form.useWatch('foodNights', form) || 0;
  const colorVal: string = Form.useWatch('color', form) || '#2563EB';

  const checkInStr = checkInVal ? checkInVal.format('YYYY-MM-DD') : '';
  const checkOutStr = checkOutVal ? checkOutVal.format('YYYY-MM-DD') : '';
  const nights = checkInStr && checkOutStr ? calcNights(checkInStr, checkOutStr) : 0;

  const editId = initial?.mode === 'edit' ? initial.booking?.id : undefined;

  const { available: availableRooms, conflicts } = useMemo(
    () =>
      getAvailableRoomsForRange(rooms, bookings, roomBlocks, checkInStr, checkOutStr, editId),
    [rooms, bookings, roomBlocks, checkInStr, checkOutStr, editId]
  );

  useEffect(() => {
    if (!open || !initial) return;
    setServerError(null);

    if (initial.mode === 'edit' && initial.booking) {
      const b = initial.booking;
      const pkg = packages.find((p) => p.id === b.packageId);
      form.setFieldsValue({
        guestName: b.guestName,
        contactName: b.contactName,
        contactPhone: b.contactPhone,
        checkIn: dayjs(b.checkIn),
        checkOut: dayjs(b.checkOut),
        numGuests: b.numGuests,
        packageId: b.packageId,
        pricingMode: b.pricingMode || 'per_person_per_night',
        pricePerPerson: b.pricePerPerson > 0 ? b.pricePerPerson : (pkg?.pricePerPerson ?? 0),
        status: b.status === 'cancelled' ? 'confirmed' : b.status,
        color: b.color,
        note: b.note || '',
        depositAmount: b.depositAmount || 0,
        paidAmount: b.paidAmount || 0,
        paidDate: b.paidDate ? dayjs(b.paidDate) : null,
        paymentMethod: b.paymentMethod || 'transfer',
        customerAddress: b.customerAddress || '',
        customerTaxId: b.customerTaxId || '',
        customerBranch: b.customerBranch || '',
        diveGuests: b.diveGuests || 0,
        diveRate: b.diveRate || 400,
        foodGuests: b.foodGuests || 0,
        foodRate: b.foodRate || 450,
        foodNights: b.foodNights || 0,
      });
      setExtras(b.extras || []);
      setSelectedRoomIds(b.rooms.map((r) => r.roomId));
    } else if (initial.mode === 'duplicate' && initial.booking) {
      const b = initial.booking;
      const defaultIn = dayjs().add(1, 'day');
      const dur = Math.max(1, calcNights(b.checkIn, b.checkOut));
      const pkg = packages.find((p) => p.id === b.packageId);
      form.setFieldsValue({
        guestName: `${b.guestName} (สำเนา)`,
        contactName: b.contactName,
        contactPhone: b.contactPhone,
        checkIn: defaultIn,
        checkOut: defaultIn.add(dur, 'day'),
        numGuests: b.numGuests,
        packageId: b.packageId,
        pricingMode: b.pricingMode || 'per_person_per_night',
        pricePerPerson: b.pricePerPerson > 0 ? b.pricePerPerson : (pkg?.pricePerPerson ?? 0),
        status: 'tentative',
        color: b.color,
        note: b.note || '',
        depositAmount: 0,
        paidAmount: 0,
        paidDate: null,
        paymentMethod: 'transfer',
        customerAddress: b.customerAddress || '',
        customerTaxId: b.customerTaxId || '',
        customerBranch: b.customerBranch || '',
        diveGuests: b.diveGuests || 0,
        diveRate: b.diveRate || 400,
        foodGuests: b.foodGuests || 0,
        foodRate: b.foodRate || 450,
        foodNights: dur,
      });
      setExtras(b.extras || []);
      setSelectedRoomIds([]);
    } else {
      const defaultIn = initial.presetCheckIn ? dayjs(initial.presetCheckIn) : dayjs();
      const defaultOut = initial.presetCheckOut
        ? dayjs(initial.presetCheckOut)
        : defaultIn.add(2, 'day');
      const defaultPkg = packages.find((p) => p.isActive);
      form.setFieldsValue({
        guestName: '',
        contactName: '',
        contactPhone: '',
        checkIn: defaultIn,
        checkOut: defaultOut,
        numGuests: 4,
        packageId: defaultPkg?.id,
        pricingMode: 'per_person_per_night',
        pricePerPerson: defaultPkg?.pricePerPerson ?? 0,
        status: 'confirmed',
        color: GROUP_COLORS[0].value,
        note: '',
        depositAmount: 0,
        paidAmount: 0,
        paidDate: null,
        paymentMethod: 'transfer',
        customerAddress: '',
        customerTaxId: '',
        customerBranch: '',
        diveGuests: 0,
        diveRate: 400,
        foodGuests: 0,
        foodRate: 450,
        foodNights: Math.max(1, defaultOut.diff(defaultIn, 'day')),
      });
      setExtras([]);
      setSelectedRoomIds(initial.presetRoomIds ?? []);
    }
  }, [open, initial, form, packages]);

  useEffect(() => {
    if (!checkInStr || !checkOutStr || checkOutStr <= checkInStr) return;
    const conflictingSelected = selectedRoomIds.filter((id) => conflicts.has(id));
    if (conflictingSelected.length > 0) {
      const codes = conflictingSelected
        .map((id) => rooms.find((r) => r.id === id)?.name || rooms.find((r) => r.id === id)?.code)
        .filter(Boolean)
        .join(', ');
      setSelectedRoomIds((prev) => prev.filter((id) => !conflicts.has(id)));
      message.warning(`ห้อง ${codes} ไม่ว่างในช่วงวันที่ใหม่ จึงนำออกจากรายการที่เลือกแล้ว`);
    }
  }, [checkInStr, checkOutStr, conflicts, rooms, selectedRoomIds]);

  const selectedCapacity = useMemo(
    () =>
      selectedRoomIds.reduce((sum, id) => {
        const rm = rooms.find((r) => r.id === id);
        return sum + (rm?.capacity ?? 0);
      }, 0),
    [selectedRoomIds, rooms]
  );

  const basePrice =
    pricingModeVal === 'per_person_flat'
      ? pricePerPersonVal * numGuestsVal
      : pricePerPersonVal * numGuestsVal * nights;

  const extrasTotal = useMemo(
    () => extras.reduce((s, e) => s + Number(e.qty || 0) * Number(e.unitPrice || 0), 0),
    [extras]
  );

  const grandTotal = basePrice + extrasTotal;
  const totalPaid = (depositAmountVal || 0) + (paidAmountVal || 0);
  const balanceRemaining = Math.max(0, grandTotal - totalPaid);
  const internalCost =
    (diveGuestsVal || 0) * (diveRateVal || 400) +
    (foodGuestsVal || 0) * (foodRateVal || 450) * (foodNightsVal || 0);

  const groupedRooms = useMemo(() => {
    const map = new Map<string, Room[]>();
    const list = showUnavailable
      ? rooms.filter((r) => r.isActive && r.isSellable)
      : availableRooms;
    for (const r of list) {
      const key = `ฝั่ง${r.building} ชั้น ${r.floor}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(r);
    }
    return Array.from(map.entries());
  }, [rooms, availableRooms, showUnavailable]);

  const handleToggleRoom = (roomId: number) => {
    setSelectedRoomIds((prev) =>
      prev.includes(roomId) ? prev.filter((id) => id !== roomId) : [...prev, roomId]
    );
  };

  const handleAddExtra = (preset?: string) => {
    setExtras((prev) => [...prev, { description: preset || '', qty: 1, unitPrice: 0 }]);
  };

  const handleMarkFullyPaid = () => {
    const remainingAfterDeposit = Math.max(0, grandTotal - (depositAmountVal || 0));
    form.setFieldsValue({
      paidAmount: remainingAfterDeposit,
      paidDate: dayjs(),
      status: 'confirmed',
    });
    message.info('เติมยอดชำระส่วนที่เหลือและตั้งสถานะยืนยันแล้ว');
  };

  const handleOk = async () => {
    setServerError(null);
    try {
      const values = await form.validateFields();
      const ci = (values.checkIn as Dayjs).format('YYYY-MM-DD');
      const co = (values.checkOut as Dayjs).format('YYYY-MM-DD');

      if (co <= ci) {
        message.error('วันออกต้องอยู่หลังวันเข้าพักอย่างน้อย 1 คืน');
        return;
      }
      if (selectedRoomIds.length === 0) {
        message.error('กรุณาเลือกห้องพักอย่างน้อย 1 ห้อง');
        return;
      }

      setSubmitting(true);
      await onSubmit(
        {
          guestName: values.guestName.trim(),
          contactName: (values.contactName || '').trim(),
          contactPhone: (values.contactPhone || '').trim(),
          checkIn: ci,
          checkOut: co,
          numGuests: values.numGuests,
          packageId: values.packageId,
          status: values.status,
          color: values.color,
          note: (values.note || '').trim(),
          rooms: selectedRoomIds.map((id) => ({ roomId: id })),
          pricingMode: values.pricingMode,
          pricePerPerson: Number(values.pricePerPerson || 0),
          extras: extras.filter((e) => e.description.trim().length > 0),
          totalAmount: grandTotal,
          depositAmount: Number(values.depositAmount || 0),
          paidAmount: Number(values.paidAmount || 0),
          paidDate: values.paidDate ? (values.paidDate as Dayjs).format('YYYY-MM-DD') : null,
          paymentMethod: (values.paymentMethod as PaymentMethod) || 'transfer',
          customerAddress: (values.customerAddress || '').trim(),
          customerTaxId: (values.customerTaxId || '').trim(),
          customerBranch: (values.customerBranch || '').trim(),
          diveGuests: Number(values.diveGuests || 0),
          diveRate: Number(values.diveRate || 400),
          foodGuests: Number(values.foodGuests || 0),
          foodRate: Number(values.foodRate || 450),
          foodNights: Number(values.foodNights || 0),
          internalCost,
        },
        editId
      );
      onClose();
    } catch (err) {
      if (err instanceof Error && err.message) {
        setServerError(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    initial?.mode === 'edit'
      ? `แก้ไขการจอง ${initial.booking?.bookingNo}`
      : initial?.mode === 'duplicate'
        ? 'คัดลอกการจองเดิมเป็นการจองใหม่'
        : 'บันทึกการจองใหม่';

  return (
    <Modal
      title={title}
      open={open}
      onCancel={onClose}
      onOk={handleOk}
      confirmLoading={submitting}
      width={780}
      okText={initial?.mode === 'edit' ? 'บันทึกการแก้ไข' : 'บันทึกการจอง'}
      cancelText="ยกเลิก"
      destroyOnHidden
    >
      {serverError && (
        <Alert type="error" showIcon message={serverError} style={{ marginTop: 8, marginBottom: 8 }} />
      )}

      <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
        <Row gutter={12}>
          <Col xs={24} sm={10}>
            <Form.Item
              name="guestName"
              label="ชื่อลูกค้า / กลุ่ม"
              rules={[{ required: true, message: 'กรุณาระบุชื่อลูกค้าหรือกลุ่ม' }]}
            >
              <Input placeholder="เช่น คุณสมชาย, โรงเรียน ABC" maxLength={200} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={7}>
            <Form.Item name="contactName" label="ชื่อผู้ติดต่อ">
              <Input placeholder="เช่น ครูสมศรี" />
            </Form.Item>
          </Col>
          <Col xs={12} sm={7}>
            <Form.Item
              name="contactPhone"
              label="เบอร์โทร"
              rules={[{ pattern: /^[0-9-\s]{9,13}$/, message: 'รูปแบบเบอร์โทรไม่ถูกต้อง' }]}
            >
              <Input placeholder="081-234-5678" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={12} align="bottom">
          <Col xs={12} sm={7}>
            <Form.Item
              name="checkIn"
              label="เช็กอิน (Check-in)"
              rules={[{ required: true, message: 'ระบุวันเข้าพัก' }]}
            >
              <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={7}>
            <Form.Item
              name="checkOut"
              label="เช็กเอาต์ (Check-out)"
              rules={[{ required: true, message: 'ระบุวันออก' }]}
            >
              <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={5}>
            <Form.Item
              name="numGuests"
              label="จำนวนคน"
              rules={[{ required: true, message: 'ระบุจำนวนคน' }]}
            >
              <InputNumber min={1} max={500} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={5}>
            <div style={{ marginBottom: 24 }}>
              <Tag color={nights > 0 ? 'cyan' : 'error'} style={{ fontSize: 13, padding: '4px 10px' }}>
                {nights > 0 ? `${nights} คืน` : 'วันไม่ถูกต้อง'}
              </Tag>
            </div>
          </Col>
        </Row>

        {/* Room Picker */}
        <div
          style={{
            padding: 12,
            borderRadius: 10,
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            marginBottom: 14,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
              marginBottom: 8,
            }}
          >
            <Space>
              <Text strong>เลือกห้องพัก ({selectedRoomIds.length} ห้อง)</Text>
              <Tag color="blue">รองรับรวม {selectedCapacity} คน</Tag>
              {selectedRoomIds.length > 0 && selectedCapacity < numGuestsVal && (
                <Tag icon={<WarningOutlined />} color="warning">
                  น้อยกว่าจำนวนคน ({numGuestsVal})
                </Tag>
              )}
            </Space>
            <Checkbox
              checked={showUnavailable}
              onChange={(e) => setShowUnavailable(e.target.checked)}
            >
              แสดงห้องที่ไม่ว่างด้วย
            </Checkbox>
          </div>

          {groupedRooms.length === 0 ? (
            <Text type="secondary">ไม่มีห้องว่างในช่วงวันที่เลือก</Text>
          ) : (
            <Space direction="vertical" size={8} style={{ width: '100%' }}>
              {groupedRooms.map(([groupLabel, rms]) => (
                <div key={groupLabel}>
                  <div style={{ fontSize: 11, color: '#64748b', marginBottom: 4 }}>
                    {groupLabel}
                  </div>
                  <Space wrap size={[6, 6]}>
                    {rms.map((r) => {
                      const conflictMsg = conflicts.get(r.id);
                      const isSelected = selectedRoomIds.includes(r.id);
                      const btn = (
                        <Button
                          key={r.id}
                          size="small"
                          type={isSelected ? 'primary' : 'default'}
                          disabled={Boolean(conflictMsg)}
                          onClick={() => handleToggleRoom(r.id)}
                          style={{
                            textDecoration: conflictMsg ? 'line-through' : undefined,
                          }}
                        >
                          {r.name || r.code} ({r.capacity} คน)
                        </Button>
                      );
                      return conflictMsg ? (
                        <Tooltip key={r.id} title={conflictMsg}>
                          {btn}
                        </Tooltip>
                      ) : (
                        btn
                      );
                    })}
                  </Space>
                </div>
              ))}
            </Space>
          )}
        </div>

        {/* Pricing & Package */}
        <Row gutter={12}>
          <Col xs={24} sm={10}>
            <Form.Item
              name="packageId"
              label="แพ็กเกจ (Package)"
              rules={[{ required: true, message: 'เลือกแพ็กเกจ' }]}
            >
              <Select
                options={packages
                  .filter((p) => p.isActive || p.id === initial?.booking?.packageId)
                  .map((p) => ({
                    value: p.id,
                    label: `${p.name} (฿${p.pricePerPerson.toLocaleString()})`,
                  }))}
                onChange={(pkgId) => {
                  const p = packages.find((item) => item.id === pkgId);
                  if (p) form.setFieldValue('pricePerPerson', p.pricePerPerson);
                }}
              />
            </Form.Item>
          </Col>
          <Col xs={12} sm={7}>
            <Form.Item name="pricingMode" label="วิธีคิดราคาฐาน">
              <Select
                options={[
                  { value: 'per_person_per_night', label: 'ต่อคน × คืน' },
                  { value: 'per_person_flat', label: 'เหมาต่อคน (ไม่คูณคืน)' },
                ]}
              />
            </Form.Item>
          </Col>
          <Col xs={12} sm={7}>
            <Form.Item name="pricePerPerson" label="ราคาต่อท่าน (บาท)">
              <InputNumber min={0} step={50} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>

        {/* Extras */}
        <div style={{ marginBottom: 14 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 6,
              marginBottom: 6,
            }}
          >
            <Text strong style={{ fontSize: 13 }}>
              รายการเสริม / ส่วนลด (ใส่ราคาติดลบเพื่อเป็นส่วนลด)
            </Text>
            <Space wrap size={4}>
              {EXTRA_PRESETS.map((preset) => (
                <Tag
                  key={preset}
                  style={{ cursor: 'pointer', margin: 0 }}
                  onClick={() => handleAddExtra(preset)}
                >
                  + {preset}
                </Tag>
              ))}
              <Button size="small" icon={<PlusOutlined />} onClick={() => handleAddExtra('')}>
                กำหนดเอง
              </Button>
            </Space>
          </div>
          {extras.map((ex, idx) => (
            <Row key={idx} gutter={8} style={{ marginBottom: 6 }} align="middle">
              <Col xs={11}>
                <Input
                  size="small"
                  placeholder="ชื่อรายการ เช่น คาราโอเกะ, ส่วนลด"
                  value={ex.description}
                  onChange={(e) =>
                    setExtras((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, description: e.target.value } : item
                      )
                    )
                  }
                />
              </Col>
              <Col xs={4}>
                <InputNumber
                  size="small"
                  min={1}
                  placeholder="จำนวน"
                  value={ex.qty}
                  style={{ width: '100%' }}
                  onChange={(v) =>
                    setExtras((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, qty: Number(v || 1) } : item))
                    )
                  }
                />
              </Col>
              <Col xs={7}>
                <InputNumber
                  size="small"
                  placeholder="ราคาต่อหน่วย"
                  value={ex.unitPrice}
                  style={{ width: '100%' }}
                  onChange={(v) =>
                    setExtras((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, unitPrice: Number(v || 0) } : item
                      )
                    )
                  }
                />
              </Col>
              <Col xs={2}>
                <Button
                  size="small"
                  danger
                  type="text"
                  icon={<DeleteOutlined />}
                  onClick={() => setExtras((prev) => prev.filter((_, i) => i !== idx))}
                />
              </Col>
            </Row>
          ))}
        </div>

        {/* Status, Payment & Summary */}
        <div
          style={{
            padding: 12,
            borderRadius: 10,
            background: '#f0fdfa',
            border: '1px solid #ccfbf1',
            marginBottom: 14,
          }}
        >
          <Row gutter={12} align="middle">
            <Col xs={24} sm={14}>
              <div style={{ fontSize: 13 }}>
                ยอดฐาน: <strong>฿{basePrice.toLocaleString()}</strong> · รายการเสริม:{' '}
                <strong>฿{extrasTotal.toLocaleString()}</strong>
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#0f766e' }}>
                ยอดรวมสุทธิ: ฿{grandTotal.toLocaleString()} · คงเหลือ: ฿{balanceRemaining.toLocaleString()}
              </div>
            </Col>
            <Col xs={24} sm={10} style={{ textAlign: 'right' }}>
              <Button
                size="small"
                type="primary"
                icon={<CheckCircleOutlined />}
                onClick={handleMarkFullyPaid}
                disabled={grandTotal <= 0}
              >
                ลูกค้าจ่ายครบแล้ว
              </Button>
            </Col>
          </Row>

          <Divider style={{ margin: '10px 0' }} />

          <Row gutter={10}>
            <Col xs={12} sm={6}>
              <Form.Item name="depositAmount" label="มัดจำ (บาท)" style={{ marginBottom: 4 }}>
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={6}>
              <Form.Item name="paidAmount" label="รับเพิ่ม/ส่วนที่เหลือ" style={{ marginBottom: 4 }}>
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={6}>
              <Form.Item name="paidDate" label="วันที่รับเงิน" style={{ marginBottom: 4 }}>
                <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={12} sm={6}>
              <Form.Item name="paymentMethod" label="วิธีชำระเงิน" style={{ marginBottom: 4 }}>
                <Select
                  options={[
                    { value: 'transfer', label: 'โอนเงินเข้าบัญชี' },
                    { value: 'cash', label: 'เงินสด' },
                    { value: 'card', label: 'บัตรเครดิต' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>
        </div>

        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item name="status" label="สถานะการจอง">
              <Radio.Group>
                <Radio value="confirmed">ยืนยันแล้ว</Radio>
                <Radio value="tentative">รอโอนมัดจำ / รอยืนยัน</Radio>
              </Radio.Group>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="color" label="สีประจำกลุ่มบนปฏิทิน">
              <Space wrap size={6}>
                {GROUP_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    aria-label={c.label}
                    onClick={() => form.setFieldValue('color', c.value)}
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 6,
                      background: c.value,
                      border: colorVal === c.value ? '2px solid #0f172a' : '2px solid transparent',
                      cursor: 'pointer',
                    }}
                  />
                ))}
              </Space>
            </Form.Item>
          </Col>
        </Row>

        <Form.Item name="note" label="หมายเหตุ">
          <Input.TextArea rows={2} placeholder="เช่น ขอเตียงเสริม, แพ้อาหารทะเล, เวลาเช็กอิน" />
        </Form.Item>

        <Collapse
          size="small"
          items={[
            {
              key: 'tax',
              label: 'ข้อมูลใบเสร็จนามบริษัท / ใบกำกับ (ถ้ามี)',
              children: (
                <Row gutter={12}>
                  <Col xs={24}>
                    <Form.Item name="customerAddress" label="ที่อยู่ลูกค้า / บริษัท">
                      <Input.TextArea rows={2} placeholder="ที่อยู่สำหรับแสดงบนเอกสาร" />
                    </Form.Item>
                  </Col>
                  <Col xs={12}>
                    <Form.Item name="customerTaxId" label="เลขประจำตัวผู้เสียภาษี">
                      <Input placeholder="เช่น 0105560000000" />
                    </Form.Item>
                  </Col>
                  <Col xs={12}>
                    <Form.Item name="customerBranch" label="สาขา">
                      <Input placeholder="เช่น สำนักงานใหญ่" />
                    </Form.Item>
                  </Col>
                </Row>
              ),
            },
            {
              key: 'cost',
              label: `ต้นทุนภายใน (ดำน้ำ + อาหาร — ไม่แสดงในเอกสารลูกค้า) · รวม ฿${internalCost.toLocaleString()}`,
              children: (
                <Row gutter={10}>
                  <Col xs={12} sm={5}>
                    <Form.Item name="diveGuests" label="ดำน้ำ (คน)">
                      <InputNumber min={0} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col xs={12} sm={5}>
                    <Form.Item name="diveRate" label="บาท/คน">
                      <InputNumber min={0} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col xs={8} sm={5}>
                    <Form.Item name="foodGuests" label="อาหาร (คน)">
                      <InputNumber min={0} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col xs={8} sm={5}>
                    <Form.Item name="foodRate" label="บาท/คน/คืน">
                      <InputNumber min={0} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col xs={8} sm={4}>
                    <Form.Item name="foodNights" label="จำนวนคืน">
                      <InputNumber min={0} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                </Row>
              ),
            },
          ]}
        />
      </Form>
    </Modal>
  );
};
