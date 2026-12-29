import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Checkbox,
  Col,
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
import { CheckCircleOutlined, WarningOutlined } from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { Booking, PackageItem, Room, RoomBlock } from '../types';
import { GROUP_COLORS } from '../data/mockData';
import { calcNights, getAvailableRoomsForRange } from '../utils/bookingUtils';

const { Text } = Typography;

export interface BookingFormInitial {
  mode: 'create' | 'edit' | 'duplicate';
  booking?: Booking;
  presetCheckIn?: string;
  presetCheckOut?: string;
  presetRoomIds?: number[];
}

interface BookingFormModalProps {
  open: boolean;
  initial: BookingFormInitial | null;
  onClose: () => void;
  rooms: Room[];
  packages: PackageItem[];
  bookings: Booking[];
  roomBlocks: RoomBlock[];
  onSubmit: (
    data: Omit<Booking, 'id' | 'bookingNo' | 'createdBy' | 'createdAt'>,
    editId?: number
  ) => void;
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
  const [showUnavailable, setShowUnavailable] = useState(false);

  const checkInVal: Dayjs | undefined = Form.useWatch('checkIn', form);
  const checkOutVal: Dayjs | undefined = Form.useWatch('checkOut', form);
  const numGuestsVal: number = Form.useWatch('numGuests', form) || 0;
  const packageIdVal: number | undefined = Form.useWatch('packageId', form);
  const colorVal: string = Form.useWatch('color', form) || '#2563EB';

  const checkInStr = checkInVal ? checkInVal.format('YYYY-MM-DD') : '';
  const checkOutStr = checkOutVal ? checkOutVal.format('YYYY-MM-DD') : '';
  const nights = checkInStr && checkOutStr ? calcNights(checkInStr, checkOutStr) : 0;

  const editId = initial?.mode === 'edit' ? initial.booking?.id : undefined;

  const { available: availableRooms, conflicts } = useMemo(
    () =>
      getAvailableRoomsForRange(
        rooms,
        bookings,
        roomBlocks,
        checkInStr,
        checkOutStr,
        editId
      ),
    [rooms, bookings, roomBlocks, checkInStr, checkOutStr, editId]
  );

  // Initialize form when modal opens
  useEffect(() => {
    if (!open || !initial) return;

    if (initial.mode === 'edit' && initial.booking) {
      const b = initial.booking;
      form.setFieldsValue({
        guestName: b.guestName,
        contactName: b.contactName,
        contactPhone: b.contactPhone,
        checkIn: dayjs(b.checkIn),
        checkOut: dayjs(b.checkOut),
        numGuests: b.numGuests,
        packageId: b.packageId,
        status: b.status === 'cancelled' ? 'confirmed' : b.status,
        color: b.color,
        note: b.note || '',
      });
      setSelectedRoomIds(b.rooms.map((r) => r.roomId));
    } else if (initial.mode === 'duplicate' && initial.booking) {
      const b = initial.booking;
      const defaultIn = dayjs().add(1, 'day');
      const dur = Math.max(1, calcNights(b.checkIn, b.checkOut));
      form.setFieldsValue({
        guestName: `${b.guestName} (สำเนา)`,
        contactName: b.contactName,
        contactPhone: b.contactPhone,
        checkIn: defaultIn,
        checkOut: defaultIn.add(dur, 'day'),
        numGuests: b.numGuests,
        packageId: b.packageId,
        status: 'confirmed',
        color: b.color,
        note: b.note || '',
      });
      setSelectedRoomIds([]);
    } else {
      const defaultIn = initial.presetCheckIn ? dayjs(initial.presetCheckIn) : dayjs();
      const defaultOut = initial.presetCheckOut
        ? dayjs(initial.presetCheckOut)
        : defaultIn.add(2, 'day');
      form.setFieldsValue({
        guestName: '',
        contactName: '',
        contactPhone: '',
        checkIn: defaultIn,
        checkOut: defaultOut,
        numGuests: 4,
        packageId: packages.find((p) => p.isActive)?.id,
        status: 'confirmed',
        color: GROUP_COLORS[0].value,
        note: '',
      });
      setSelectedRoomIds(initial.presetRoomIds ?? []);
    }
  }, [open, initial, form, packages]);

  // If date changes and any previously selected room is now conflicting, warn & deselect
  useEffect(() => {
    if (!checkInStr || !checkOutStr || checkOutStr <= checkInStr) return;
    const conflictingSelected = selectedRoomIds.filter((id) => conflicts.has(id));
    if (conflictingSelected.length > 0) {
      const codes = conflictingSelected
        .map((id) => rooms.find((r) => r.id === id)?.code)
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

  const selectedPackage = packages.find((p) => p.id === packageIdVal);
  const estimatedPrice = (selectedPackage?.pricePerPerson ?? 0) * numGuestsVal * nights;

  const groupedRooms = useMemo(() => {
    const map = new Map<string, Room[]>();
    const list = showUnavailable ? rooms.filter((r) => r.isActive) : availableRooms;
    for (const r of list) {
      const key = `อาคาร ${r.building} ชั้น ${r.floor}`;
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

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      const ci = (values.checkIn as Dayjs).format('YYYY-MM-DD');
      const co = (values.checkOut as Dayjs).format('YYYY-MM-DD');

      if (co <= ci) {
        message.error('วันออกต้องอยู่หลังวันเข้าพักอย่างน้อย 1 คืน (AT-09)');
        return;
      }
      if (selectedRoomIds.length === 0) {
        message.error('กรุณาเลือกห้องพักอย่างน้อย 1 ห้อง (BR-05)');
        return;
      }

      // Final double-booking verification before submit
      const { conflicts: latestConflicts } = getAvailableRoomsForRange(
        rooms,
        bookings,
        roomBlocks,
        ci,
        co,
        editId
      );
      const blockedNow = selectedRoomIds.filter((id) => latestConflicts.has(id));
      if (blockedNow.length > 0) {
        message.error('พบห้องที่ถูกจองซ้อนในช่วงวันที่เลือก กรุณาเลือกห้องใหม่');
        return;
      }

      onSubmit(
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
        },
        editId
      );
      onClose();
    } catch {
      // Validation errors displayed by AntD Form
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
      width={720}
      okText={initial?.mode === 'edit' ? 'บันทึกการแก้ไข' : 'บันทึกการจอง'}
      cancelText="ยกเลิก"
      destroyOnHidden
    >
      <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item
              name="guestName"
              label="ชื่อคน / กลุ่ม"
              rules={[{ required: true, message: 'กรุณาระบุชื่อคนหรือกลุ่ม' }]}
            >
              <Input placeholder="เช่น โรงเรียน ABC, บริษัท XYZ" maxLength={200} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={6}>
            <Form.Item name="contactName" label="ชื่อผู้ติดต่อ">
              <Input placeholder="เช่น ครูสมศรี" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={6}>
            <Form.Item
              name="contactPhone"
              label="เบอร์โทร"
              rules={[
                {
                  pattern: /^[0-9-\s]{9,13}$/,
                  message: 'รูปแบบเบอร์โทรไม่ถูกต้อง',
                },
              ]}
            >
              <Input placeholder="081-234-5678" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={12} align="bottom">
          <Col xs={12} sm={7}>
            <Form.Item
              name="checkIn"
              label="วันเข้าพัก (Check-in)"
              rules={[{ required: true, message: 'ระบุวันเข้าพัก' }]}
            >
              <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={7}>
            <Form.Item
              name="checkOut"
              label="วันออก (Check-out)"
              rules={[
                { required: true, message: 'ระบุวันออก' },
                ({ getFieldValue }) => ({
                  validator(_, value: Dayjs) {
                    const ci: Dayjs | undefined = getFieldValue('checkIn');
                    if (!value || !ci || value.isAfter(ci, 'day')) {
                      return Promise.resolve();
                    }
                    return Promise.reject(new Error('วันออกต้องอยู่หลังวันเข้า'));
                  },
                }),
              ]}
            >
              <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={4}>
            <Form.Item label="จำนวนคืน">
              <Tag color={nights > 0 ? 'cyan' : 'error'} style={{ padding: '4px 10px', fontSize: 13 }}>
                {nights > 0 ? `${nights} คืน` : 'ไม่ถูกต้อง'}
              </Tag>
            </Form.Item>
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item
              name="numGuests"
              label="จำนวนผู้เข้าพัก (คน)"
              rules={[{ required: true, message: 'ระบุจำนวนคน' }]}
            >
              <InputNumber min={1} max={300} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item
              name="packageId"
              label="Package"
              rules={[{ required: true, message: 'กรุณาเลือก Package' }]}
            >
              <Select
                options={packages
                  .filter((p) => p.isActive)
                  .map((p) => ({
                    value: p.id,
                    label: `${p.name} (฿${p.pricePerPerson.toLocaleString()}/คน/คืน)`,
                  }))}
              />
            </Form.Item>
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item name="status" label="สถานะการจอง" rules={[{ required: true }]}>
              <Radio.Group optionType="button" buttonStyle="solid" size="middle">
                <Radio.Button value="confirmed">ยืนยัน</Radio.Button>
                <Radio.Button value="tentative">รอยืนยัน</Radio.Button>
              </Radio.Group>
            </Form.Item>
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item name="color" label="สีประจำกลุ่ม">
              <Select
                options={GROUP_COLORS.map((c) => ({
                  value: c.value,
                  label: (
                    <Space size={6}>
                      <span
                        style={{
                          display: 'inline-block',
                          width: 12,
                          height: 12,
                          borderRadius: 3,
                          backgroundColor: c.value,
                        }}
                      />
                      <span>{c.label}</span>
                    </Space>
                  ),
                }))}
              />
            </Form.Item>
          </Col>
        </Row>

        <Divider style={{ margin: '8px 0 12px' }} />

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 8,
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <Space>
            <Text strong>
              เลือกห้องพัก (ว่างตลอดช่วงวันที่: {availableRooms.length} ห้อง)
            </Text>
            <Tag color="blue">เลือกแล้ว {selectedRoomIds.length} ห้อง</Tag>
          </Space>
          <Checkbox
            checked={showUnavailable}
            onChange={(e) => setShowUnavailable(e.target.checked)}
          >
            แสดงห้องที่ไม่ว่างด้วย
          </Checkbox>
        </div>

        <div
          style={{
            maxHeight: 200,
            overflowY: 'auto',
            border: '1px solid #e5eceb',
            borderRadius: 8,
            padding: 12,
            background: '#fafcfc',
          }}
        >
          {nights <= 0 ? (
            <Text type="secondary">กรุณาระบุวันเข้าพักและวันออกให้ถูกต้องเพื่อตรวจสอบห้องว่าง</Text>
          ) : groupedRooms.length === 0 ? (
            <Alert type="warning" message="ไม่มีห้องว่างตลอดช่วงวันที่ที่เลือก" />
          ) : (
            groupedRooms.map(([groupTitle, grpRooms]) => (
              <div key={groupTitle} style={{ marginBottom: 10 }}>
                <Text type="secondary" style={{ fontSize: 12, fontWeight: 600 }}>
                  {groupTitle}
                </Text>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                  {grpRooms.map((r) => {
                    const conflict = conflicts.get(r.id);
                    const checked = selectedRoomIds.includes(r.id);
                    const btn = (
                      <button
                        key={r.id}
                        type="button"
                        disabled={Boolean(conflict)}
                        onClick={() => handleToggleRoom(r.id)}
                        style={{
                          padding: '6px 10px',
                          borderRadius: 8,
                          border: checked
                            ? `2px solid ${colorVal}`
                            : '1px solid #d9e2e1',
                          background: conflict
                            ? '#f1f5f9'
                            : checked
                              ? '#f0fdfa'
                              : '#fff',
                          color: conflict ? '#94a3b8' : '#142423',
                          cursor: conflict ? 'not-allowed' : 'pointer',
                          fontSize: 12,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          fontFamily: 'inherit',
                        }}
                      >
                        <Checkbox checked={checked} disabled={Boolean(conflict)} style={{ pointerEvents: 'none' }} />
                        <span>
                          <strong>{r.code}</strong> ({r.capacity} คน · {r.roomType})
                        </span>
                      </button>
                    );
                    return conflict ? (
                      <Tooltip key={r.id} title={`ไม่ว่าง: ${conflict}`}>
                        {btn}
                      </Tooltip>
                    ) : (
                      btn
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Capacity & Price Bar */}
        <div
          style={{
            marginTop: 12,
            padding: '10px 14px',
            borderRadius: 8,
            background: selectedCapacity < numGuestsVal && selectedRoomIds.length > 0 ? '#fffbeb' : '#f0fdfa',
            border:
              selectedCapacity < numGuestsVal && selectedRoomIds.length > 0
                ? '1px solid #fde68a'
                : '1px solid #ccfbf1',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <Space>
            {selectedRoomIds.length === 0 ? (
              <WarningOutlined style={{ color: '#64748b' }} />
            ) : selectedCapacity < numGuestsVal ? (
              <WarningOutlined style={{ color: '#d97706' }} />
            ) : (
              <CheckCircleOutlined style={{ color: '#0f766e' }} />
            )}
            <Text strong>
              ความจุที่เลือก: {selectedCapacity} / {numGuestsVal} คน
            </Text>
            {selectedCapacity < numGuestsVal && selectedRoomIds.length > 0 && (
              <Text type="warning" style={{ fontSize: 12 }}>
                (ยังขาด {numGuestsVal - selectedCapacity} ที่ — บันทึกได้แต่ควรเตรียมเตียงเสริม)
              </Text>
            )}
          </Space>
          <div>
            <Text type="secondary" style={{ fontSize: 12, marginRight: 6 }}>
              ราคาประมาณ:
            </Text>
            <Text strong style={{ color: '#0f766e', fontSize: 15 }}>
              ฿{estimatedPrice.toLocaleString()} บาท
            </Text>
          </div>
        </div>

        <Form.Item name="note" label="หมายเหตุ" style={{ marginTop: 12, marginBottom: 0 }}>
          <Input.TextArea
            rows={2}
            placeholder="เช่น แพ้อาหารทะเล, ขอเตียงเสริม, เวลาเข้าพักพิเศษ"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};
