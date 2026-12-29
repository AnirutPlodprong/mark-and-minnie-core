import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Progress,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  CoffeeOutlined,
  DownloadOutlined,
  HomeOutlined,
  PrinterOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { Booking, PackageItem, Room, RoomBlock } from '../types';
import { formatThaiFullDate, getDaySummary } from '../utils/bookingUtils';

const { Text, Title } = Typography;

interface ReportsViewProps {
  rooms: Room[];
  bookings: Booking[];
  roomBlocks: RoomBlock[];
  packages: PackageItem[];
  onSelectBooking: (booking: Booking) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  rooms,
  bookings,
  roomBlocks,
  packages,
  onSelectBooking,
}) => {
  const [reportDate, setReportDate] = useState<Dayjs>(dayjs());
  const dateStr = reportDate.format('YYYY-MM-DD');

  const summary = useMemo(
    () => getDaySummary(dateStr, rooms, bookings, roomBlocks),
    [dateStr, rooms, bookings, roomBlocks]
  );

  // Package breakdown for Kitchen / Reception
  const packageBreakdown = useMemo(() => {
    const map = new Map<number, { pkg: PackageItem; groups: number; guests: number }>();
    for (const b of summary.bookings) {
      const pkg = packages.find((p) => p.id === b.packageId);
      if (!pkg) continue;
      const cur = map.get(pkg.id) ?? { pkg, groups: 0, guests: 0 };
      cur.groups += 1;
      cur.guests += b.numGuests;
      map.set(pkg.id, cur);
    }
    return Array.from(map.values());
  }, [summary.bookings, packages]);

  // 7-day occupancy preview
  const next7Days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = reportDate.add(i, 'day');
      const s = getDaySummary(d.format('YYYY-MM-DD'), rooms, bookings, roomBlocks);
      const pct = s.totalRooms > 0 ? Math.round((s.occupiedCount / s.totalRooms) * 100) : 0;
      return {
        date: d.format('DD/MM'),
        occupied: s.occupiedCount,
        total: s.totalRooms,
        guests: s.totalGuests,
        pct,
      };
    });
  }, [reportDate, rooms, bookings, roomBlocks]);

  const handleExportCsv = () => {
    const headers = ['เลขที่จอง', 'กลุ่ม/ผู้เข้าพัก', 'จำนวนคน', 'ห้องพัก', 'Package', 'สถานะ', 'หมายเหตุ'];
    const rows = summary.bookings.map((b) => {
      const pkg = packages.find((p) => p.id === b.packageId)?.name ?? '';
      const codes = b.rooms.map((br) => rooms.find((r) => r.id === br.roomId)?.code).join(' ');
      return [b.bookingNo, b.guestName, b.numGuests, codes, pkg, b.status, b.note ?? '']
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',');
    });
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daily-guests-${dateStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    message.success('ดาวน์โหลดไฟล์รายงาน CSV เรียบร้อยแล้ว');
  };

  const occupancyPct =
    summary.totalRooms > 0
      ? Math.round((summary.occupiedCount / summary.totalRooms) * 100)
      : 0;

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      {/* Header & Controls */}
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
          <Space>
            <Title level={5} style={{ margin: 0 }}>
              รายงานผู้เข้าพักรายวัน (ฝ่ายต้อนรับ & ฝ่ายอาหาร)
            </Title>
            <DatePicker
              value={reportDate}
              onChange={(d) => d && setReportDate(d)}
              format="DD/MM/YYYY"
              allowClear={false}
            />
          </Space>

          <Space>
            <Button icon={<PrinterOutlined />} onClick={() => window.print()}>
              พิมพ์รายงาน
            </Button>
            <Button type="primary" icon={<DownloadOutlined />} onClick={handleExportCsv}>
              Export Excel (CSV)
            </Button>
          </Space>
        </div>
      </Card>

      {/* KPI Row */}
      <Row gutter={[16, 16]}>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12, borderColor: '#e5eceb' }}>
            <Statistic
              title="ผู้เข้าพักรวม"
              value={summary.totalGuests}
              suffix="คน"
              prefix={<TeamOutlined style={{ color: '#0f766e' }} />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12, borderColor: '#e5eceb' }}>
            <Statistic
              title="ห้องที่มีผู้เข้าพัก"
              value={summary.occupiedCount}
              suffix={`/ ${summary.totalRooms} ห้อง`}
              prefix={<HomeOutlined style={{ color: '#2563eb' }} />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12, borderColor: '#e5eceb' }}>
            <Statistic
              title="อัตราการเข้าพัก (Occupancy)"
              value={occupancyPct}
              suffix="%"
              valueStyle={{ color: occupancyPct >= 70 ? '#dc2626' : '#0f766e' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card style={{ borderRadius: 12, borderColor: '#e5eceb' }}>
            <Statistic
              title="จำนวนกลุ่มที่เข้าพัก"
              value={summary.bookings.length}
              suffix="กลุ่ม"
              prefix={<CoffeeOutlined style={{ color: '#d97706' }} />}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        {/* Package / Food Summary */}
        <Col xs={24} lg={10}>
          <Card
            title="สรุปจำนวนคนตาม Package (ฝ่ายอาหาร)"
            extra={<Text type="secondary" style={{ fontSize: 12 }}>{formatThaiFullDate(dateStr)}</Text>}
            style={{ borderRadius: 12, borderColor: '#e5eceb', height: '100%' }}
          >
            {packageBreakdown.length === 0 ? (
              <Text type="secondary">ไม่มีผู้เข้าพักในวันที่เลือก</Text>
            ) : (
              <Space direction="vertical" size={10} style={{ width: '100%' }}>
                {packageBreakdown.map((item) => (
                  <div
                    key={item.pkg.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: '#f8fafb',
                      border: '1px solid #eef2f2',
                    }}
                  >
                    <div>
                      <Text strong>{item.pkg.name}</Text>
                      <div style={{ fontSize: 12, color: '#64748b' }}>
                        {item.groups} กลุ่ม · {item.pkg.description}
                      </div>
                    </div>
                    <Tag color="cyan" style={{ fontSize: 14, padding: '4px 10px' }}>
                      {item.guests} คน
                    </Tag>
                  </div>
                ))}
              </Space>
            )}

            {summary.bookings.some((b) => b.note) && (
              <Alert
                type="warning"
                showIcon
                style={{ marginTop: 14 }}
                message="หมายเหตุสำคัญ / แพ้อาหาร"
                description={
                  <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                    {summary.bookings
                      .filter((b) => b.note)
                      .map((b) => (
                        <li key={b.id}>
                          <strong>{b.guestName}:</strong> {b.note}
                        </li>
                      ))}
                  </ul>
                }
              />
            )}
          </Card>
        </Col>

        {/* 7-day Occupancy Trend */}
        <Col xs={24} lg={14}>
          <Card
            title="แนวโน้มอัตราการเข้าพัก 7 วันถัดไป"
            style={{ borderRadius: 12, borderColor: '#e5eceb', height: '100%' }}
          >
            <Space direction="vertical" size={12} style={{ width: '100%' }}>
              {next7Days.map((day) => (
                <div
                  key={day.date}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '64px 1fr 120px',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <Text strong>{day.date}</Text>
                  <Progress
                    percent={day.pct}
                    strokeColor={day.pct >= 70 ? '#ef4444' : day.pct >= 40 ? '#f59e0b' : '#0f766e'}
                  />
                  <Text type="secondary" style={{ fontSize: 12, textAlign: 'right' }}>
                    {day.occupied}/{day.total} ห้อง ({day.guests} คน)
                  </Text>
                </div>
              ))}
            </Space>
          </Card>
        </Col>
      </Row>

      {/* Daily Guest List Table */}
      <Card
        title={`รายชื่อกลุ่มผู้เข้าพักประจำวันที่ ${formatThaiFullDate(dateStr)}`}
        style={{ borderRadius: 12, borderColor: '#e5eceb' }}
      >
        <Table
          dataSource={summary.bookings}
          rowKey="id"
          pagination={false}
          size="middle"
          scroll={{ x: 760 }}
          columns={[
            {
              title: 'เลขที่จอง',
              dataIndex: 'bookingNo',
              width: 130,
              render: (no: string, row) => (
                <Button type="link" style={{ padding: 0 }} onClick={() => onSelectBooking(row)}>
                  {no}
                </Button>
              ),
            },
            {
              title: 'กลุ่ม / ผู้เข้าพัก',
              dataIndex: 'guestName',
              render: (name: string, row) => (
                <div>
                  <Text strong>{name}</Text>
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    ติดต่อ: {row.contactName} ({row.contactPhone})
                  </div>
                </div>
              ),
            },
            {
              title: 'จำนวนคน',
              dataIndex: 'numGuests',
              width: 100,
              render: (n: number) => <Tag color="blue">{n} คน</Tag>,
            },
            {
              title: 'ห้องพัก',
              render: (_, row) => (
                <Space wrap size={[4, 4]}>
                  {row.rooms.map((br) => {
                    const rm = rooms.find((r) => r.id === br.roomId);
                    return rm ? <Tag key={rm.id}>{rm.code}</Tag> : null;
                  })}
                </Space>
              ),
            },
            {
              title: 'Package',
              render: (_, row) => packages.find((p) => p.id === row.packageId)?.name || '-',
            },
            {
              title: 'หมายเหตุ',
              dataIndex: 'note',
              render: (note?: string) => note || <Text type="secondary">-</Text>,
            },
          ]}
        />
      </Card>
    </Space>
  );
};
