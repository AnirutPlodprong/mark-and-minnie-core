import React, { useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Col,
  DatePicker,
  Divider,
  Empty,
  Row,
  Segmented,
  Space,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import {
  HomeOutlined,
  LeftOutlined,
  PlusOutlined,
  RightOutlined,
  ToolOutlined,
  UserOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { Booking, Room, RoomBlock, RoomDayStatus, UserRole } from '../types';
import {
  formatThaiDayShort,
  formatThaiFullDate,
  formatThaiMonthYear,
  getRoomStatusOnDate,
} from '../utils/bookingUtils';

const { Text, Title } = Typography;

const WEEKDAYS = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'];

interface RoomMapViewProps {
  rooms: Room[];
  bookings: Booking[];
  roomBlocks: RoomBlock[];
  role: UserRole;
  onSelectBooking: (booking: Booking) => void;
  onCreateBookingForRoom: (roomId: number, dateStr: string) => void;
}

const STATUS_STYLE: Record<
  RoomDayStatus,
  { bg: string; border: string; badge: string; label: string; textColor: string }
> = {
  available: {
    bg: '#ecfdf5',
    border: '#6ee7b7',
    badge: '#10b981',
    label: 'ว่าง',
    textColor: '#065f46',
  },
  confirmed: {
    bg: '#fef2f2',
    border: '#fca5a5',
    badge: '#ef4444',
    label: 'มีผู้เข้าพัก',
    textColor: '#991b1b',
  },
  tentative: {
    bg: '#fffbeb',
    border: '#fcd34d',
    badge: '#f59e0b',
    label: 'รอยืนยัน',
    textColor: '#92400e',
  },
  blocked: {
    bg: '#f1f5f9',
    border: '#cbd5e1',
    badge: '#64748b',
    label: 'ปิดปรับปรุง',
    textColor: '#475569',
  },
  inactive: {
    bg: '#f1f5f9',
    border: '#cbd5e1',
    badge: '#94a3b8',
    label: 'ปิดใช้งาน',
    textColor: '#64748b',
  },
};

export const RoomMapView: React.FC<RoomMapViewProps> = ({
  rooms,
  bookings,
  roomBlocks,
  role,
  onSelectBooking,
  onCreateBookingForRoom,
}) => {
  const todayStr = dayjs().format('YYYY-MM-DD');
  const [building, setBuilding] = useState<'A' | 'B'>('A');
  const [floor, setFloor] = useState<1 | 2>(1);
  const [statusDate, setStatusDate] = useState<Dayjs>(dayjs());
  const [selectedRoomId, setSelectedRoomId] = useState<number>(rooms[0]?.id ?? 1);
  const [miniMonth, setMiniMonth] = useState<Dayjs>(dayjs().startOf('month'));

  const statusDateStr = statusDate.format('YYYY-MM-DD');

  const floorRooms = useMemo(
    () =>
      rooms
        .filter((r) => r.building === building && r.floor === floor)
        .sort((a, b) => a.order - b.order),
    [rooms, building, floor]
  );

  const northRooms = floorRooms.filter((r) => r.wing === 'north');
  const southRooms = floorRooms.filter((r) => r.wing === 'south');

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) ?? floorRooms[0];

  // Mini calendar days for selected room
  const miniDays = useMemo(() => {
    const first = miniMonth.startOf('month');
    const offset = (first.day() + 6) % 7;
    const start = first.subtract(offset, 'day');
    return Array.from({ length: 42 }, (_, i) => start.add(i, 'day'));
  }, [miniMonth]);

  // Bookings for selected room (upcoming vs past)
  const roomBookings = useMemo(() => {
    if (!selectedRoom) return { upcoming: [], past: [] };
    const list = bookings
      .filter(
        (b) => b.status !== 'cancelled' && b.rooms.some((r) => r.roomId === selectedRoom.id)
      )
      .sort((a, b) => a.checkIn.localeCompare(b.checkIn));

    return {
      upcoming: list.filter((b) => b.checkOut > todayStr),
      past: list.filter((b) => b.checkOut <= todayStr).reverse(),
    };
  }, [bookings, selectedRoom, todayStr]);

  const renderRoomTile = (room: Room) => {
    const info = getRoomStatusOnDate(room, statusDateStr, bookings, roomBlocks);
    const style = STATUS_STYLE[info.status];
    const isSelected = selectedRoom?.id === room.id;

    const tooltipContent = info.booking
      ? `${room.code}: ${info.booking.guestName} (${info.booking.numGuests} คน) · ${formatThaiDayShort(info.booking.checkIn)}–${formatThaiDayShort(info.booking.checkOut)}`
      : info.block
        ? `${room.code}: ปิดปรับปรุง (${info.block.reason})`
        : `${room.code}: ว่าง (${room.roomType} · รองรับ ${room.capacity} คน)`;

    return (
      <Tooltip key={room.id} title={tooltipContent}>
        <button
          type="button"
          onClick={() => setSelectedRoomId(room.id)}
          className={`mm-room-tile ${isSelected ? 'is-selected' : ''}`}
          style={{
            backgroundColor: style.bg,
            borderColor: style.border,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <Text strong style={{ fontSize: 15, color: '#142423' }}>
              {room.code}
            </Text>
            <Badge color={info.booking?.color || style.badge} />
          </div>
          <Text style={{ fontSize: 11, color: '#475569' }}>
            {room.roomType} · {room.capacity} คน
          </Text>
          <div
            style={{
              marginTop: 4,
              fontSize: 11,
              fontWeight: 600,
              color: style.textColor,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              width: '100%',
            }}
          >
            {info.booking ? (
              info.booking.guestName
            ) : info.block ? (
              <>
                <ToolOutlined /> ปิดปรับปรุง
              </>
            ) : (
              style.label
            )}
          </div>
        </button>
      </Tooltip>
    );
  };

  return (
    <Row gutter={[16, 16]}>
      {/* Left: Floor Plan */}
      <Col xs={24} lg={15} xl={16}>
        <Card
          styles={{ body: { padding: 16 } }}
          style={{ borderRadius: 12, borderColor: '#e5eceb' }}
        >
          {/* Controls */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              marginBottom: 16,
            }}
          >
            <Space wrap size={10}>
              <Segmented
                value={building}
                onChange={(v) => setBuilding(v as 'A' | 'B')}
                options={[
                  { label: 'อาคาร A (หลัก)', value: 'A' },
                  { label: 'อาคาร B (วิลล่า/ริมสระ)', value: 'B' },
                ]}
              />
              <Segmented
                value={floor}
                onChange={(v) => setFloor(v as 1 | 2)}
                options={[
                  { label: 'ชั้น 1', value: 1 },
                  { label: 'ชั้น 2', value: 2 },
                ]}
              />
            </Space>

            <Space>
              <Text type="secondary" style={{ fontSize: 13 }}>
                สถานะ ณ วันที่:
              </Text>
              <DatePicker
                value={statusDate}
                onChange={(d) => d && setStatusDate(d)}
                format="DD/MM/YYYY"
                allowClear={false}
              />
            </Space>
          </div>

          {/* Floor Plan Area */}
          <div
            style={{
              background: '#fafcfc',
              border: '1px solid #e5eceb',
              borderRadius: 12,
              padding: 16,
            }}
          >
            <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between' }}>
              <Text strong style={{ color: '#0f766e' }}>
                <HomeOutlined /> ผังห้อง อาคาร {building} ชั้น {floor}
              </Text>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {formatThaiFullDate(statusDateStr)}
              </Text>
            </div>

            <Text type="secondary" style={{ fontSize: 11, display: 'block', marginBottom: 6 }}>
              ฝั่งทิศเหนือ (วิวสวน / ริมสระ)
            </Text>
            <div className="mm-room-grid">{northRooms.map(renderRoomTile)}</div>

            <div className="mm-corridor">══════════ ทางเดินกลาง (Corridor) ══════════</div>

            <Text type="secondary" style={{ fontSize: 11, display: 'block', marginBottom: 6 }}>
              ฝั่งทิศใต้
            </Text>
            <div className="mm-room-grid">{southRooms.map(renderRoomTile)}</div>
          </div>

          {/* Legend */}
          <div
            style={{
              marginTop: 14,
              display: 'flex',
              flexWrap: 'wrap',
              gap: 16,
              fontSize: 12,
              color: '#475569',
            }}
          >
            <span>
              <Badge color="#10b981" /> ว่าง
            </span>
            <span>
              <Badge color="#ef4444" /> มีผู้เข้าพัก (ยืนยันแล้ว)
            </span>
            <span>
              <Badge color="#f59e0b" /> รอยืนยัน
            </span>
            <span>
              <Badge color="#64748b" /> ปิดปรับปรุง / ปิดใช้งาน
            </span>
          </div>
        </Card>
      </Col>

      {/* Right: Selected Room Details & Mini Calendar */}
      <Col xs={24} lg={9} xl={8}>
        <Card
          styles={{ body: { padding: 16 } }}
          style={{ borderRadius: 12, borderColor: '#e5eceb' }}
        >
          {!selectedRoom ? (
            <Empty description="คลิกเลือกห้องบนผังเพื่อดูรายละเอียด" />
          ) : (
            <div className="mm-side-scroll">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <Title level={4} style={{ margin: 0 }}>
                    ห้อง {selectedRoom.code}
                  </Title>
                  <Text type="secondary" style={{ fontSize: 13 }}>
                    {selectedRoom.name} · {selectedRoom.roomType}
                  </Text>
                </div>
                {role === 'admin' && selectedRoom.isActive && (
                  <Button
                    type="primary"
                    size="small"
                    icon={<PlusOutlined />}
                    onClick={() => onCreateBookingForRoom(selectedRoom.id, statusDateStr)}
                  >
                    จองห้องนี้
                  </Button>
                )}
              </div>

              <Space style={{ marginTop: 8 }}>
                <Tag color="cyan">อาคาร {selectedRoom.building} ชั้น {selectedRoom.floor}</Tag>
                <Tag icon={<UserOutlined />}>รองรับ {selectedRoom.capacity} คน</Tag>
              </Space>

              <Divider style={{ margin: '12px 0' }} />

              {/* Mini Calendar for this room */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 8,
                }}
              >
                <Button
                  size="small"
                  icon={<LeftOutlined />}
                  onClick={() => setMiniMonth((m) => m.subtract(1, 'month'))}
                  aria-label="เดือนก่อนหน้า"
                />
                <Text strong>{formatThaiMonthYear(miniMonth)}</Text>
                <Button
                  size="small"
                  icon={<RightOutlined />}
                  onClick={() => setMiniMonth((m) => m.add(1, 'month'))}
                  aria-label="เดือนถัดไป"
                />
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, 1fr)',
                  gap: 4,
                  textAlign: 'center',
                  marginBottom: 4,
                }}
              >
                {WEEKDAYS.map((w) => (
                  <span key={w} style={{ fontSize: 11, fontWeight: 600, color: '#64748b' }}>
                    {w}
                  </span>
                ))}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, 1fr)',
                  gap: 4,
                }}
              >
                {miniDays.map((dayObj) => {
                  const dateStr = dayObj.format('YYYY-MM-DD');
                  const inMonth = dayObj.month() === miniMonth.month();
                  const info = getRoomStatusOnDate(selectedRoom, dateStr, bookings, roomBlocks);
                  const isToday = dateStr === todayStr;

                  let bg = '#ffffff';
                  let color = inMonth ? '#142423' : '#cbd5e1';
                  let border = '1px solid #eef2f2';

                  if (inMonth && info.status === 'confirmed') {
                    bg = info.booking?.color || '#ef4444';
                    color = '#ffffff';
                    border = '1px solid transparent';
                  } else if (inMonth && info.status === 'tentative') {
                    bg = '#fef3c7';
                    color = '#92400e';
                    border = '1px solid #f59e0b';
                  } else if (inMonth && info.status === 'blocked') {
                    bg = '#e2e8f0';
                    color = '#475569';
                    border = '1px solid #cbd5e1';
                  }

                  const cell = (
                    <button
                      key={dateStr}
                      type="button"
                      onClick={() => {
                        if (info.booking) onSelectBooking(info.booking);
                      }}
                      style={{
                        height: 30,
                        borderRadius: 6,
                        background: bg,
                        color,
                        border: isToday ? '2px solid #0f766e' : border,
                        fontSize: 12,
                        fontWeight: isToday || info.booking ? 600 : 400,
                        cursor: info.booking ? 'pointer' : 'default',
                        fontFamily: 'inherit',
                      }}
                    >
                      {dayObj.date()}
                    </button>
                  );

                  return info.booking ? (
                    <Tooltip key={dateStr} title={`${info.booking.guestName} (${info.booking.bookingNo})`}>
                      {cell}
                    </Tooltip>
                  ) : info.block ? (
                    <Tooltip key={dateStr} title={`ปิดปรับปรุง: ${info.block.reason}`}>
                      {cell}
                    </Tooltip>
                  ) : (
                    cell
                  );
                })}
              </div>

              <Divider style={{ margin: '14px 0 10px' }} />

              {/* Upcoming Bookings */}
              <Text strong style={{ display: 'block', marginBottom: 8 }}>
                การจองที่จะมาถึง ({roomBookings.upcoming.length})
              </Text>
              {roomBookings.upcoming.length === 0 ? (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  ไม่มีการจองที่จะมาถึง
                </Text>
              ) : (
                <Space direction="vertical" size={8} style={{ width: '100%' }}>
                  {roomBookings.upcoming.map((b) => (
                    <Card
                      key={b.id}
                      size="small"
                      hoverable
                      onClick={() => onSelectBooking(b)}
                      style={{ borderLeft: `4px solid ${b.color}`, borderRadius: 8 }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text strong style={{ fontSize: 13 }}>
                          {b.guestName}
                        </Text>
                        <Tag color={b.status === 'tentative' ? 'warning' : 'success'} style={{ margin: 0 }}>
                          {b.status === 'tentative' ? 'รอยืนยัน' : 'ยืนยัน'}
                        </Tag>
                      </div>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {formatThaiDayShort(b.checkIn)} – {formatThaiDayShort(b.checkOut)} · {b.numGuests} คน
                      </Text>
                    </Card>
                  ))}
                </Space>
              )}

              {/* Past Bookings */}
              {roomBookings.past.length > 0 && (
                <>
                  <Divider style={{ margin: '12px 0 8px' }} />
                  <Text type="secondary" strong style={{ display: 'block', marginBottom: 6, fontSize: 12 }}>
                    ประวัติการจองที่ผ่านมา ({roomBookings.past.length})
                  </Text>
                  <Space direction="vertical" size={6} style={{ width: '100%' }}>
                    {roomBookings.past.map((b) => (
                      <div
                        key={b.id}
                        onClick={() => onSelectBooking(b)}
                        style={{
                          padding: '6px 10px',
                          borderRadius: 6,
                          background: '#f8fafc',
                          cursor: 'pointer',
                          fontSize: 12,
                        }}
                      >
                        <strong>{b.guestName}</strong> · {formatThaiDayShort(b.checkIn)}–{formatThaiDayShort(b.checkOut)}
                      </div>
                    ))}
                  </Space>
                </>
              )}
            </div>
          )}
        </Card>
      </Col>
    </Row>
  );
};
