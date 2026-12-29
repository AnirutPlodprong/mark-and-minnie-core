'use client';

import React, { useState } from 'react';
import {
  Alert,
  Button,
  Descriptions,
  Divider,
  Drawer,
  Input,
  Modal,
  Space,
  Tag,
  Timeline,
  Typography,
  message,
} from 'antd';
import {
  CalendarOutlined,
  CopyOutlined,
  EditOutlined,
  HistoryOutlined,
  StopOutlined,
  TeamOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { AuditLog, Booking, PackageItem, Room, UserRole } from '@/types';
import { calcNights, formatDateShort } from '@/utils/bookingUtils';

const { Text, Title } = Typography;

interface BookingDetailDrawerProps {
  booking: Booking | null;
  open: boolean;
  onClose: () => void;
  rooms: Room[];
  packages: PackageItem[];
  auditLogs: AuditLog[];
  role: UserRole;
  onEdit: (booking: Booking) => void;
  onDuplicate: (booking: Booking) => void;
  onCancelBooking: (bookingId: number, reason: string) => Promise<void>;
}

export const BookingDetailDrawer: React.FC<BookingDetailDrawerProps> = ({
  booking,
  open,
  onClose,
  rooms,
  packages,
  auditLogs,
  role,
  onEdit,
  onDuplicate,
  onCancelBooking,
}) => {
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  if (!booking) return null;

  const pkg = packages.find((p) => p.id === booking.packageId);
  const nights = calcNights(booking.checkIn, booking.checkOut);
  const bookingRooms = booking.rooms
    .map((br) => rooms.find((r) => r.id === br.roomId))
    .filter((r): r is Room => Boolean(r));
  const totalCapacity = bookingRooms.reduce((sum, r) => sum + r.capacity, 0);
  const estimatedPrice = (pkg?.pricePerPerson ?? 0) * booking.numGuests * nights;
  const relatedLogs = auditLogs.filter((l) => l.entityLabel === booking.bookingNo);

  const statusTag =
    booking.status === 'confirmed' ? (
      <Tag color="success">ยืนยันแล้ว</Tag>
    ) : booking.status === 'tentative' ? (
      <Tag color="warning">รอยืนยัน</Tag>
    ) : (
      <Tag color="default">ยกเลิกแล้ว</Tag>
    );

  const handleConfirmCancel = async () => {
    if (!cancelReason.trim()) {
      message.warning('กรุณาระบุเหตุผลการยกเลิก');
      return;
    }
    setCancelling(true);
    try {
      await onCancelBooking(booking.id, cancelReason.trim());
      setCancelReason('');
      setCancelModalOpen(false);
      message.success(`ยกเลิกการจอง ${booking.bookingNo} และคืนห้องว่างเรียบร้อยแล้ว`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'ยกเลิกการจองไม่สำเร็จ');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <>
      <Drawer
        title={
          <Space>
            <span
              style={{
                display: 'inline-block',
                width: 12,
                height: 12,
                borderRadius: 4,
                backgroundColor: booking.color,
              }}
            />
            <span>{booking.bookingNo}</span>
            {statusTag}
          </Space>
        }
        placement="right"
        width={480}
        open={open}
        onClose={() => {
          setShowHistory(false);
          onClose();
        }}
        extra={
          role === 'admin' && (
            <Space size={6}>
              {booking.status !== 'cancelled' && (
                <Button size="small" icon={<EditOutlined />} onClick={() => onEdit(booking)}>
                  แก้ไข
                </Button>
              )}
              <Button size="small" icon={<CopyOutlined />} onClick={() => onDuplicate(booking)}>
                คัดลอก
              </Button>
            </Space>
          )
        }
      >
        <Title level={4} style={{ marginTop: 0, marginBottom: 4 }}>
          {booking.guestName}
        </Title>
        <Text type="secondary">
          <UserOutlined /> ผู้ติดต่อ: {booking.contactName || '-'} · {booking.contactPhone || '-'}
        </Text>

        {booking.status === 'cancelled' && (
          <Alert
            type="error"
            showIcon
            style={{ marginTop: 14 }}
            message="การจองนี้ถูกยกเลิกแล้ว"
            description={`เหตุผล: ${booking.cancelReason || 'ไม่ระบุ'}`}
          />
        )}

        {totalCapacity < booking.numGuests && booking.status !== 'cancelled' && (
          <Alert
            type="warning"
            showIcon
            style={{ marginTop: 14 }}
            message={`ความจุห้องรวม (${totalCapacity} คน) น้อยกว่าจำนวนผู้เข้าพัก (${booking.numGuests} คน)`}
            description="อาจต้องจัดเตรียมเตียงเสริมตามข้อตกลง (BR-06)"
          />
        )}

        <Descriptions
          column={1}
          bordered
          size="small"
          style={{ marginTop: 16 }}
          styles={{ label: { width: 135, fontWeight: 500, background: '#fafafa' } }}
        >
          <Descriptions.Item label="ช่วงวันเข้าพัก">
            <Space>
              <CalendarOutlined />
              <strong>
                {formatDateShort(booking.checkIn)} – {formatDateShort(booking.checkOut)}
              </strong>
              <Tag color="cyan">{nights} คืน</Tag>
            </Space>
          </Descriptions.Item>
          <Descriptions.Item label="จำนวนผู้เข้าพัก">
            <Space>
              <TeamOutlined />
              <strong>{booking.numGuests} คน</strong>
              <Text type="secondary">(ความจุห้องรวม {totalCapacity} คน)</Text>
            </Space>
          </Descriptions.Item>
          <Descriptions.Item label="Package">
            <div>
              <strong>{pkg?.name || '-'}</strong>
              {pkg && (
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  ฿{pkg.pricePerPerson.toLocaleString()} / คน / คืน
                </div>
              )}
            </div>
          </Descriptions.Item>
          <Descriptions.Item label="ราคาประมาณการ">
            <Text strong style={{ color: '#0f766e', fontSize: 15 }}>
              ฿{estimatedPrice.toLocaleString()} บาท
            </Text>
            <div style={{ fontSize: 11, color: '#64748b' }}>
              ({booking.numGuests} คน × {nights} คืน × ฿{(pkg?.pricePerPerson ?? 0).toLocaleString()})
            </div>
          </Descriptions.Item>
          <Descriptions.Item label={`ห้องพัก (${bookingRooms.length} ห้อง)`}>
            <Space wrap size={[6, 6]}>
              {bookingRooms.map((r) => (
                <Tag key={r.id} color="blue">
                  {r.code} ({r.capacity} คน)
                </Tag>
              ))}
            </Space>
          </Descriptions.Item>
          <Descriptions.Item label="หมายเหตุ">
            {booking.note ? <Text>{booking.note}</Text> : <Text type="secondary">ไม่มีหมายเหตุ</Text>}
          </Descriptions.Item>
          <Descriptions.Item label="ผู้บันทึก">
            <Text type="secondary" style={{ fontSize: 12 }}>
              {booking.createdBy} · {booking.createdAt}
              {booking.updatedAt && (
                <>
                  <br />
                  แก้ไขล่าสุดโดย {booking.updatedBy} · {booking.updatedAt}
                </>
              )}
            </Text>
          </Descriptions.Item>
        </Descriptions>

        <Divider />

        <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
          {role === 'admin' ? (
            <Button icon={<HistoryOutlined />} onClick={() => setShowHistory((prev) => !prev)}>
              {showHistory ? 'ซ่อนประวัติ' : `ประวัติการแก้ไข (${relatedLogs.length})`}
            </Button>
          ) : (
            <span />
          )}

          {role === 'admin' && booking.status !== 'cancelled' && (
            <Button danger icon={<StopOutlined />} onClick={() => setCancelModalOpen(true)}>
              ยกเลิกการจอง
            </Button>
          )}
        </Space>

        {showHistory && role === 'admin' && (
          <div style={{ marginTop: 16 }}>
            <Title level={5} style={{ marginBottom: 12 }}>
              Audit Log รายการนี้
            </Title>
            {relatedLogs.length === 0 ? (
              <Text type="secondary">ยังไม่มีประวัติการแก้ไข</Text>
            ) : (
              <Timeline
                items={relatedLogs.map((log) => ({
                  color: log.action === 'cancel' ? 'red' : log.action === 'create' ? 'green' : 'blue',
                  children: (
                    <div>
                      <div style={{ fontSize: 12, color: '#64748b' }}>
                        {log.createdAt} · โดย <strong>{log.user}</strong>
                      </div>
                      <div style={{ fontSize: 13 }}>{log.summary}</div>
                    </div>
                  ),
                }))}
              />
            )}
          </div>
        )}
      </Drawer>

      <Modal
        title={`ยืนยันการยกเลิกการจอง ${booking.bookingNo}`}
        open={cancelModalOpen}
        onCancel={() => setCancelModalOpen(false)}
        onOk={handleConfirmCancel}
        confirmLoading={cancelling}
        okText="ยืนยันยกเลิกและคืนห้องว่าง"
        okButtonProps={{ danger: true }}
        cancelText="ปิด"
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 14 }}
          message="ห้องพักทั้งหมดในรายการนี้จะกลับเป็นว่างทันที และระบบจะเก็บประวัติไว้ (BR-04, BR-08)"
        />
        <label htmlFor="cancel-reason-input" style={{ display: 'block', marginBottom: 6, fontWeight: 500 }}>
          เหตุผลการยกเลิก *
        </label>
        <Input.TextArea
          id="cancel-reason-input"
          rows={3}
          placeholder="เช่น ลูกค้าขอเลื่อนกำหนดการ หรือยกเลิกกิจกรรม"
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
        />
      </Modal>
    </>
  );
};
