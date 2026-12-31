'use client';

import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  InputNumber,
  Progress,
  Row,
  Segmented,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import {
  CalendarOutlined,
  CheckOutlined,
  CopyOutlined,
  FileTextOutlined,
  LeftOutlined,
  PlusOutlined,
  RightOutlined,
  SearchOutlined,
  TableOutlined,
  ToolOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { Booking, Room, RoomBlock, UserRole } from '@/types';
import {
  buildLineAvailabilityMessage,
  calcNights,
  formatThaiDayShort,
  formatThaiFullDate,
  formatThaiMonthYear,
  getAvailableRoomsForRange,
  getDaySummary,
  getMonthlyOccupancyStats,
  isDateInRange,
  rangesOverlap,
} from '@/utils';

const { Text } = Typography;
const { RangePicker } = DatePicker;

interface AvailabilityViewProps {
  rooms: Room[];
  bookings: Booking[];
  roomBlocks: RoomBlock[];
  role: UserRole;
  onSelectBooking: (booking: Booking) => void;
  onQuickBook: (preset: { checkIn: string; checkOut: string; roomIds?: number[] }) => void;
  onCreateQuote?: (preset: { checkIn: string; checkOut: string; roomIds: number[] }) => void;
}

export const AvailabilityView: React.FC<AvailabilityViewProps> = ({
  rooms,
  bookings,
  roomBlocks,
  role,
  onSelectBooking,
  onQuickBook,
  onCreateQuote,
}) => {
  const [mode, setMode] = useState<'room' | 'check' | 'day'>('room');
  const [viewMonth, setViewMonth] = useState<Dayjs>(dayjs().startOf('month'));
  const [useMonthMode, setUseMonthMode] = useState<boolean>(true);
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([
    dayjs().startOf('month'),
    dayjs().endOf('month'),
  ]);
  const [checkRange, setCheckRange] = useState<[Dayjs, Dayjs]>([
    dayjs(),
    dayjs().add(2, 'day'),
  ]);
  const [selectedChipIds, setSelectedChipIds] = useState<number[]>([]);

  const [buildingFilter, setBuildingFilter] = useState<string>('ALL');
  const [roomTypeFilter, setRoomTypeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'AVAILABLE' | 'OCCUPIED'>('ALL');
  const [neededGuests, setNeededGuests] = useState<number | null>(null);

  const [dragState, setDragState] = useState<{
    roomId: number;
    startIdx: number;
    endIdx: number;
  } | null>(null);

  const buildings = useMemo(
    () => Array.from(new Set(rooms.map((r) => r.building))).sort(),
    [rooms]
  );
  const roomTypes = useMemo(
    () => Array.from(new Set(rooms.map((r) => r.roomType))).sort(),
    [rooms]
  );

  const effectiveRange = useMemo<[Dayjs, Dayjs]>(() => {
    if (useMonthMode) {
      return [viewMonth.startOf('month'), viewMonth.endOf('month')];
    }
    return dateRange;
  }, [useMonthMode, viewMonth, dateRange]);

  const days = useMemo(() => {
    const start = effectiveRange[0].startOf('day');
    const end = effectiveRange[1].startOf('day');
    const count = Math.min(31, Math.max(1, end.diff(start, 'day') + 1));
    return Array.from({ length: count }, (_, i) => start.add(i, 'day'));
  }, [effectiveRange]);

  const rangeStartStr = days[0].format('YYYY-MM-DD');
  const rangeEndExclusiveStr = days[days.length - 1].add(1, 'day').format('YYYY-MM-DD');

  const monthlyKpi = useMemo(
    () => getMonthlyOccupancyStats(viewMonth, rooms, bookings, roomBlocks),
    [viewMonth, rooms, bookings, roomBlocks]
  );

  const filteredRooms = useMemo(() => {
    return rooms.filter((r) => {
      if (!r.isActive) return false;
      if (buildingFilter !== 'ALL' && r.building !== buildingFilter) return false;
      if (roomTypeFilter !== 'ALL' && r.roomType !== roomTypeFilter) return false;

      if (statusFilter !== 'ALL') {
        if (!r.isSellable) return false;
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
  }, [
    rooms,
    buildingFilter,
    roomTypeFilter,
    statusFilter,
    bookings,
    roomBlocks,
    rangeStartStr,
    rangeEndExclusiveStr,
  ]);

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

  const dailyRows = useMemo(() => {
    return days.map((d) => {
      const dateStr = d.format('YYYY-MM-DD');
      const summary = getDaySummary(dateStr, filteredRooms, bookings, roomBlocks);
      return { key: dateStr, dateStr, ...summary };
    });
  }, [days, filteredRooms, bookings, roomBlocks]);

  // Quick availability checker (Tab "เช็กห้องว่าง" style)
  const checkInStr = checkRange[0].format('YYYY-MM-DD');
  const checkOutStr = checkRange[1].format('YYYY-MM-DD');
  const checkNights = calcNights(checkInStr, checkOutStr);

  const checkResult = useMemo(() => {
    return getAvailableRoomsForRange(rooms, bookings, roomBlocks, checkInStr, checkOutStr);
  }, [rooms, bookings, roomBlocks, checkInStr, checkOutStr]);

  const checkNightlyBreakdown = useMemo(() => {
    const count = Math.min(31, Math.max(0, checkNights));
    return Array.from({ length: count }, (_, i) => {
      const d1 = checkRange[0].add(i, 'day');
      const d2 = d1.add(1, 'day');
      const s = getDaySummary(d1.format('YYYY-MM-DD'), rooms, bookings, roomBlocks);
      return {
        key: d1.format('YYYY-MM-DD'),
        label: `${formatThaiDayShort(d1.format('YYYY-MM-DD'))}–${formatThaiDayShort(d2.format('YYYY-MM-DD'))}`,
        availableRooms: s.availableRooms,
      };
    });
  }, [checkRange, checkNights, rooms, bookings, roomBlocks]);

  const handleCopyLine = async () => {
    const text = buildLineAvailabilityMessage(
      checkInStr,
      checkOutStr,
      checkResult.available,
      selectedChipIds
    );
    try {
      await navigator.clipboard.writeText(text);
      message.success('คัดลอกข้อความห้องว่างสำหรับส่ง LINE เรียบร้อยแล้ว');
    } catch {
      message.error('ไม่สามารถคัดลอกลงคลิปบอร์ดได้');
    }
  };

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

  const CELL_WIDTH = 56;

  return (
    <Space direction="vertical" size={14} style={{ width: '100%' }}>
      {/* Monthly Occupancy KPI Cards (adapted from Mark & Minnie Booking) */}
      <Row gutter={[12, 12]}>
        <Col xs={24} sm={8}>
          <Card size="small" style={{ borderRadius: 12, borderColor: '#e5eceb' }}>
            <Statistic
              title={`อัตราเข้าพักเดือน ${formatThaiMonthYear(viewMonth)}`}
              value={monthlyKpi.occupancyPct}
              suffix="%"
              valueStyle={{ color: '#0f766e', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8}>
          <Card size="small" style={{ borderRadius: 12, borderColor: '#e5eceb' }}>
            <Statistic
              title="ห้อง-คืนที่ขายแล้ว"
              value={monthlyKpi.soldRoomNights}
              suffix={`/ ${monthlyKpi.totalRoomNights}`}
              valueStyle={{ color: '#142423', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8}>
          <Card size="small" style={{ borderRadius: 12, borderColor: '#e5eceb' }}>
            <Statistic
              title="คืนที่เต็มทุกห้อง"
              value={monthlyKpi.fullNights}
              suffix="คืน"
              valueStyle={{ color: monthlyKpi.fullNights > 0 ? '#dc2626' : '#475569', fontWeight: 700 }}
            />
          </Card>
        </Col>
      </Row>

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
            onChange={(v) => setMode(v as 'room' | 'check' | 'day')}
            options={[
              { label: 'ปฏิทินห้อง (Timeline)', value: 'room', icon: <TableOutlined /> },
              { label: 'เช็กห้องว่าง & ส่ง LINE', value: 'check', icon: <SearchOutlined /> },
              { label: 'สรุปรายวัน', value: 'day', icon: <CalendarOutlined /> },
            ]}
          />

          {mode !== 'check' && (
            <Space wrap size={8}>
              {useMonthMode ? (
                <Space.Compact>
                  <Button
                    icon={<LeftOutlined />}
                    onClick={() => setViewMonth((m) => m.subtract(1, 'month'))}
                    aria-label="เดือนก่อน"
                  />
                  <Button onClick={() => setViewMonth(dayjs().startOf('month'))}>
                    {formatThaiMonthYear(viewMonth)}
                  </Button>
                  <Button
                    icon={<RightOutlined />}
                    onClick={() => setViewMonth((m) => m.add(1, 'month'))}
                    aria-label="เดือนถัดไป"
                  />
                </Space.Compact>
              ) : (
                <RangePicker
                  value={dateRange}
                  onChange={(vals) => {
                    if (vals && vals[0] && vals[1]) setDateRange([vals[0], vals[1]]);
                  }}
                  format="DD/MM/YYYY"
                  allowClear={false}
                />
              )}
              <Button
                size="middle"
                onClick={() => {
                  if (useMonthMode) {
                    setDateRange([viewMonth.startOf('month'), viewMonth.endOf('month')]);
                  }
                  setUseMonthMode((prev) => !prev);
                }}
              >
                {useMonthMode ? 'กำหนดช่วงวันเอง' : 'ดูรายเดือน'}
              </Button>
              <Select
                value={buildingFilter}
                onChange={setBuildingFilter}
                style={{ width: 125 }}
                options={[
                  { value: 'ALL', label: 'ทุกฝั่ง/อาคาร' },
                  ...buildings.map((b) => ({ value: b, label: `ฝั่ง${b}` })),
                ]}
              />
              <Select
                value={roomTypeFilter}
                onChange={setRoomTypeFilter}
                style={{ width: 130 }}
                options={[
                  { value: 'ALL', label: 'ทุกประเภทห้อง' },
                  ...roomTypes.map((t) => ({ value: t, label: t })),
                ]}
              />
              <Select
                value={statusFilter}
                onChange={setStatusFilter}
                style={{ width: 135 }}
                options={[
                  { value: 'ALL', label: 'ทุกสถานะ' },
                  { value: 'AVAILABLE', label: 'เฉพาะห้องว่าง' },
                  { value: 'OCCUPIED', label: 'เฉพาะไม่ว่าง' },
                ]}
              />
              <InputNumber
                prefix={<SearchOutlined />}
                placeholder="รองรับ (คน)"
                min={1}
                max={200}
                value={neededGuests}
                onChange={setNeededGuests}
                style={{ width: 140 }}
              />
            </Space>
          )}
        </div>

        {mode !== 'check' && finderResult && (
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

      {mode === 'check' ? (
        <Space direction="vertical" size={14} style={{ width: '100%' }}>
          <Card styles={{ body: { padding: 16 } }} style={{ borderRadius: 12, borderColor: '#e5eceb' }}>
            <Space wrap size={12} align="center" style={{ marginBottom: 14 }}>
              <Text strong>เลือกช่วงวันเข้าพัก:</Text>
              <RangePicker
                value={checkRange}
                onChange={(vals) => {
                  if (vals && vals[0] && vals[1]) {
                    setCheckRange([vals[0], vals[1]]);
                    setSelectedChipIds([]);
                  }
                }}
                format="DD/MM/YYYY"
                allowClear={false}
              />
              <Tag color="cyan" style={{ fontSize: 13, padding: '4px 10px' }}>
                {formatThaiDayShort(checkInStr)} – {formatThaiDayShort(checkOutStr)} ({checkNights} คืน) ·{' '}
                <strong>{checkResult.available.length} ห้องว่าง</strong>
              </Tag>
            </Space>

            <div style={{ marginBottom: 10, fontSize: 13, color: '#475569' }}>
              ห้องที่ว่างทุกคืนในช่วงนี้ (แตะเพื่อเลือกหลายห้อง):
            </div>

            {checkResult.available.length === 0 ? (
              <Alert
                type="warning"
                showIcon
                message="ไม่มีห้องที่ว่างครบทุกคืนในช่วงวันที่เลือก"
                description="สามารถดูรายละเอียดห้องว่างแยกรายคืนด้านล่างเพื่อจัดย้ายห้องกลางทางได้"
              />
            ) : (
              <Space wrap size={[8, 8]} style={{ marginBottom: 16 }}>
                {checkResult.available.map((room) => {
                  const selected = selectedChipIds.includes(room.id);
                  return (
                    <Button
                      key={room.id}
                      type={selected ? 'primary' : 'default'}
                      icon={selected ? <CheckOutlined /> : undefined}
                      onClick={() =>
                        setSelectedChipIds((prev) =>
                          prev.includes(room.id)
                            ? prev.filter((id) => id !== room.id)
                            : [...prev, room.id]
                        )
                      }
                      style={{
                        borderRadius: 20,
                        borderColor: selected ? '#0f766e' : '#bbf7d0',
                        background: selected ? '#0f766e' : '#f0fdf4',
                        color: selected ? '#fff' : '#166534',
                      }}
                    >
                      {room.name || room.code} ({room.capacity} คน)
                    </Button>
                  );
                })}
              </Space>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <Button icon={<CopyOutlined />} onClick={handleCopyLine}>
                คัดลอกข้อความส่ง LINE
                {selectedChipIds.length > 0 ? ` (${selectedChipIds.length} ห้อง)` : ''}
              </Button>
              {role === 'admin' && onCreateQuote && (
                <Button
                  icon={<FileTextOutlined />}
                  disabled={checkNights <= 0}
                  onClick={() =>
                    onCreateQuote({
                      checkIn: checkInStr,
                      checkOut: checkOutStr,
                      roomIds:
                        selectedChipIds.length > 0
                          ? selectedChipIds
                          : checkResult.available.slice(0, 1).map((r) => r.id),
                    })
                  }
                >
                  ทำใบเสนอราคา
                </Button>
              )}
              {role === 'admin' && (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  disabled={selectedChipIds.length === 0 || checkNights <= 0}
                  onClick={() =>
                    onQuickBook({
                      checkIn: checkInStr,
                      checkOut: checkOutStr,
                      roomIds: selectedChipIds,
                    })
                  }
                >
                  จองห้องที่เลือก ({selectedChipIds.length})
                </Button>
              )}
            </div>
          </Card>

          <Card
            title="ห้องว่างแยกรายคืน"
            styles={{ body: { padding: 14 } }}
            style={{ borderRadius: 12, borderColor: '#e5eceb' }}
          >
            <Table
              dataSource={checkNightlyBreakdown}
              pagination={false}
              size="small"
              columns={[
                { title: 'คืนวันที่', dataIndex: 'label', width: 170 },
                {
                  title: 'จำนวนว่าง',
                  width: 110,
                  render: (_, row) => (
                    <Tag color={row.availableRooms.length > 0 ? 'green' : 'red'}>
                      {row.availableRooms.length} ห้อง
                    </Tag>
                  ),
                },
                {
                  title: 'รายชื่อห้องที่ว่าง',
                  render: (_, row) => (
                    <Text style={{ fontSize: 13 }}>
                      {row.availableRooms.length > 0
                        ? row.availableRooms.map((r) => r.name || r.code).join(', ')
                        : 'เต็มทุกห้อง'}
                    </Text>
                  ),
                },
              ]}
            />
          </Card>
        </Space>
      ) : mode === 'room' ? (
        <Card styles={{ body: { padding: 14 } }} style={{ borderRadius: 12, borderColor: '#e5eceb' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
              marginBottom: 10,
              fontSize: 12,
              color: '#526664',
            }}
          >
            <div>
              {role === 'admin'
                ? 'เคล็ดลับ: คลิกหรือลากเลือกช่วงวันบนช่องว่างของแถวห้อง เพื่อเปิดฟอร์มบันทึกการจองได้ทันที'
                : 'คลิกที่แถบการจองเพื่อดูรายละเอียด'}
            </div>
            <Space size={12} wrap>
              <span>
                <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: '#d9f3df', border: '1px solid #86efac', marginRight: 4 }} />
                ว่าง
              </span>
              <span>
                <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: '#0e5a64', marginRight: 4 }} />
                ยืนยันแล้ว
              </span>
              <span>
                <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: '#ffe3a6', border: '1px dashed #d97706', marginRight: 4 }} />
                รอโอนมัดจำ / รอยืนยัน
              </span>
              <span>
                <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: '#dedad3', marginRight: 4 }} />
                สนง. (ไม่ขาย)
              </span>
            </Space>
          </div>

          <div
            className="mm-timeline-scroll"
            onMouseUp={handleMouseUp}
            onMouseLeave={() => setDragState(null)}
          >
            <table className="mm-timeline-table">
              <thead>
                <tr>
                  <th
                    className="mm-timeline-sticky-col mm-timeline-header-cell"
                    style={{ textAlign: 'left', paddingLeft: 12 }}
                  >
                    ห้อง ({filteredRooms.length})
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
                          color: isToday ? '#0f766e' : isWeekend ? '#ef6b4a' : '#334155',
                        }}
                      >
                        <div>{d.date()}</div>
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
                  if (!room.isSellable) {
                    return (
                      <tr key={room.id} style={{ background: '#f5f4f0' }}>
                        <td className="mm-timeline-sticky-col" style={{ padding: '6px 12px', background: '#f5f4f0' }}>
                          <div style={{ fontWeight: 600, fontSize: 13, color: '#64748b' }}>
                            {room.name || room.code}
                          </div>
                          <div style={{ fontSize: 11, color: '#94a3b8' }}>ห้องสำนักงาน</div>
                        </td>
                        {days.map((d) => (
                          <td
                            key={d.format('YYYY-MM-DD')}
                            className="mm-timeline-cell"
                            style={{
                              width: CELL_WIDTH,
                              minWidth: CELL_WIDTH,
                              background: '#eae7e1',
                              textAlign: 'center',
                              fontSize: 11,
                              color: '#64748b',
                            }}
                          >
                            สนง.
                          </td>
                        ))}
                      </tr>
                    );
                  }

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
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{room.name || room.code}</div>
                        <div style={{ fontSize: 11, color: '#64748b' }}>
                          {room.code} · {room.capacity} คน
                        </div>
                      </td>

                      {days.map((d, dayIdx) => {
                        const dateStr = d.format('YYYY-MM-DD');
                        const isSelecting =
                          dragState?.roomId === room.id &&
                          dayIdx >= Math.min(dragState.startIdx, dragState.endIdx) &&
                          dayIdx <= Math.max(dragState.startIdx, dragState.endIdx);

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
                            style={{
                              width: CELL_WIDTH,
                              minWidth: CELL_WIDTH,
                              background: !isOccupiedThisDay && !isSelecting ? '#f3fbf5' : undefined,
                            }}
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
                            {!isOccupiedThisDay && (
                              <span
                                style={{
                                  display: 'block',
                                  textAlign: 'center',
                                  fontSize: 10,
                                  color: '#1e6a35',
                                  opacity: 0.7,
                                  pointerEvents: 'none',
                                }}
                              >
                                ว่าง
                              </span>
                            )}

                            {startingBooking && bookingSpan > 0 && (
                              <Tooltip
                                title={`${startingBooking.guestName} (${startingBooking.bookingNo}) · ${formatThaiDayShort(startingBooking.checkIn)}–${formatThaiDayShort(startingBooking.checkOut)} · ${startingBooking.status === 'tentative' ? 'รอโอนมัดจำ' : 'ยืนยันแล้ว'}`}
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
                                  <span
                                    style={{
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap',
                                      minWidth: 0,
                                    }}
                                  >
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
              <tfoot>
                <tr style={{ background: '#f8fafc', fontWeight: 600 }}>
                  <td
                    className="mm-timeline-sticky-col"
                    style={{ padding: '8px 12px', background: '#f8fafc', color: '#0f766e' }}
                  >
                    ว่าง (ห้อง)
                  </td>
                  {dailyRows.map((row) => (
                    <td
                      key={row.dateStr}
                      style={{
                        textAlign: 'center',
                        padding: '8px 4px',
                        fontSize: 12,
                        color: row.availableRooms.length === 0 ? '#dc2626' : '#1e6a35',
                        borderTop: '2px solid #e2e8f0',
                      }}
                    >
                      {row.availableRooms.length}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      ) : (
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
                render: (dateStr: string) => <Text strong>{formatThaiFullDate(dateStr)}</Text>,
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
                    <Tag color={avail.length > 0 ? 'green' : 'red'}>ว่าง {avail.length} ห้อง</Tag>
                    {avail.slice(0, 10).map((r) => (
                      <Tag key={r.id} style={{ margin: 0 }}>
                        {r.name || r.code}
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
