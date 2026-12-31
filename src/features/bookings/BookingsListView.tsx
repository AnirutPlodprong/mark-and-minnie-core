'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  Card,
  Col,
  DatePicker,
  Input,
  type InputRef,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  CopyOutlined,
  EditOutlined,
  EyeOutlined,
  FileTextOutlined,
  LeftOutlined,
  PlusOutlined,
  RightOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { Booking, PackageItem, Room, UserRole } from '@/types';
import {
  calcNights,
  formatDateShort,
  formatThaiMonthYear,
  getBookingFinancials,
  isDateInBookingInclusiveOut,
  rangesOverlap,
} from '@/utils';

const { Text } = Typography;

interface BookingsListViewProps {
  bookings: Booking[];
  rooms: Room[];
  packages: PackageItem[];
  role: UserRole;
  focusSearchTrigger?: number;
  onSelectBooking: (booking: Booking) => void;
  onCreateNew: () => void;
  onEdit: (booking: Booking) => void;
  onDuplicate: (booking: Booking) => void;
  onOpenDocument?: (booking: Booking) => void;
}

export const BookingsListView: React.FC<BookingsListViewProps> = ({
  bookings,
  rooms,
  packages,
  role,
  focusSearchTrigger,
  onSelectBooking,
  onCreateNew,
  onEdit,
  onDuplicate,
  onOpenDocument,
}) => {
  const [viewMonth, setViewMonth] = useState<Dayjs>(dayjs().startOf('month'));
  const [showAllMonths, setShowAllMonths] = useState<boolean>(false);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [singleDate, setSingleDate] = useState<Dayjs | null>(null);
  const searchInputRef = useRef<InputRef>(null);

  useEffect(() => {
    if (focusSearchTrigger && focusSearchTrigger > 0) {
      setShowAllMonths(true);
      setTimeout(() => searchInputRef.current?.focus(), 60);
    }
  }, [focusSearchTrigger]);

  const monthStart = viewMonth.startOf('month').format('YYYY-MM-DD');
  const monthEndEx = viewMonth.add(1, 'month').startOf('month').format('YYYY-MM-DD');

  // Monthly financial summary (bookings whose checkIn falls in viewMonth — matches artifact rule)
  const monthlyFinance = useMemo(() => {
    let totalBooked = 0;
    let totalReceived = 0;
    let totalOutstanding = 0;
    let totalInternalCost = 0;
    let pendingDepositCount = 0;

    for (const b of bookings) {
      if (b.status === 'cancelled') continue;
      if (b.checkIn < monthStart || b.checkIn >= monthEndEx) continue;
      const fin = getBookingFinancials(b, packages);
      totalBooked += fin.total;
      totalReceived += fin.paidTotal;
      totalOutstanding += fin.balance;
      totalInternalCost += fin.internalCost;
      if (b.status === 'tentative') pendingDepositCount += 1;
    }

    return {
      totalBooked,
      totalReceived,
      totalOutstanding,
      totalInternalCost,
      pendingDepositCount,
    };
  }, [bookings, packages, monthStart, monthEndEx]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const hasSearch = q.length > 0 || Boolean(singleDate);

    return bookings.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;

      if (q) {
        const roomNames = b.rooms
          .map((br) => {
            const r = rooms.find((item) => item.id === br.roomId);
            return r ? `${r.code} ${r.name}` : '';
          })
          .join(' ');
        const hay =
          `${b.bookingNo} ${b.guestName} ${b.contactName} ${b.contactPhone} ${roomNames} ${b.note || ''} ${b.customerAddress} ${b.customerTaxId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (singleDate) {
        const dStr = singleDate.format('YYYY-MM-DD');
        if (!isDateInBookingInclusiveOut(dStr, b)) return false;
      } else if (!showAllMonths && !hasSearch) {
        if (!rangesOverlap(b.checkIn, b.checkOut, monthStart, monthEndEx)) return false;
      }

      return true;
    });
  }, [bookings, rooms, query, statusFilter, singleDate, showAllMonths, monthStart, monthEndEx]);

  const handleClearSearch = () => {
    setQuery('');
    setSingleDate(null);
    setStatusFilter('ALL');
  };

  return (
    <Space direction="vertical" size={14} style={{ width: '100%' }}>
      {/* Month selector + 5 Financial KPI Cards (Admin only) */}
      {role === 'admin' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <Space>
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
              <Button
                type={showAllMonths ? 'primary' : 'default'}
                onClick={() => setShowAllMonths((p) => !p)}
              >
                {showAllMonths ? 'แสดงทุกเดือน' : 'แสดงเฉพาะเดือนนี้'}
              </Button>
            </Space>
            <Text type="secondary" style={{ fontSize: 12 }}>
              * สรุปยอดด้านล่างนับจากการจองที่เช็กอินในเดือน {formatThaiMonthYear(viewMonth)}
            </Text>
          </div>

          <Row gutter={[10, 10]}>
            <Col xs={12} sm={8} lg={5}>
              <Card size="small" style={{ borderRadius: 10, borderColor: '#e5eceb' }}>
                <Statistic
                  title="ยอดจองเช็กอินเดือนนี้"
                  value={monthlyFinance.totalBooked}
                  suffix="฿"
                  valueStyle={{ fontSize: 18, fontWeight: 700, color: '#0f172a' }}
                />
              </Card>
            </Col>
            <Col xs={12} sm={8} lg={5}>
              <Card size="small" style={{ borderRadius: 10, borderColor: '#e5eceb' }}>
                <Statistic
                  title="รับเงินแล้ว"
                  value={monthlyFinance.totalReceived}
                  suffix="฿"
                  valueStyle={{ fontSize: 18, fontWeight: 700, color: '#15803d' }}
                />
              </Card>
            </Col>
            <Col xs={12} sm={8} lg={5}>
              <Card size="small" style={{ borderRadius: 10, borderColor: '#e5eceb' }}>
                <Statistic
                  title="ค้างชำระ"
                  value={monthlyFinance.totalOutstanding}
                  suffix="฿"
                  valueStyle={{ fontSize: 18, fontWeight: 700, color: '#dc2626' }}
                />
              </Card>
            </Col>
            <Col xs={12} sm={12} lg={5}>
              <Card size="small" style={{ borderRadius: 10, borderColor: '#e5eceb' }}>
                <Statistic
                  title="ต้นทุนดำน้ำ+อาหาร"
                  value={monthlyFinance.totalInternalCost}
                  suffix="฿"
                  valueStyle={{ fontSize: 18, fontWeight: 700, color: '#0369a1' }}
                />
              </Card>
            </Col>
            <Col xs={24} sm={12} lg={4}>
              <Card size="small" style={{ borderRadius: 10, borderColor: '#e5eceb' }}>
                <Statistic
                  title="รอโอนมัดจำ"
                  value={monthlyFinance.pendingDepositCount}
                  suffix="รายการ"
                  valueStyle={{ fontSize: 18, fontWeight: 700, color: '#d97706' }}
                />
              </Card>
            </Col>
          </Row>
        </>
      )}

      <Card styles={{ body: { padding: 16 } }} style={{ borderRadius: 12, borderColor: '#e5eceb' }}>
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
            <Input
              ref={searchInputRef}
              prefix={<SearchOutlined />}
              placeholder="ค้นหาทุกเดือน: ชื่อ เบอร์โทร ห้อง หมายเหตุ เลขภาษี..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              allowClear
              style={{ width: 310 }}
            />
            <DatePicker
              value={singleDate}
              onChange={(v) => setSingleDate(v)}
              format="DD/MM/YYYY"
              placeholder="ค้นหาตามวันที่"
            />
            <Select
              value={statusFilter}
              onChange={setStatusFilter}
              style={{ width: 145 }}
              options={[
                { value: 'ALL', label: 'ทุกสถานะ' },
                { value: 'confirmed', label: 'ยืนยันแล้ว' },
                { value: 'tentative', label: 'รอโอนมัดจำ' },
                { value: 'cancelled', label: 'ยกเลิกแล้ว' },
              ]}
            />
            {(query || singleDate || statusFilter !== 'ALL') && (
              <Button onClick={handleClearSearch}>ล้างการค้นหา</Button>
            )}
          </Space>

          {role === 'admin' && (
            <Button type="primary" icon={<PlusOutlined />} onClick={onCreateNew}>
              สร้างการจองใหม่
            </Button>
          )}
        </div>

        <Table
          dataSource={filtered}
          rowKey="id"
          size="middle"
          scroll={{ x: 1040 }}
          locale={{ emptyText: 'ยังไม่มีการจองในเงื่อนไขที่เลือก' }}
          pagination={{ pageSize: 12, showTotal: (t) => `ทั้งหมด ${t} รายการ` }}
          columns={[
            {
              title: 'เลขที่จอง',
              dataIndex: 'bookingNo',
              width: 140,
              render: (no: string, row) => (
                <Space size={6}>
                  <span
                    style={{
                      display: 'inline-block',
                      width: 10,
                      height: 10,
                      borderRadius: 3,
                      backgroundColor: row.color,
                    }}
                  />
                  <Button type="link" style={{ padding: 0 }} onClick={() => onSelectBooking(row)}>
                    {no}
                  </Button>
                </Space>
              ),
            },
            {
              title: 'ลูกค้า / กลุ่ม',
              dataIndex: 'guestName',
              render: (name: string, row) => (
                <div>
                  <Text strong>{name}</Text>
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    {row.contactName || '-'} · {row.contactPhone || '-'}
                  </div>
                </div>
              ),
            },
            {
              title: 'ช่วงวันเข้าพัก',
              width: 185,
              sorter: (a, b) => a.checkIn.localeCompare(b.checkIn),
              render: (_, row) => (
                <div>
                  <div>
                    {formatDateShort(row.checkIn)} – {formatDateShort(row.checkOut)}
                  </div>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {calcNights(row.checkIn, row.checkOut)} คืน · {row.numGuests} คน
                  </Text>
                </div>
              ),
            },
            {
              title: 'ห้องพัก',
              width: 175,
              render: (_, row) => {
                const labels = row.rooms
                  .map((br) => {
                    const rm = rooms.find((r) => r.id === br.roomId);
                    return rm?.name || rm?.code;
                  })
                  .filter(Boolean);
                return (
                  <Space wrap size={[4, 4]}>
                    {labels.slice(0, 3).map((c) => (
                      <Tag key={c} style={{ margin: 0 }}>
                        {c}
                      </Tag>
                    ))}
                    {labels.length > 3 && <Tag>+{labels.length - 3}</Tag>}
                  </Space>
                );
              },
            },
            ...(role === 'admin'
              ? [
                  {
                    title: 'ยอดรวม / การชำระ',
                    width: 190,
                    render: (_: unknown, row: Booking) => {
                      const fin = getBookingFinancials(row, packages);
                      return (
                        <div>
                          <Text strong style={{ color: '#0f766e' }}>
                            ฿{fin.total.toLocaleString()}
                          </Text>
                          <div style={{ fontSize: 11, color: '#64748b' }}>
                            รับแล้ว ฿{fin.paidTotal.toLocaleString()}
                            {fin.balance > 0 ? (
                              <span style={{ color: '#dc2626' }}>
                                {' '}
                                · ค้าง ฿{fin.balance.toLocaleString()}
                              </span>
                            ) : fin.isFullyPaid ? (
                              <span style={{ color: '#15803d' }}> · ครบแล้ว</span>
                            ) : null}
                          </div>
                        </div>
                      );
                    },
                  },
                ]
              : []),
            {
              title: 'สถานะ',
              dataIndex: 'status',
              width: 115,
              render: (status: Booking['status']) =>
                status === 'confirmed' ? (
                  <Tag color="success">ยืนยันแล้ว</Tag>
                ) : status === 'tentative' ? (
                  <Tag color="warning">รอโอนมัดจำ</Tag>
                ) : (
                  <Tag color="default">ยกเลิก</Tag>
                ),
            },
            {
              title: 'จัดการ',
              width: 150,
              fixed: 'right',
              render: (_, row) => (
                <Space size={4}>
                  <Button
                    size="small"
                    icon={<EyeOutlined />}
                    onClick={() => onSelectBooking(row)}
                    aria-label={`ดูรายละเอียด ${row.bookingNo}`}
                  />
                  {role === 'admin' && row.status !== 'cancelled' && onOpenDocument && (
                    <Button
                      size="small"
                      icon={<FileTextOutlined />}
                      onClick={() => onOpenDocument(row)}
                      title="ออกเอกสาร"
                      aria-label={`ออกเอกสาร ${row.bookingNo}`}
                    />
                  )}
                  {role === 'admin' && row.status !== 'cancelled' && (
                    <Button
                      size="small"
                      icon={<EditOutlined />}
                      onClick={() => onEdit(row)}
                      aria-label={`แก้ไข ${row.bookingNo}`}
                    />
                  )}
                  {role === 'admin' && (
                    <Button
                      size="small"
                      icon={<CopyOutlined />}
                      onClick={() => onDuplicate(row)}
                      aria-label={`คัดลอก ${row.bookingNo}`}
                    />
                  )}
                </Space>
              ),
            },
          ]}
        />
      </Card>
    </Space>
  );
};
