import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  DatePicker,
  Input,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  CopyOutlined,
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { Dayjs } from 'dayjs';
import { Booking, PackageItem, Room, UserRole } from '../types';
import { calcNights, formatDateShort, rangesOverlap } from '../utils/bookingUtils';

const { Text } = Typography;
const { RangePicker } = DatePicker;

interface BookingsListViewProps {
  bookings: Booking[];
  rooms: Room[];
  packages: PackageItem[];
  role: UserRole;
  onSelectBooking: (booking: Booking) => void;
  onCreateNew: () => void;
  onEdit: (booking: Booking) => void;
  onDuplicate: (booking: Booking) => void;
}

export const BookingsListView: React.FC<BookingsListViewProps> = ({
  bookings,
  rooms,
  packages,
  role,
  onSelectBooking,
  onCreateNew,
  onEdit,
  onDuplicate,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (q) {
        const hay = `${b.bookingNo} ${b.guestName} ${b.contactName} ${b.contactPhone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (dateRange && dateRange[0] && dateRange[1]) {
        const start = dateRange[0].format('YYYY-MM-DD');
        const endEx = dateRange[1].add(1, 'day').format('YYYY-MM-DD');
        if (!rangesOverlap(b.checkIn, b.checkOut, start, endEx)) return false;
      }
      return true;
    });
  }, [bookings, query, statusFilter, dateRange]);

  return (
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
            prefix={<SearchOutlined />}
            placeholder="ค้นหาชื่อกลุ่ม, เลขที่จอง, เบอร์โทร..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            allowClear
            style={{ width: 260 }}
          />
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            style={{ width: 150 }}
            options={[
              { value: 'ALL', label: 'ทุกสถานะ' },
              { value: 'confirmed', label: 'ยืนยันแล้ว' },
              { value: 'tentative', label: 'รอยืนยัน' },
              { value: 'cancelled', label: 'ยกเลิกแล้ว' },
            ]}
          />
          <RangePicker
            value={dateRange}
            onChange={(v) => setDateRange(v)}
            format="DD/MM/YYYY"
            placeholder={['วันเริ่มต้น', 'วันสิ้นสุด']}
          />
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
        scroll={{ x: 960 }}
        pagination={{ pageSize: 10, showTotal: (t) => `ทั้งหมด ${t} รายการ` }}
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
            title: 'ชื่อคน / กลุ่ม',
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
            width: 200,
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
            width: 190,
            render: (_, row) => {
              const codes = row.rooms
                .map((br) => rooms.find((r) => r.id === br.roomId)?.code)
                .filter(Boolean);
              return (
                <Space wrap size={[4, 4]}>
                  {codes.slice(0, 4).map((c) => (
                    <Tag key={c} style={{ margin: 0 }}>
                      {c}
                    </Tag>
                  ))}
                  {codes.length > 4 && <Tag>+{codes.length - 4}</Tag>}
                </Space>
              );
            },
          },
          {
            title: 'Package / ราคาประมาณ',
            width: 200,
            render: (_, row) => {
              const pkg = packages.find((p) => p.id === row.packageId);
              const price = (pkg?.pricePerPerson ?? 0) * row.numGuests * calcNights(row.checkIn, row.checkOut);
              return (
                <div>
                  <div style={{ fontSize: 13 }}>{pkg?.name || '-'}</div>
                  <Text strong style={{ fontSize: 12, color: '#0f766e' }}>
                    ฿{price.toLocaleString()}
                  </Text>
                </div>
              );
            },
          },
          {
            title: 'สถานะ',
            dataIndex: 'status',
            width: 110,
            render: (status: Booking['status']) =>
              status === 'confirmed' ? (
                <Tag color="success">ยืนยันแล้ว</Tag>
              ) : status === 'tentative' ? (
                <Tag color="warning">รอยืนยัน</Tag>
              ) : (
                <Tag color="default">ยกเลิก</Tag>
              ),
          },
          {
            title: 'จัดการ',
            width: 120,
            fixed: 'right',
            render: (_, row) => (
              <Space size={4}>
                <Button
                  size="small"
                  icon={<EyeOutlined />}
                  onClick={() => onSelectBooking(row)}
                  aria-label={`ดูรายละเอียด ${row.bookingNo}`}
                />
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
  );
};
