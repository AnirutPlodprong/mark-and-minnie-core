import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  DatePicker,
  InputNumber,
  Progress,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import {
  CalendarOutlined,
  PlusOutlined,
  SearchOutlined,
  TableOutlined,
  ToolOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { Booking, Room, RoomBlock, RoomType, UserRole } from '../types';
import {
  formatThaiDayShort,
  formatThaiFullDate,
  getAvailableRoomsForRange,
  getDaySummary,
  isDateInRange,
  rangesOverlap,
} from '../utils/bookingUtils';

const { Text } = Typography;
const { RangePicker } = DatePicker;

interface AvailabilityViewProps {
  rooms: Room[];
  bookings: Booking[];
  roomBlocks: RoomBlock[];
  role: UserRole;
  onSelectBooking: (booking: Booking) => void;
  onQuickBook: (preset: { checkIn: string; checkOut: string; roomIds?: number[] }) => void;
}

export const AvailabilityView: React.FC<AvailabilityViewProps> = ({
  rooms,
  bookings,
  roomBlocks,
  role,
  onSelectBooking,
  onQuickBook,
}) => {
  const [mode, setMode] = useState<'room' | 'day'>('room');
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([
    dayjs().subtract(1, 'day'),
    dayjs().add(10, 'day'),
  ]);
  const [buildingFilter, setBuildingFilter] = useState<string>('ALL');
  const [roomTypeFilter, setRoomTypeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'AVAILABLE' | 'OCCUPIED'>('ALL');
  const [neededGuests, setNeededGuests] = useState<number | null>(null);

  // Drag-to-book state for Admin in Timeline mode
  const [dragState, setDragState] = useState<{
    roomId: number;
    startIdx: number;
    endIdx: number;
  } | null>(null);

  const days = useMemo(() => {
    const start = dateRange[0].startOf('day');
    const end = dateRange[1].startOf('day');
    const count = Math.min(31, Math.max(1, end.diff(start, 'day') + 1));
    return Array.from({ length: count }, (_, i) => start.add(i, 'day'));
  }, [dateRange]);

  const rangeStartStr = days[0].format('YYYY-MM-DD');
  const rangeEndExclusiveStr = days[days.length - 1].add(1, 'day').format('YYYY-MM-DD');

  const filteredRooms = useMemo(() => {
    return rooms.filter((r) => {
      if (!r.isActive) return false;
      if (buildingFilter !== 'ALL' && r.building !== buildingFilter) return false;
      if (roomTypeFilter !== 'ALL' && r.roomType !== (roomTypeFilter as RoomType)) return false;

      if (statusFilter !== 'ALL') {
        const hasBookingOrBlock =
          bookings.some(
            (b) =>
              b.status !== 'cancelled' &&
              b.rooms.some((br) => br.roomId === r.id) &&
              rangesOverlap(b.checkIn, b.checkOut, rangeStartStr, rangeEndExclusiveStr)
          ) ||
          roomBlocks.some(
            (rb) =>
              rb.roomId === r.id &&
              rangesOverlap(rb.startDate, rb.endDate, rangeStartStr, rangeEndExclusiveStr)
          );

        if (statusFilter === 'AVAILABLE' && hasBookingOrBlock) return false;
        if (statusFilter === 'OCCUPIED' && !hasBookingOrBlock) return false;
      }

      return true;
    });
  }, [rooms, buildingFilter, roomTypeFilter, statusFilter, bookings, roomBlocks, rangeStartStr, rangeEndExclusiveStr]);

  // Capacity finder summary
  const finderResult = useMemo(() => {
    if (!neededGuests || neededGuests <= 0) return null;
    const { available } = getAvailableRoomsForRange(
      filteredRooms,
      bookings,
      roomBlocks,
      rangeStartStr,
      rangeEndExclusiveStr
    );
    const totalCap = available.reduce((s, r) => s + r.capacity, 0);
    return { available, totalCap, enough: totalCap >= neededGuests };
  }, [neededGuests, filteredRooms, bookings, roomBlocks, rangeStartStr, rangeEndExclusiveStr]);

  // Daily mode table data
  const dailyRows = useMemo(() => {
    return days.map((d) => {
      const dateStr = d.format('YYYY-MM-DD');
      const summary = getDaySummary(dateStr, filteredRooms, bookings, roomBlocks);
      return {
        key: dateStr,
        dateStr,
        ...summary,
      };
    });
  }, [days, filteredRooms, bookings, roomBlocks]);

  const handleMouseUp = () => {
    if (!dragState || role !== 'admin') {
      setDragState(null);
      return;
    }
    const minIdx = Math.min(dragState.startIdx, dragState.endIdx);
    const maxIdx = Math.max(dragState.startIdx, dragState.endIdx);
    const ci = days[minIdx].format('YYYY-MM-DD');
    const co = days[maxIdx].add(1, 'day').format('YYYY-MM-DD');
    onQuickBook({ checkIn: ci, checkOut: co, roomIds: [dragState.roomId] });
    setDragState(null);
  };

  const CELL_WIDTH = 66;

  return (
    <Space direction="vertical" size={14} style={{ width: '100%' }}>
      {/* Filter Toolbar */}
      <Card styles={{ body: { padding: 14 } }} style={{ borderRadius: 12, borderColor: '#e5eceb' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <Segmented
            value={mode}
            onChange={(v) => setMode(v as 'room' | 'day')}
            options={[
              { label: 'ตามห้อง (Timeline)', value: 'room', icon: <TableOutlined /> },
              { label: 'ตามวัน (สรุปรายวัน)', value: 'day', icon: <CalendarOutlined /> },
            ]}
          />

          <Space wrap size={8}>
            <RangePicker
              value={dateRange}
              onChange={(vals) => {
                if (vals && vals[0] && vals[1]) setDateRange([vals[0], vals[1]]);
              }}
              format="DD/MM/YYYY"
              allowClear={false}
            />
            <Select
              value={buildingFilter}
              onChange={setBuildingFilter}
              style={{ width: 120 }}
              options={[
                { value: 'ALL', label: 'ทุกอาคาร' },
                { value: 'A', label: 'อาคาร A' },
                { value: 'B', label: 'อาคาร B' },
              ]}
            />
            <Select
              value={roomTypeFilter}
              onChange={setRoomTypeFilter}
              style={{ width: 130 }}
              options={[
                { value: 'ALL', label: 'ทุกประเภทห้อง' },
                { value: 'Standard', label: 'Standard' },
                { value: 'Deluxe', label: 'Deluxe' },
                { value: 'Dorm', label: 'Dorm' },
                { value: 'Villa', label: 'Villa' },
              ]}
            />
            <Select
              value={statusFilter}
              onChange={setStatusFilter}
              style={{ width: 140 }}
              options={[
                { value: 'ALL', label: 'ทุกสถานะ' },
                { value: 'AVAILABLE', label: 'เฉพาะห้องว่าง' },
                { value: 'OCCUPIED', label: 'เฉพาะไม่ว่าง' },
              ]}
            />
            <InputNumber
              prefix={<SearchOutlined />}
              placeholder="หาห้องรองรับ (คน)"
              min={1}
              max={200}
              value={neededGuests}
              onChange={setNeededGuests}
              style={{ width: 165 }}
            />
          </Space>
        </div>

        {finderResult && (
          <Alert
            style={{ marginTop: 12 }}
            type={finderResult.enough ? 'success' : 'warning'}
            showIcon
            message={
              finderResult.enough
                ? `พบห้องว่างตลอดช่วง ${formatThaiDayShort(rangeStartStr)} – ${formatThaiDayShort(rangeEndExclusiveStr)} จำนวน ${finderResult.available.length} ห้อง (รองรับรวม ${finderResult.totalCap} คน เพียงพอสำหรับ ${neededGuests} คน)`
                : `มีห้องว่างตลอดช่วง ${finderResult.available.length} ห้อง (รองรับรวม ${finderResult.totalCap} คน ไม่พอสำหรับ ${neededGuests} คน)`
            }
            action={
              role === 'admin' && finderResult.available.length > 0 ? (
                <Button
                  size="small"
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() =>
                    onQuickBook({
                      checkIn: rangeStartStr,
                      checkOut: rangeEndExclusiveStr,
                      roomIds: finderResult.available.slice(0, 3).map((r) => r.id),
                    })
                  }
                >
                  จองห้องว่างเหล่านี้
                </Button>
              ) : undefined
            }
          />
        )}
      </Card>

      {/* Mode 1: Room Timeline */}
      {mode === 'room' ? (
        <Card
          styles={{ body: { padding: 14 } }}
          style={{ borderRadius: 12, borderColor: '#e5eceb' }}
        >
          {role === 'admin' && (
            <div style={{ marginBottom: 10, fontSize: 12, color: '#526664' }}>
              เคล็ดลับ: คลิกหรือลากเลือกช่วงวันบนช่องว่างของแถวห้อง เพื่อเปิดฟอร์มบันทึกการจองได้ทันที
            </div>
          )}

          <div
            className="mm-timeline-scroll"
            onMouseUp={handleMouseUp}
            onMouseLeave={() => setDragState(null)}
          >
            <table className="mm-timeline-table">
              <thead>
                <tr>
                  <th className="mm-timeline-sticky-col mm-timeline-header-cell" style={{ textAlign: 'left', paddingLeft: 12 }}>
                    ห้องพัก ({filteredRooms.length})
                  </th>
                  {days.map((d) => {
                    const isToday = d.format('YYYY-MM-DD') === dayjs().format('YYYY-MM-DD');
                    const isWeekend = d.day() === 0 || d.day() === 6;
                    return (
                      <th
                        key={d.format('YYYY-MM-DD')}
                        className="mm-timeline-header-cell"
                        style={{
                          width: CELL_WIDTH,
                          minWidth: CELL_WIDTH,
                          background: isToday ? '#f0fdfa' : undefined,
                          color: isToday ? '#0f766e' : isWeekend ? '#dc2626' : '#334155',
                        }}
                      >
                        <div>{formatThaiDayShort(d.format('YYYY-MM-DD'))}</div>
                        <div style={{ fontSize: 10, fontWeight: 400 }}>
                          {['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'][d.day()]}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {filteredRooms.map((room) => {
                  const roomBookings = bookings.filter(
                    (b) =>
                      b.status !== 'cancelled' &&
                      b.rooms.some((br) => br.roomId === room.id) &&
                      rangesOverlap(b.checkIn, b.checkOut, rangeStartStr, rangeEndExclusiveStr)
                  );
                  const blocks = roomBlocks.filter(
                    (rb) =>
                      rb.roomId === room.id &&
                      rangesOverlap(rb.startDate, rb.endDate, rangeStartStr, rangeEndExclusiveStr)
                  );

                  return (
                    <tr key={room.id}>
                      <td className="mm-timeline-sticky-col" style={{ padding: '6px 12px' }}>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{room.code}</div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>
                          {room.roomType} · {room.capacity} คน
                        </div>
                      </td>

                      {days.map((d, dayIdx) => {
                        const dateStr = d.format('YYYY-MM-DD');
                        const isSelecting =
                          dragState?.roomId === room.id &&
                          dayIdx >= Math.min(dragState.startIdx, dragState.endIdx) &&
                          dayIdx <= Math.max(dragState.startIdx, dragState.endIdx);

                        // Check if a booking starts on this cell (or started before range and this is index 0)
                        const startingBooking = roomBookings.find(
                          (b) =>
                            b.checkIn === dateStr ||
                            (dayIdx === 0 && isDateInRange(dateStr, b.checkIn, b.checkOut))
                        );

                        const startingBlock = blocks.find(
                          (rb) =>
                            rb.startDate === dateStr ||
                            (dayIdx === 0 && isDateInRange(dateStr, rb.startDate, rb.endDate))
                        );

                        const isOccupiedThisDay =
                          roomBookings.some((b) => isDateInRange(dateStr, b.checkIn, b.checkOut)) ||
                          blocks.some((rb) => isDateInRange(dateStr, rb.startDate, rb.endDate));

                        // Compute span in visible columns
                        let bookingSpan = 0;
                        if (startingBooking) {
                          const endIdx = days.findIndex(
                            (dd) => dd.format('YYYY-MM-DD') >= startingBooking.checkOut
                          );
                          bookingSpan = (endIdx === -1 ? days.length : endIdx) - dayIdx;
                        }

                        let blockSpan = 0;
                        if (startingBlock) {
                          const endIdx = days.findIndex(
                            (dd) => dd.format('YYYY-MM-DD') >= startingBlock.endDate
                          );
                          blockSpan = (endIdx === -1 ? days.length : endIdx) - dayIdx;
                        }

                        return (
                          <td
                            key={dateStr}
                            className={`mm-timeline-cell ${isSelecting ? 'is-selecting' : ''}`}
                            style={{ width: CELL_WIDTH, minWidth: CELL_WIDTH }}
                            onMouseDown={() => {
                              if (role === 'admin' && !isOccupiedThisDay) {
                                setDragState({ roomId: room.id, startIdx: dayIdx, endIdx: dayIdx });
                              }
                            }}
                            onMouseEnter={() => {
                              if (dragState && dragState.roomId === room.id && !isOccupiedThisDay) {
                                setDragState((prev) => (prev ? { ...prev, endIdx: dayIdx } : null));
                              }
                            }}
                          >
                            {startingBooking && bookingSpan > 0 && (
                              <Tooltip
                                title={`${startingBooking.guestName} (${startingBooking.bookingNo}) · ${formatThaiDayShort(startingBooking.checkIn)}–${formatThaiDayShort(startingBooking.checkOut)} · ${startingBooking.status === 'tentative' ? 'รอยืนยัน' : 'ยืนยันแล้ว'}`}
                              >
                                <button
                                  type="button"
                                  className={`mm-timeline-bar ${
                                    startingBooking.status === 'tentative' ? 'is-tentative' : ''
                                  }`}
                                  style={{
                                    width: bookingSpan * CELL_WIDTH - 6,
                                    backgroundColor: startingBooking.color,
                                  }}
                                  onMouseDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectBooking(startingBooking);
                                  }}
                                >
                                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
                                    {startingBooking.guestName}
                                  </span>
                                </button>
                              </Tooltip>
                            )}

                            {startingBlock && blockSpan > 0 && (
                              <Tooltip title={`ปิดปรับปรุง: ${startingBlock.reason}`}>
                                <div
                                  className="mm-timeline-block"
                                  style={{ width: blockSpan * CELL_WIDTH - 6 }}
                                >
                                  <ToolOutlined />
                                  <span>ปิดปรับปรุง</span>
                                </div>
                              </Tooltip>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        /* Mode 2: Daily Summary Table */
        <Card styles={{ body: { padding: 14 } }} style={{ borderRadius: 12, borderColor: '#e5eceb' }}>
          <Table
            dataSource={dailyRows}
            pagination={false}
            size="middle"
            scroll={{ x: 760 }}
            columns={[
              {
                title: 'วันที่',
                dataIndex: 'dateStr',
                width: 190,
                render: (dateStr: string) => (
                  <Text strong>{formatThaiFullDate(dateStr)}</Text>
                ),
              },
              {
                title: 'อัตราเข้าพัก',
                width: 160,
                render: (_, row) => {
                  const pct =
                    row.totalRooms > 0
                      ? Math.round((row.occupiedCount / row.totalRooms) * 100)
                      : 0;
                  return (
                    <Space direction="vertical" size={0} style={{ width: '100%' }}>
                      <Text style={{ fontSize: 12 }}>
                        ไม่ว่าง {row.occupiedCount} / {row.totalRooms} ห้อง
                      </Text>
                      <Progress percent={pct} size="small" showInfo={false} strokeColor="#0f766e" />
                    </Space>
                  );
                },
              },
              {
                title: 'ห้องว่าง',
                dataIndex: 'availableRooms',
                render: (avail: Room[]) => (
                  <Space wrap size={[4, 4]}>
                    <Tag color={avail.length > 0 ? 'green' : 'red'}>
                      ว่าง {avail.length} ห้อง
                    </Tag>
                    {avail.slice(0, 10).map((r) => (
                      <Tag key={r.id} style={{ margin: 0 }}>
                        {r.code}
                      </Tag>
                    ))}
                    {avail.length > 10 && <Text type="secondary">+{avail.length - 10} ห้อง</Text>}
                  </Space>
                ),
              },
              ...(role === 'admin'
                ? [
                    {
                      title: 'จัดการ',
                      width: 110,
                      render: (_: unknown, row: { dateStr: string; availableRooms: Room[] }) => (
                        <Button
                          size="small"
                          type="link"
                          icon={<PlusOutlined />}
                          disabled={row.availableRooms.length === 0}
                          onClick={() =>
                            onQuickBook({
                              checkIn: row.dateStr,
                              checkOut: dayjs(row.dateStr).add(1, 'day').format('YYYY-MM-DD'),
                            })
                          }
                        >
                          จองวันนี้
                        </Button>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        </Card>
      )}
    </Space>
  );
};
