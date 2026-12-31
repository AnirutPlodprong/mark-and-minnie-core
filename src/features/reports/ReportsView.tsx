'use client';

import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Progress,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  BarChartOutlined,
  CoffeeOutlined,
  DownloadOutlined,
  HomeOutlined,
  PrinterOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import {
  Booking,
  ExpenseCategory,
  PackageItem,
  PropertyExpense,
  Room,
  RoomBlock,
  UserRole,
} from '@/types';
import { formatThaiFullDate, getBookingFinancials, getDaySummary } from '@/utils';
import { EXPENSE_CATEGORY_META } from '@/features/expenses/ExpensesView';

const { Text, Title } = Typography;

const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

interface ReportsViewProps {
  rooms: Room[];
  bookings: Booking[];
  roomBlocks: RoomBlock[];
  packages: PackageItem[];
  expenses?: PropertyExpense[];
  role?: UserRole;
  onSelectBooking: (booking: Booking) => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  rooms,
  bookings,
  roomBlocks,
  packages,
  expenses = [],
  role = 'staff',
  onSelectBooking,
}) => {
  const [reportDate, setReportDate] = useState<Dayjs>(dayjs());
  const [selectedYear, setSelectedYear] = useState<number>(dayjs().year());
  const dateStr = reportDate.format('YYYY-MM-DD');

  const summary = useMemo(
    () => getDaySummary(dateStr, rooms, bookings, roomBlocks),
    [dateStr, rooms, bookings, roomBlocks]
  );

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

  // Annual Summary (Admin only) — revenue counted by checkIn month
  const annualData = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, idx) => ({
      monthIdx: idx,
      label: `${THAI_MONTHS_SHORT[idx]} ${selectedYear + 543}`,
      bookingsCount: 0,
      revenue: 0,
      received: 0,
      outstanding: 0,
      internalCost: 0,
      propertyExpense: 0,
      netProfit: 0,
    }));

    const expByCategory: Record<ExpenseCategory, number> = {
      water: 0,
      electric: 0,
      laundry: 0,
      general: 0,
    };

    const yearPrefix = `${selectedYear}-`;
    for (const b of bookings) {
      if (b.status === 'cancelled') continue;
      if (!b.checkIn.startsWith(yearPrefix)) continue;
      const m = Number(b.checkIn.slice(5, 7)) - 1;
      if (m < 0 || m > 11) continue;
      const fin = getBookingFinancials(b, packages);
      months[m].bookingsCount += 1;
      months[m].revenue += fin.total;
      months[m].received += fin.paidTotal;
      months[m].outstanding += fin.balance;
      months[m].internalCost += fin.internalCost;
    }

    for (const ex of expenses) {
      if (!ex.expenseDate.startsWith(yearPrefix)) continue;
      const m = Number(ex.expenseDate.slice(5, 7)) - 1;
      if (m < 0 || m > 11) continue;
      months[m].propertyExpense += ex.amount;
      expByCategory[ex.category] += ex.amount;
    }

    for (const m of months) {
      m.netProfit = m.revenue - m.propertyExpense - m.internalCost;
    }

    const totals = months.reduce(
      (acc, m) => ({
        bookingsCount: acc.bookingsCount + m.bookingsCount,
        revenue: acc.revenue + m.revenue,
        received: acc.received + m.received,
        outstanding: acc.outstanding + m.outstanding,
        internalCost: acc.internalCost + m.internalCost,
        propertyExpense: acc.propertyExpense + m.propertyExpense,
        netProfit: acc.netProfit + m.netProfit,
      }),
      {
        bookingsCount: 0,
        revenue: 0,
        received: 0,
        outstanding: 0,
        internalCost: 0,
        propertyExpense: 0,
        netProfit: 0,
      }
    );

    const maxBarVal = Math.max(
      1,
      ...months.map((m) => Math.max(m.revenue, m.propertyExpense + m.internalCost))
    );

    return { months, totals, expByCategory, maxBarVal };
  }, [bookings, packages, expenses, selectedYear]);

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

  const handleExportAnnualCsv = () => {
    const headers = [
      'เดือน',
      'จำนวนการจอง',
      'รายได้รวม',
      'รับเงินแล้ว',
      'ค้างรับ',
      'ค่าใช้จ่ายที่พัก',
      'ต้นทุนดำน้ำ+อาหาร',
      'กำไรสุทธิ',
    ];
    const rows = annualData.months.map((m) =>
      [
        m.label,
        m.bookingsCount,
        m.revenue,
        m.received,
        m.outstanding,
        m.propertyExpense,
        m.internalCost,
        m.netProfit,
      ].join(',')
    );
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `annual-summary-${selectedYear + 543}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    message.success('ดาวน์โหลดรายงานสรุปรายปี CSV เรียบร้อยแล้ว');
  };

  const occupancyPct =
    summary.totalRooms > 0
      ? Math.round((summary.occupiedCount / summary.totalRooms) * 100)
      : 0;

  const yearOptions = useMemo(() => {
    const cur = dayjs().year();
    return [cur - 1, cur, cur + 1].map((y) => ({ value: y, label: `ปี พ.ศ. ${y + 543}` }));
  }, []);

  const dailyContent = (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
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
              รายงานผู้เข้าพักรายวัน (ฝ่ายต้อนรับ &amp; ฝ่ายอาหาร)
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
              Export CSV
            </Button>
          </Space>
        </div>
      </Card>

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
        <Col xs={24} lg={10}>
          <Card
            title="สรุปจำนวนคนตาม Package (ฝ่ายอาหาร)"
            extra={
              <Text type="secondary" style={{ fontSize: 12 }}>
                {formatThaiFullDate(dateStr)}
              </Text>
            }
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
                    strokeColor={
                      day.pct >= 70 ? '#ef4444' : day.pct >= 40 ? '#f59e0b' : '#0f766e'
                    }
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
              width: 135,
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
                    return rm ? <Tag key={rm.id}>{rm.name || rm.code}</Tag> : null;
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

  if (role !== 'admin') {
    return dailyContent;
  }

  const annualContent = (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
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
              สรุปยอดรายได้ ค่าใช้จ่าย และกำไรรายปี
            </Title>
            <Select value={selectedYear} onChange={setSelectedYear} options={yearOptions} style={{ width: 150 }} />
          </Space>
          <Button type="primary" icon={<DownloadOutlined />} onClick={handleExportAnnualCsv}>
            Export รายปี (CSV)
          </Button>
        </div>
        <Text type="secondary" style={{ fontSize: 12 }}>
          * รายได้นับตามเดือนที่เช็กอิน (ไม่รวมรายการยกเลิก) · กำไรสุทธิ = รายได้ − ค่าใช้จ่ายที่พัก − ต้นทุนดำน้ำและอาหาร
        </Text>
      </Card>

      <Row gutter={[12, 12]}>
        <Col xs={12} sm={8} lg={4}>
          <Card size="small" style={{ borderRadius: 10 }}>
            <Statistic title="รายได้รวม" value={annualData.totals.revenue} suffix="฿" valueStyle={{ fontSize: 18, color: '#0f766e', fontWeight: 700 }} />
          </Card>
        </Col>
        <Col xs={12} sm={8} lg={4}>
          <Card size="small" style={{ borderRadius: 10 }}>
            <Statistic title="ค่าใช้จ่ายที่พัก" value={annualData.totals.propertyExpense} suffix="฿" valueStyle={{ fontSize: 18, color: '#dc2626', fontWeight: 700 }} />
          </Card>
        </Col>
        <Col xs={12} sm={8} lg={4}>
          <Card size="small" style={{ borderRadius: 10 }}>
            <Statistic title="ต้นทุนดำน้ำ+อาหาร" value={annualData.totals.internalCost} suffix="฿" valueStyle={{ fontSize: 18, color: '#0369a1', fontWeight: 700 }} />
          </Card>
        </Col>
        <Col xs={12} sm={8} lg={4}>
          <Card size="small" style={{ borderRadius: 10 }}>
            <Statistic
              title="กำไรสุทธิ"
              value={annualData.totals.netProfit}
              suffix="฿"
              valueStyle={{
                fontSize: 18,
                color: annualData.totals.netProfit >= 0 ? '#15803d' : '#dc2626',
                fontWeight: 700,
              }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={8} lg={4}>
          <Card size="small" style={{ borderRadius: 10 }}>
            <Statistic title="รับเงินแล้ว" value={annualData.totals.received} suffix="฿" valueStyle={{ fontSize: 18, color: '#15803d' }} />
          </Card>
        </Col>
        <Col xs={12} sm={8} lg={4}>
          <Card size="small" style={{ borderRadius: 10 }}>
            <Statistic title={`ค้างรับ (${annualData.totals.bookingsCount} จอง)`} value={annualData.totals.outstanding} suffix="฿" valueStyle={{ fontSize: 18, color: '#d97706' }} />
          </Card>
        </Col>
      </Row>

      {/* Bar Chart: Monthly Revenue vs Total Costs */}
      <Card
        title={`กราฟรายได้เทียบต้นทุนและค่าใช้จ่ายรายเดือน (พ.ศ. ${selectedYear + 543})`}
        style={{ borderRadius: 12, borderColor: '#e5eceb' }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(12, minmax(46px, 1fr))',
            gap: 8,
            alignItems: 'end',
            height: 200,
            paddingTop: 12,
            overflowX: 'auto',
          }}
        >
          {annualData.months.map((m) => {
            const revH = Math.round((m.revenue / annualData.maxBarVal) * 150);
            const costTotal = m.propertyExpense + m.internalCost;
            const costH = Math.round((costTotal / annualData.maxBarVal) * 150);
            return (
              <div
                key={m.monthIdx}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 155 }}>
                  <div
                    title={`รายได้: ฿${m.revenue.toLocaleString()}`}
                    style={{
                      width: 14,
                      height: Math.max(2, revH),
                      background: '#0f766e',
                      borderRadius: '4px 4px 0 0',
                    }}
                  />
                  <div
                    title={`ค่าใช้จ่าย+ต้นทุน: ฿${costTotal.toLocaleString()}`}
                    style={{
                      width: 14,
                      height: Math.max(2, costH),
                      background: '#ef6b4a',
                      borderRadius: '4px 4px 0 0',
                    }}
                  />
                </div>
                <div style={{ fontSize: 11, color: '#475569' }}>{THAI_MONTHS_SHORT[m.monthIdx]}</div>
              </div>
            );
          })}
        </div>
        <Space style={{ marginTop: 10, fontSize: 12 }}>
          <span>
            <span style={{ display: 'inline-block', width: 10, height: 10, background: '#0f766e', marginRight: 4 }} />
            รายได้รวม
          </span>
          <span>
            <span style={{ display: 'inline-block', width: 10, height: 10, background: '#ef6b4a', marginRight: 4 }} />
            ค่าใช้จ่ายที่พัก + ต้นทุนดำน้ำ/อาหาร
          </span>
        </Space>
      </Card>

      {/* Expense Breakdown by Category */}
      <Row gutter={[12, 12]}>
        {(['water', 'electric', 'laundry', 'general'] as ExpenseCategory[]).map((cat) => (
          <Col xs={12} sm={6} key={cat}>
            <Card size="small" style={{ borderRadius: 10 }}>
              <Statistic
                title={`ทั้งปี: ${EXPENSE_CATEGORY_META[cat].label}`}
                value={annualData.expByCategory[cat]}
                suffix="฿"
                valueStyle={{ fontSize: 16 }}
              />
            </Card>
          </Col>
        ))}
      </Row>

      {/* 12-Month Table */}
      <Card title="ตารางสรุป 12 เดือน" style={{ borderRadius: 12, borderColor: '#e5eceb' }}>
        <Table
          dataSource={annualData.months}
          rowKey="monthIdx"
          pagination={false}
          size="small"
          scroll={{ x: 820 }}
          columns={[
            { title: 'เดือน', dataIndex: 'label', width: 110 },
            { title: 'การจอง', dataIndex: 'bookingsCount', width: 85, align: 'right' },
            {
              title: 'รายได้',
              dataIndex: 'revenue',
              align: 'right',
              render: (v: number) => `฿${v.toLocaleString()}`,
            },
            {
              title: 'รับแล้ว',
              dataIndex: 'received',
              align: 'right',
              render: (v: number) => <Text type="success">฿{v.toLocaleString()}</Text>,
            },
            {
              title: 'ค้างรับ',
              dataIndex: 'outstanding',
              align: 'right',
              render: (v: number) => (v > 0 ? <Text type="danger">฿{v.toLocaleString()}</Text> : '฿0'),
            },
            {
              title: 'ค่าใช้จ่ายที่พัก',
              dataIndex: 'propertyExpense',
              align: 'right',
              render: (v: number) => `฿${v.toLocaleString()}`,
            },
            {
              title: 'ต้นทุนดำน้ำ+อาหาร',
              dataIndex: 'internalCost',
              align: 'right',
              render: (v: number) => `฿${v.toLocaleString()}`,
            },
            {
              title: 'กำไรสุทธิ',
              dataIndex: 'netProfit',
              align: 'right',
              render: (v: number) => (
                <Text strong style={{ color: v >= 0 ? '#15803d' : '#dc2626' }}>
                  ฿{v.toLocaleString()}
                </Text>
              ),
            },
          ]}
        />
      </Card>
    </Space>
  );

  return (
    <Tabs
      defaultActiveKey="daily"
      items={[
        {
          key: 'daily',
          label: (
            <span>
              <CoffeeOutlined /> รายงานผู้เข้าพักรายวัน
            </span>
          ),
          children: dailyContent,
        },
        {
          key: 'annual',
          label: (
            <span>
              <BarChartOutlined /> สรุปยอดรายปี (Admin)
            </span>
          ),
          children: annualContent,
        },
      ]}
    />
  );
};
