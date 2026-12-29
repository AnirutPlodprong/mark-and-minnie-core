import React, { useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Col,
  Divider,
  Empty,
  Progress,
  Row,
  Segmented,
  Space,
  Tag,
  Typography,
} from 'antd';
import {
  CalendarOutlined,
  LeftOutlined,
  PlusOutlined,
  RightOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { Booking, PackageItem, Room, RoomBlock, UserRole } from '../types';
import {
  calcNights,
  formatThaiDayShort,
  formatThaiFullDate,
  formatThaiMonthYear,
  getDaySummary,
} from '../utils/bookingUtils';

const { Text, Title } = Typography;

const WEEKDAYS = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'];

interface CalendarViewProps {
  rooms: Room[];
  bookings: Booking[];
  roomBlocks: RoomBlock[];
  packages: PackageItem[];
  role: UserRole;
  onSelectBooking: (booking: Booking) => void;
  onCreateBookingForDate: (dateStr: string) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  rooms,
  bookings,
  roomBlocks,
  packages,
  role,
  onSelectBooking,
  onCreateBookingForDate,
}) => {
  const todayStr = dayjs().format('YYYY-MM-DD');
  const [viewMonth, setViewMonth] = useState<Dayjs>(dayjs().startOf('month'));
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [calendarMode, setCalendarMode] = useState<'month' | 'week'>('month');

  // Build calendar grid cells (Monday-first)
  const calendarDays = useMemo(() => {
    if (calendarMode === 'week') {
      const sel = dayjs(selectedDate);
      const dayOfWeek = (sel.day() + 6) % 7; // Mon = 0 .. Sun = 6
      const monday = sel.subtract(dayOfWeek, 'day');
      return Array.from({ length: 7 }, (_, i) => monday.add(i, 'day'));
    }

    const firstOfMonth = viewMonth.startOf('month');
    const startOffset = (firstOfMonth.day() + 6) % 7;
    const gridStart = firstOfMonth.subtract(startOffset, 'day');
    return Array.from({ length: 42 }, (_, i) => gridStart.add(i, 'day'));
  }, [viewMonth, calendarMode, selectedDate]);

  const selectedSummary = useMemo(
    () => getDaySummary(selectedDate, rooms, bookings, roomBlocks),
    [selectedDate, rooms, bookings, roomBlocks]
  );

  const handlePrev = () => {
    if (calendarMode === 'week') {
      const next = dayjs(selectedDate).subtract(7, 'day');
      setSelectedDate(next.format('YYYY-MM-DD'));
      setViewMonth(next.startOf('month'));
    } else {
      setViewMonth((m) => m.subtract(1, 'month'));
    }
  };

  const handleNext = () => {
    if (calendarMode === 'week') {
      const next = dayjs(selectedDate).add(7, 'day');
      setSelectedDate(next.format('YYYY-MM-DD'));
      setViewMonth(next.startOf('month'));
    } else {
      setViewMonth((m) => m.add(1, 'month'));
    }
  };

  const handleToday = () => {
    setSelectedDate(todayStr);
    setViewMonth(dayjs().startOf('month'));
  };

  const getHeatmapTint = (ratio: number) => {
    if (ratio === 0) return '#ffffff';
    if (ratio < 0.35) return '#f0fdf4';
    if (ratio < 0.7) return '#fefce8';
    return '#fef2f2';
  };

  const getHeatmapBarColor = (ratio: number) => {
    if (ratio === 0) return '#e2e8f0';
    if (ratio < 0.35) return '#10b981';
    if (ratio < 0.7) return '#f59e0b';
    return '#ef4444';
  };

  return (
    <Row gutter={[16, 16]}>
      {/* Left: Calendar Grid */}
      <Col xs={24} lg={16} xl={17}>
        <Card
          styles={{ body: { padding: 16 } }}
          style={{ borderRadius: 12, borderColor: '#e5eceb' }}
        >
          {/* Toolbar */}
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
            <Space size={8}>
              <Button icon={<LeftOutlined />} onClick={handlePrev} aria-label="ช่วงก่อนหน้า" />
              <Title level={4} style={{ margin: 0, minWidth: 165, textAlign: 'center' }}>
                {formatThaiMonthYear(viewMonth)}
              </Title>
              <Button icon={<RightOutlined />} onClick={handleNext} aria-label="ช่วงถัดไป" />
              <Button onClick={handleToday}>วันนี้</Button>
            </Space>

            <Space wrap>
              <Space size={10} style={{ fontSize: 12, color: '#64748b' }}>
                <span>
                  <Badge color="#10b981" /> ว่างมาก
                </span>
                <span>
                  <Badge color="#f59e0b" /> ปานกลาง
                </span>
                <span>
                  <Badge color="#ef4444" /> หนาแน่น
                </span>
              </Space>
              <Segmented
                value={calendarMode}
                onChange={(v) => setCalendarMode(v as 'month' | 'week')}
                options={[
                  { label: 'รายเดือน', value: 'month' },
                  { label: 'รายสัปดาห์', value: 'week' },
                ]}
              />
            </Space>
          </div>

          {/* Weekday headers */}
          <div className="mm-calendar-grid" style={{ marginBottom: 6 }}>
            {WEEKDAYS.map((wd, idx) => (
              <div
                key={wd}
                style={{
                  textAlign: 'center',
                  fontSize: 12,
                  fontWeight: 600,
                  color: idx >= 5 ? '#dc2626' : '#526664',
                  paddingBlock: 4,
                }}
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Days */}
          <div className="mm-calendar-grid">
            {calendarDays.map((dayObj) => {
              const dateStr = dayObj.format('YYYY-MM-DD');
              const isOtherMonth = calendarMode === 'month' && dayObj.month() !== viewMonth.month();
              const isSelected = dateStr === selectedDate;
              const isToday = dateStr === todayStr;
              const summary = getDaySummary(dateStr, rooms, bookings, roomBlocks);
              const ratio = summary.totalRooms > 0 ? summary.occupiedCount / summary.totalRooms : 0;

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => setSelectedDate(dateStr)}
                  className={`mm-calendar-day ${isSelected ? 'is-selected' : ''} ${
                    isOtherMonth ? 'is-other-month' : ''
                  }`}
                  style={{
                    backgroundColor: isOtherMonth ? undefined : getHeatmapTint(ratio),
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 2,
                      width: '100%',
                      minWidth: 0,
                    }}
                  >
                    <span
                      style={{
                        fontWeight: isToday || isSelected ? 700 : 500,
                        fontSize: 12,
                        color: isToday ? '#fff' : undefined,
                        backgroundColor: isToday ? '#0f766e' : 'transparent',
                        borderRadius: 999,
                        padding: isToday ? '0 5px' : 0,
                        flexShrink: 0,
                      }}
                    >
                      {dayObj.date()}
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 600,
                        color: ratio >= 0.7 ? '#b91c1c' : '#475569',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {summary.occupiedCount}/{summary.totalRooms}
                    </span>
                  </div>

                  {/* Heatmap mini bar */}
                  <div
                    style={{
                      height: 4,
                      width: '100%',
                      borderRadius: 99,
                      background: '#e2e8f0',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        height: '100%',
                        width: `${Math.round(ratio * 100)}%`,
                        background: getHeatmapBarColor(ratio),
                        borderRadius: 99,
                      }}
                    />
                  </div>

                  {/* Mini group pills */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2, width: '100%' }}>
                    {summary.bookings.slice(0, 2).map((b) => (
                      <div
                        key={b.id}
                        style={{
                          fontSize: 10,
                          lineHeight: '15px',
                          padding: '0 4px',
                          borderRadius: 3,
                          backgroundColor: b.color,
                          color: '#fff',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          opacity: b.status === 'tentative' ? 0.78 : 1,
                        }}
                      >
                        {b.guestName}
                      </div>
                    ))}
                    {summary.bookings.length > 2 && (
                      <span style={{ fontSize: 10, color: '#64748b' }}>
                        +{summary.bookings.length - 2} กลุ่ม
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>
      </Col>

      {/* Right: Day Detail Panel */}
      <Col xs={24} lg={8} xl={7}>
        <Card
          styles={{ body: { padding: 16 } }}
          style={{ borderRadius: 12, borderColor: '#e5eceb' }}
        >
          <div className="mm-side-scroll">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <div>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  <CalendarOutlined /> รายละเอียดประจำวัน
                </Text>
                <Title level={4} style={{ margin: '2px 0 4px' }}>
                  {formatThaiFullDate(selectedDate)}
                </Title>
              </div>
              {role === 'admin' && (
                <Button
                  type="primary"
                  size="small"
                  icon={<PlusOutlined />}
                  onClick={() => onCreateBookingForDate(selectedDate)}
                >
                  จองวันนี้
                </Button>
              )}
            </div>

            <Space wrap size={8} style={{ marginBottom: 8 }}>
              <Tag color="red">ไม่ว่าง {selectedSummary.occupiedCount}/{selectedSummary.totalRooms}</Tag>
              <Tag color="green">ว่าง {selectedSummary.availableRooms.length}</Tag>
              {selectedSummary.blockedCount > 0 && (
                <Tag color="default">ปิดปรับปรุง {selectedSummary.blockedCount}</Tag>
              )}
              <Tag icon={<TeamOutlined />} color="cyan">
                ผู้เข้าพัก {selectedSummary.totalGuests} คน
              </Tag>
            </Space>

            <Progress
              percent={
                selectedSummary.totalRooms > 0
                  ? Math.round((selectedSummary.occupiedCount / selectedSummary.totalRooms) * 100)
                  : 0
              }
              size="small"
              strokeColor="#0f766e"
              style={{ marginBottom: 12 }}
            />

            <Divider style={{ margin: '8px 0 12px' }} />

            <Text strong style={{ display: 'block', marginBottom: 8 }}>
              กลุ่มที่เข้าพัก ({selectedSummary.bookings.length} กลุ่ม)
            </Text>

            {selectedSummary.bookings.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="ไม่มีกลุ่มเข้าพักในวันนี้"
                style={{ margin: '16px 0' }}
              />
            ) : (
              <Space direction="vertical" size={10} style={{ width: '100%' }}>
                {selectedSummary.bookings.map((b) => {
                  const pkg = packages.find((p) => p.id === b.packageId);
                  const roomCodes = b.rooms
                    .map((br) => rooms.find((r) => r.id === br.roomId)?.code)
                    .filter(Boolean);
                  const nights = calcNights(b.checkIn, b.checkOut);
                  return (
                    <Card
                      key={b.id}
                      hoverable
                      size="small"
                      onClick={() => onSelectBooking(b)}
                      style={{
                        borderRadius: 10,
                        borderLeft: `4px solid ${b.color}`,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <Text strong>{b.guestName}</Text>
                        <Tag color={b.status === 'tentative' ? 'warning' : 'success'} style={{ margin: 0 }}>
                          {b.status === 'tentative' ? 'รอยืนยัน' : 'ยืนยัน'}
                        </Tag>
                      </div>
                      <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
                        <TeamOutlined /> {b.numGuests} คน · {formatThaiDayShort(b.checkIn)}–{formatThaiDayShort(b.checkOut)} ({nights} คืน)
                      </div>
                      <div style={{ fontSize: 12, color: '#0f766e', marginTop: 2 }}>
                        Package: {pkg?.name || '-'}
                      </div>
                      <Space wrap size={[4, 4]} style={{ marginTop: 6 }}>
                        {roomCodes.map((code) => (
                          <Tag key={code} style={{ margin: 0, fontSize: 11 }}>
                            {code}
                          </Tag>
                        ))}
                      </Space>
                    </Card>
                  );
                })}
              </Space>
            )}

            <Divider style={{ margin: '14px 0 10px' }} />

            <Text strong style={{ display: 'block', marginBottom: 8 }}>
              ห้องที่ยังว่าง ({selectedSummary.availableRooms.length} ห้อง)
            </Text>
            <Space wrap size={[6, 6]}>
              {selectedSummary.availableRooms.length === 0 ? (
                <Text type="secondary">ไม่มีห้องว่างในวันนี้</Text>
              ) : (
                selectedSummary.availableRooms.map((r) => (
                  <Tag key={r.id} color="green" style={{ margin: 0 }}>
                    {r.code} ({r.capacity})
                  </Tag>
                ))
              )}
            </Space>
          </div>
        </Card>
      </Col>
    </Row>
  );
};
