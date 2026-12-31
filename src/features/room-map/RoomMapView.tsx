'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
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
  message,
} from 'antd';
import {
  DragOutlined,
  HomeOutlined,
  LeftOutlined,
  PlusOutlined,
  RightOutlined,
  SaveOutlined,
  ToolOutlined,
  UndoOutlined,
  UserOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { Booking, Room, RoomBlock, RoomDayStatus, UserRole } from '@/types';
import {
  formatThaiDayShort,
  formatThaiFullDate,
  formatThaiMonthYear,
  getRoomStatusOnDate,
} from '@/utils';

const { Text, Title } = Typography;
const WEEKDAYS = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'];
const GRID_SNAP = 8;

interface RoomMapViewProps {
  rooms: Room[];
  bookings: Booking[];
  roomBlocks: RoomBlock[];
  role: UserRole;
  onSelectBooking: (booking: Booking) => void;
  onCreateBookingForRoom: (roomId: number, dateStr: string) => void;
  onSaveLayout: (items: Array<{ id: number; mapX: number; mapY: number; mapW: number; mapH: number }>) => Promise<void>;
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
  office: {
    bg: '#eae7e1',
    border: '#cbd5e1',
    badge: '#64748b',
    label: 'สำนักงาน (สนง.)',
    textColor: '#475569',
  },
};

interface DraftRect {
  mapX: number;
  mapY: number;
  mapW: number;
  mapH: number;
}

export const RoomMapView: React.FC<RoomMapViewProps> = ({
  rooms,
  bookings,
  roomBlocks,
  role,
  onSelectBooking,
  onCreateBookingForRoom,
  onSaveLayout,
}) => {
  const todayStr = dayjs().format('YYYY-MM-DD');

  // Dynamic buildings & floors from DB
  const buildings = useMemo(
    () => Array.from(new Set(rooms.map((r) => r.building))).sort(),
    [rooms]
  );

  const [building, setBuilding] = useState<string>(buildings[0] || '');

  useEffect(() => {
    if (buildings.length > 0 && !buildings.includes(building)) {
      setBuilding(buildings[0]);
    }
  }, [buildings, building]);

  const floors = useMemo(
    () =>
      Array.from(
        new Set(rooms.filter((r) => r.building === building).map((r) => r.floor))
      ).sort((a, b) => a - b),
    [rooms, building]
  );

  const [floor, setFloor] = useState<number>(floors[0] ?? 1);

  useEffect(() => {
    if (floors.length > 0 && !floors.includes(floor)) {
      setFloor(floors[0]);
    }
  }, [floors, floor]);

  const [statusDate, setStatusDate] = useState<Dayjs>(dayjs());
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(rooms[0]?.id ?? null);
  const [miniMonth, setMiniMonth] = useState<Dayjs>(dayjs().startOf('month'));

  // Drag & Drop Layout Edit Mode (Admin only)
  const [editMode, setEditMode] = useState(false);
  const [savingLayout, setSavingLayout] = useState(false);
  const [draftPositions, setDraftPositions] = useState<Record<number, DraftRect>>({});
  const dragRef = useRef<{
    type: 'move' | 'resize';
    roomId: number;
    startClientX: number;
    startClientY: number;
    orig: DraftRect;
  } | null>(null);
  const [activeDragRoomId, setActiveDragRoomId] = useState<number | null>(null);

  const statusDateStr = statusDate.format('YYYY-MM-DD');

  const floorRooms = useMemo(
    () =>
      rooms
        .filter((r) => r.building === building && r.floor === floor)
        .sort((a, b) => a.code.localeCompare(b.code)),
    [rooms, building, floor]
  );

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) ?? floorRooms[0] ?? null;

  const getRect = (room: Room): DraftRect => {
    return (
      draftPositions[room.id] ?? {
        mapX: room.mapX,
        mapY: room.mapY,
        mapW: room.mapW,
        mapH: room.mapH,
      }
    );
  };

  // Compute dynamic canvas size to fit all rooms comfortably
  const canvasSize = useMemo(() => {
    let maxW = 860;
    let maxH = 380;
    for (const r of floorRooms) {
      const rect = draftPositions[r.id] ?? {
        mapX: r.mapX,
        mapY: r.mapY,
        mapW: r.mapW,
        mapH: r.mapH,
      };
      maxW = Math.max(maxW, rect.mapX + rect.mapW + 40);
      maxH = Math.max(maxH, rect.mapY + rect.mapH + 40);
    }
    return { width: maxW, height: maxH };
  }, [floorRooms, draftPositions]);

  // Global pointer handlers for smooth drag / resize
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startClientX;
      const dy = e.clientY - drag.startClientY;

      if (drag.type === 'move') {
        const nextX = Math.max(8, Math.round((drag.orig.mapX + dx) / GRID_SNAP) * GRID_SNAP);
        const nextY = Math.max(8, Math.round((drag.orig.mapY + dy) / GRID_SNAP) * GRID_SNAP);
        setDraftPositions((prev) => ({
          ...prev,
          [drag.roomId]: { ...drag.orig, mapX: nextX, mapY: nextY },
        }));
      } else {
        const nextW = Math.max(112, Math.round((drag.orig.mapW + dx) / GRID_SNAP) * GRID_SNAP);
        const nextH = Math.max(84, Math.round((drag.orig.mapH + dy) / GRID_SNAP) * GRID_SNAP);
        setDraftPositions((prev) => ({
          ...prev,
          [drag.roomId]: { ...drag.orig, mapW: nextW, mapH: nextH },
        }));
      }
    };

    const handlePointerUp = () => {
      if (dragRef.current) {
        dragRef.current = null;
        setActiveDragRoomId(null);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  const modifiedCount = Object.keys(draftPositions).length;

  const handleSaveLayoutClick = async () => {
    const items = Object.entries(draftPositions).map(([idStr, rect]) => ({
      id: Number(idStr),
      ...rect,
    }));
    if (items.length === 0) {
      setEditMode(false);
      return;
    }
    setSavingLayout(true);
    try {
      await onSaveLayout(items);
      setDraftPositions({});
      setEditMode(false);
      message.success(`บันทึกตำแหน่งผังห้อง ${items.length} ห้องเรียบร้อยแล้ว`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'บันทึกผังห้องไม่สำเร็จ');
    } finally {
      setSavingLayout(false);
    }
  };

  // Mini calendar days for selected room
  const miniDays = useMemo(() => {
    const first = miniMonth.startOf('month');
    const offset = (first.day() + 6) % 7;
    const start = first.subtract(offset, 'day');
    return Array.from({ length: 42 }, (_, i) => start.add(i, 'day'));
  }, [miniMonth]);

  const roomBookings = useMemo(() => {
    if (!selectedRoom) return { upcoming: [], past: [] };
    const list = bookings
      .filter((b) => b.status !== 'cancelled' && b.rooms.some((r) => r.roomId === selectedRoom.id))
      .sort((a, b) => a.checkIn.localeCompare(b.checkIn));

    return {
      upcoming: list.filter((b) => b.checkOut > todayStr),
      past: list.filter((b) => b.checkOut <= todayStr).reverse(),
    };
  }, [bookings, selectedRoom, todayStr]);

  return (
    <Row gutter={[16, 16]}>
      {/* Left: Freeform Drag & Drop Floor Plan */}
      <Col xs={24} lg={15} xl={16}>
        <Card styles={{ body: { padding: 16 } }} style={{ borderRadius: 12, borderColor: '#e5eceb' }}>
          {/* Controls */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginBottom: 14,
            }}
          >
            <Space wrap size={8}>
              {buildings.length > 0 && (
                <Segmented
                  value={building}
                  onChange={(v) => setBuilding(String(v))}
                  options={buildings.map((b) => ({ label: `อาคาร ${b}`, value: b }))}
                />
              )}
              {floors.length > 0 && (
                <Segmented
                  value={floor}
                  onChange={(v) => setFloor(Number(v))}
                  options={floors.map((f) => ({ label: `ชั้น ${f}`, value: f }))}
                />
              )}
            </Space>

            <Space wrap size={8}>
              {!editMode && (
                <>
                  <Text type="secondary" style={{ fontSize: 13 }}>
                    สถานะ ณ วันที่:
                  </Text>
                  <DatePicker
                    value={statusDate}
                    onChange={(d) => d && setStatusDate(d)}
                    format="DD/MM/YYYY"
                    allowClear={false}
                  />
                </>
              )}

              {role === 'admin' && !editMode && (
                <Button icon={<DragOutlined />} onClick={() => setEditMode(true)}>
                  จัดผังห้อง
                </Button>
              )}

              {role === 'admin' && editMode && (
                <>
                  <Button
                    icon={<UndoOutlined />}
                    onClick={() => {
                      setDraftPositions({});
                      setEditMode(false);
                    }}
                  >
                    ยกเลิก
                  </Button>
                  <Button
                    type="primary"
                    icon={<SaveOutlined />}
                    loading={savingLayout}
                    onClick={handleSaveLayoutClick}
                  >
                    บันทึกผังห้อง{modifiedCount > 0 ? ` (${modifiedCount})` : ''}
                  </Button>
                </>
              )}
            </Space>
          </div>

          {editMode && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 12 }}
              message="โหมดจัดผังห้อง (Drag & Drop)"
              description="ลากกล่องห้องเพื่อย้ายตำแหน่ง หรือดึงมุมขวาล่างของกล่องเพื่อปรับขนาด แล้วกด 'บันทึกผังห้อง' เพื่อบันทึกลงฐานข้อมูล"
            />
          )}

          {/* Header bar */}
          <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text strong style={{ color: '#0f766e' }}>
              <HomeOutlined /> ผังห้อง อาคาร {building} ชั้น {floor} ({floorRooms.length} ห้อง)
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {formatThaiFullDate(statusDateStr)}
            </Text>
          </div>

          {/* Interactive Canvas */}
          <div className="mm-map-canvas-scroll">
            <div
              className="mm-map-canvas"
              style={{ width: canvasSize.width, height: canvasSize.height }}
            >
              {floorRooms.length === 0 ? (
                <div style={{ padding: 48 }}>
                  <Empty description="ยังไม่มีห้องพักในชั้นนี้" />
                </div>
              ) : (
                floorRooms.map((room) => {
                  const rect = getRect(room);
                  const info = getRoomStatusOnDate(room, statusDateStr, bookings, roomBlocks);
                  const style = STATUS_STYLE[info.status];
                  const isSelected = selectedRoom?.id === room.id;
                  const isDragging = activeDragRoomId === room.id;

                  const tooltipContent = editMode
                    ? `ลากเพื่อย้าย ${room.code} (X:${rect.mapX}, Y:${rect.mapY}, ${rect.mapW}×${rect.mapH})`
                    : info.booking
                      ? `${room.code}: ${info.booking.guestName} (${info.booking.numGuests} คน) · ${formatThaiDayShort(info.booking.checkIn)}–${formatThaiDayShort(info.booking.checkOut)}`
                      : info.block
                        ? `${room.code}: ปิดปรับปรุง (${info.block.reason})`
                        : `${room.code}: ว่าง (${room.roomType} · รองรับ ${room.capacity} คน)`;

                  return (
                    <Tooltip key={room.id} title={tooltipContent} open={isDragging ? false : undefined}>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedRoomId(room.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') setSelectedRoomId(room.id);
                        }}
                        onPointerDown={(e) => {
                          if (!editMode) return;
                          e.preventDefault();
                          setSelectedRoomId(room.id);
                          setActiveDragRoomId(room.id);
                          dragRef.current = {
                            type: 'move',
                            roomId: room.id,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            orig: rect,
                          };
                        }}
                        className={`mm-map-room-node ${isSelected ? 'is-selected' : ''} ${
                          isDragging ? 'is-dragging' : ''
                        }`}
                        style={{
                          left: rect.mapX,
                          top: rect.mapY,
                          width: rect.mapW,
                          height: rect.mapH,
                          backgroundColor: style.bg,
                          borderColor: editMode ? '#0f766e' : style.border,
                          borderStyle: editMode ? 'dashed' : 'solid',
                          cursor: editMode ? (isDragging ? 'grabbing' : 'grab') : 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                          <Text strong style={{ fontSize: 14, color: '#142423' }}>
                            {room.code}
                          </Text>
                          <Badge color={info.booking?.color || style.badge} />
                        </div>

                        <Text style={{ fontSize: 11, color: '#475569' }}>
                          {room.roomType} · {room.capacity} คน
                        </Text>

                        <div
                          style={{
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

                        {/* Resize handle in Edit Mode */}
                        {editMode && (
                          <div
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              setActiveDragRoomId(room.id);
                              dragRef.current = {
                                type: 'resize',
                                roomId: room.id,
                                startClientX: e.clientX,
                                startClientY: e.clientY,
                                orig: rect,
                              };
                            }}
                            title="ดึงเพื่อปรับขนาดกล่องห้อง"
                            style={{
                              position: 'absolute',
                              right: 2,
                              bottom: 2,
                              width: 14,
                              height: 14,
                              cursor: 'nwse-resize',
                              borderRight: '3px solid #0f766e',
                              borderBottom: '3px solid #0f766e',
                              borderRadius: '0 0 4px 0',
                            }}
                          />
                        )}
                      </div>
                    </Tooltip>
                  );
                })
              )}
            </div>
          </div>

          {/* Legend */}
          <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 16, fontSize: 12, color: '#475569' }}>
            <span><Badge color="#10b981" /> ว่าง</span>
            <span><Badge color="#ef4444" /> มีผู้เข้าพัก (ยืนยันแล้ว)</span>
            <span><Badge color="#f59e0b" /> รอยืนยัน</span>
            <span><Badge color="#64748b" /> ปิดปรับปรุง / ปิดใช้งาน</span>
          </div>
        </Card>
      </Col>

      {/* Right: Selected Room Details & Mini Calendar */}
      <Col xs={24} lg={9} xl={8}>
        <Card styles={{ body: { padding: 16 } }} style={{ borderRadius: 12, borderColor: '#e5eceb' }}>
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

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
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

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, textAlign: 'center', marginBottom: 4 }}>
                {WEEKDAYS.map((w) => (
                  <span key={w} style={{ fontSize: 11, fontWeight: 600, color: '#64748b' }}>
                    {w}
                  </span>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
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
                        <Text strong style={{ fontSize: 13 }}>{b.guestName}</Text>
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
