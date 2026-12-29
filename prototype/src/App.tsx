import React, { useEffect, useState } from 'react';
import {
  Avatar,
  Badge,
  Button,
  ConfigProvider,
  Layout,
  Menu,
  Segmented,
  Space,
  Tag,
  Typography,
  message,
} from 'antd';
import thTH from 'antd/locale/th_TH';
import {
  AppstoreOutlined,
  BarChartOutlined,
  CalendarOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  PlusOutlined,
  SettingOutlined,
  TableOutlined,
  UnorderedListOutlined,
  UserOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import 'dayjs/locale/th';
import {
  AuditLog,
  Booking,
  PackageItem,
  Room,
  RoomBlock,
  UserRole,
} from './types';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_BOOKINGS,
  INITIAL_PACKAGES,
  INITIAL_ROOM_BLOCKS,
  INITIAL_ROOMS,
  INITIAL_USERS,
} from './data/mockData';
import { CalendarView } from './components/CalendarView';
import { RoomMapView } from './components/RoomMapView';
import { AvailabilityView } from './components/AvailabilityView';
import { BookingsListView } from './components/BookingsListView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { BookingDetailDrawer } from './components/BookingDetailDrawer';
import { BookingFormInitial, BookingFormModal } from './components/BookingFormModal';

dayjs.locale('th');

const { Header, Sider, Content } = Layout;
const { Text, Title } = Typography;

type NavKey = 'calendar' | 'room-map' | 'availability' | 'bookings' | 'reports' | 'settings';

const PAGE_META: Record<NavKey, { title: string; subtitle: string }> = {
  calendar: {
    title: 'ปฏิทินการเข้าพัก (Calendar View)',
    subtitle: 'คลิกวันที่เพื่อดูกลุ่มผู้เข้าพัก ห้องที่ใช้ และห้องที่ยังว่าง',
  },
  'room-map': {
    title: 'ผังห้องพัก (Room Map View)',
    subtitle: 'เลือกอาคารและชั้น คลิกห้องเพื่อดูตารางการจองของห้องนั้น',
  },
  availability: {
    title: 'ตรวจสอบห้องว่าง (Availability / Timeline)',
    subtitle: 'สลับดูแบบตาราง Timeline ตามห้อง หรือสรุปรายวัน พร้อมค้นหาตามจำนวนคน',
  },
  bookings: {
    title: 'รายการจองทั้งหมด (Bookings)',
    subtitle: 'ค้นหา ดูรายละเอียด แก้ไข คัดลอก หรือยกเลิกการจอง',
  },
  reports: {
    title: 'รายงานผู้เข้าพักรายวัน (Reports)',
    subtitle: 'สรุปยอดผู้เข้าพักตาม Package สำหรับฝ่ายต้อนรับและฝ่ายอาหาร',
  },
  settings: {
    title: 'ตั้งค่าระบบและข้อมูลหลัก (Settings)',
    subtitle: 'จัดการห้องพัก ปิดห้องชั่วคราว Package ผู้ใช้งาน และ Audit Log',
  },
};

export function App() {
  const [activeNav, setActiveNav] = useState<NavKey>('calendar');
  const [collapsed, setCollapsed] = useState(false);
  const [role, setRole] = useState<UserRole>('admin');

  // Core Prototype State
  const [rooms, setRooms] = useState<Room[]>(INITIAL_ROOMS);
  const [packages, setPackages] = useState<PackageItem[]>(INITIAL_PACKAGES);
  const [bookings, setBookings] = useState<Booking[]>(INITIAL_BOOKINGS);
  const [roomBlocks, setRoomBlocks] = useState<RoomBlock[]>(INITIAL_ROOM_BLOCKS);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(INITIAL_AUDIT_LOGS);

  // Modals & Drawers
  const [selectedBookingId, setSelectedBookingId] = useState<number | null>(null);
  const [formInitial, setFormInitial] = useState<BookingFormInitial | null>(null);

  const selectedBooking = bookings.find((b) => b.id === selectedBookingId) ?? null;

  // Keep document title updated for accessibility
  useEffect(() => {
    document.title = `${PAGE_META[activeNav].title} | Mark & Minnie Core`;
  }, [activeNav]);

  // If switched to staff while on settings, return to calendar
  useEffect(() => {
    if (role === 'staff' && activeNav === 'settings') {
      setActiveNav('calendar');
    }
  }, [role, activeNav]);

  const appendAudit = (entry: Omit<AuditLog, 'id' | 'createdAt'>) => {
    setAuditLogs((prev) => [
      {
        ...entry,
        id: prev.length > 0 ? Math.max(...prev.map((l) => l.id)) + 1 : 1,
        createdAt: dayjs().format('YYYY-MM-DD HH:mm'),
      },
      ...prev,
    ]);
  };

  const handleBookingSubmit = (
    data: Omit<Booking, 'id' | 'bookingNo' | 'createdBy' | 'createdAt'>,
    editId?: number
  ) => {
    const nowStr = dayjs().format('YYYY-MM-DD HH:mm');
    const roomCodes = data.rooms
      .map((br) => rooms.find((r) => r.id === br.roomId)?.code)
      .filter(Boolean)
      .join(', ');

    if (editId) {
      const existing = bookings.find((b) => b.id === editId);
      setBookings((prev) =>
        prev.map((b) =>
          b.id === editId
            ? { ...b, ...data, updatedBy: 'admin01', updatedAt: nowStr }
            : b
        )
      );
      appendAudit({
        user: 'admin01',
        action: 'update',
        entity: 'bookings',
        entityLabel: existing?.bookingNo ?? `#${editId}`,
        summary: `แก้ไขการจอง ${data.guestName} (${data.checkIn} ถึง ${data.checkOut}, ห้อง: ${roomCodes})`,
      });
      message.success(`บันทึกการแก้ไข ${existing?.bookingNo} เรียบร้อยแล้ว`);
    } else {
      const nextId = bookings.length > 0 ? Math.max(...bookings.map((b) => b.id)) + 1 : 1;
      const bookingNo = `BK-${dayjs().year()}-${String(nextId).padStart(4, '0')}`;
      const newBooking: Booking = {
        ...data,
        id: nextId,
        bookingNo,
        createdBy: 'admin01',
        createdAt: nowStr,
      };
      setBookings((prev) => [newBooking, ...prev]);
      appendAudit({
        user: 'admin01',
        action: 'create',
        entity: 'bookings',
        entityLabel: bookingNo,
        summary: `สร้างการจองใหม่ ${data.guestName} จำนวน ${data.rooms.length} ห้อง (${data.numGuests} คน)`,
      });
      message.success(`บันทึกการจอง ${bookingNo} สำเร็จ!`);
      setSelectedBookingId(nextId);
    }
  };

  const handleCancelBooking = (bookingId: number, reason: string) => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) return;
    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: 'cancelled',
              cancelReason: reason,
              updatedBy: 'admin01',
              updatedAt: dayjs().format('YYYY-MM-DD HH:mm'),
            }
          : b
      )
    );
    appendAudit({
      user: 'admin01',
      action: 'cancel',
      entity: 'bookings',
      entityLabel: target.bookingNo,
      summary: `ยกเลิกการจอง ${target.guestName} — เหตุผล: ${reason}`,
    });
  };

  const menuItems = [
    { key: 'calendar', icon: <CalendarOutlined />, label: 'ปฏิทิน (Calendar)' },
    { key: 'room-map', icon: <AppstoreOutlined />, label: 'ผังห้อง (Room Map)' },
    { key: 'availability', icon: <TableOutlined />, label: 'ห้องว่าง (Timeline)' },
    { key: 'bookings', icon: <UnorderedListOutlined />, label: 'รายการจอง' },
    { key: 'reports', icon: <BarChartOutlined />, label: 'รายงานรายวัน' },
    ...(role === 'admin'
      ? [{ key: 'settings', icon: <SettingOutlined />, label: 'ตั้งค่า & ข้อมูลหลัก' }]
      : []),
  ];

  const activeTentativeCount = bookings.filter((b) => b.status === 'tentative').length;

  return (
    <ConfigProvider
      locale={thTH}
      theme={{
        token: {
          colorPrimary: '#0f766e',
          borderRadius: 8,
          fontFamily:
            "'Noto Sans Thai', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        },
      }}
    >
      <a href="#main-content" className="skip-link">
        ข้ามไปยังเนื้อหาหลัก
      </a>

      <Layout style={{ minHeight: '100dvh' }}>
        <Sider
          collapsible
          collapsed={collapsed}
          onCollapse={setCollapsed}
          breakpoint="lg"
          width={236}
          theme="light"
          style={{
            borderRight: '1px solid #e5eceb',
            position: 'sticky',
            top: 0,
            height: '100dvh',
            overflowY: 'auto',
          }}
        >
          {/* Brand Logo */}
          <div
            style={{
              height: 64,
              display: 'flex',
              alignItems: 'center',
              justifyContent: collapsed ? 'center' : 'flex-start',
              paddingInline: collapsed ? 8 : 18,
              borderBottom: '1px solid #eef2f2',
              gap: 10,
            }}
          >
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #0f766e 0%, #14b8a6 100%)',
                color: '#fff',
                display: 'grid',
                placeItems: 'center',
                fontWeight: 700,
                fontSize: 15,
                flexShrink: 0,
              }}
            >
              M&M
            </div>
            {!collapsed && (
              <div style={{ lineHeight: 1.2, overflow: 'hidden' }}>
                <div style={{ fontWeight: 700, fontSize: 14, color: '#142423' }}>
                  Mark &amp; Minnie Core
                </div>
                <div style={{ fontSize: 11, color: '#64748b' }}>Booking Module</div>
              </div>
            )}
          </div>

          <nav aria-label="เมนูหลัก">
            <Menu
              mode="inline"
              selectedKeys={[activeNav]}
              onClick={({ key }) => setActiveNav(key as NavKey)}
              items={menuItems}
              style={{ borderInlineEnd: 0, marginTop: 8 }}
            />
          </nav>

          {!collapsed && (
            <div style={{ padding: 14, marginTop: 12 }}>
              <div
                style={{
                  padding: 12,
                  borderRadius: 10,
                  background: '#f0fdfa',
                  border: '1px solid #ccfbf1',
                  fontSize: 12,
                }}
              >
                <div style={{ fontWeight: 600, color: '#0f766e', marginBottom: 4 }}>
                  สถานะระบบตัวอย่าง
                </div>
                <div style={{ color: '#475569' }}>
                  ห้องทั้งหมด: <strong>{rooms.filter((r) => r.isActive).length} ห้อง</strong>
                </div>
                <div style={{ color: '#475569' }}>
                  รายการรอยืนยัน:{' '}
                  <Badge count={activeTentativeCount} color="#d97706" showZero />
                </div>
              </div>
            </div>
          )}
        </Sider>

        <Layout>
          <Header
            style={{
              background: '#ffffff',
              borderBottom: '1px solid #e5eceb',
              paddingInline: 20,
              height: 'auto',
              minHeight: 64,
              lineHeight: 'normal',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              paddingBlock: 10,
              position: 'sticky',
              top: 0,
              zIndex: 10,
            }}
          >
            <Space size={12} align="center">
              <Button
                type="text"
                icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                onClick={() => setCollapsed(!collapsed)}
                aria-label={collapsed ? 'ขยายเมนูด้านข้าง' : 'ย่อเมนูด้านข้าง'}
              />
              <div>
                <Title level={4} style={{ margin: 0, fontSize: 17 }}>
                  {PAGE_META[activeNav].title}
                </Title>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {PAGE_META[activeNav].subtitle}
                </Text>
              </div>
            </Space>

            <Space wrap size={10}>
              {/* Demo Role Switcher */}
              <Space size={6}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  มุมมองสิทธิ์:
                </Text>
                <Segmented
                  size="small"
                  value={role}
                  onChange={(v) => {
                    setRole(v as UserRole);
                    message.info(
                      v === 'admin'
                        ? 'สลับเป็นสิทธิ์ Admin (จัดการข้อมูลได้ทั้งหมด)'
                        : 'สลับเป็นสิทธิ์ Staff (ดูข้อมูลอย่างเดียว)'
                    );
                  }}
                  options={[
                    { label: 'Admin', value: 'admin' },
                    { label: 'Staff', value: 'staff' },
                  ]}
                />
              </Space>

              {role === 'admin' && (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => setFormInitial({ mode: 'create' })}
                >
                  สร้างการจอง
                </Button>
              )}

              <Space size={6} style={{ paddingLeft: 4 }}>
                <Avatar
                  size="small"
                  icon={<UserOutlined />}
                  style={{ backgroundColor: role === 'admin' ? '#0f766e' : '#3b82f6' }}
                />
                <Tag color={role === 'admin' ? 'cyan' : 'blue'} style={{ margin: 0 }}>
                  {role === 'admin' ? 'admin01' : 'staff_front'}
                </Tag>
              </Space>
            </Space>
          </Header>

          <Content
            id="main-content"
            tabIndex={-1}
            style={{ padding: 20, maxWidth: 1560, width: '100%', marginInline: 'auto' }}
          >
            {activeNav === 'calendar' && (
              <CalendarView
                rooms={rooms}
                bookings={bookings}
                roomBlocks={roomBlocks}
                packages={packages}
                role={role}
                onSelectBooking={(b) => setSelectedBookingId(b.id)}
                onCreateBookingForDate={(dateStr) =>
                  setFormInitial({
                    mode: 'create',
                    presetCheckIn: dateStr,
                    presetCheckOut: dayjs(dateStr).add(2, 'day').format('YYYY-MM-DD'),
                  })
                }
              />
            )}

            {activeNav === 'room-map' && (
              <RoomMapView
                rooms={rooms}
                bookings={bookings}
                roomBlocks={roomBlocks}
                role={role}
                onSelectBooking={(b) => setSelectedBookingId(b.id)}
                onCreateBookingForRoom={(roomId, dateStr) =>
                  setFormInitial({
                    mode: 'create',
                    presetCheckIn: dateStr,
                    presetCheckOut: dayjs(dateStr).add(2, 'day').format('YYYY-MM-DD'),
                    presetRoomIds: [roomId],
                  })
                }
              />
            )}

            {activeNav === 'availability' && (
              <AvailabilityView
                rooms={rooms}
                bookings={bookings}
                roomBlocks={roomBlocks}
                role={role}
                onSelectBooking={(b) => setSelectedBookingId(b.id)}
                onQuickBook={({ checkIn, checkOut, roomIds }) =>
                  setFormInitial({
                    mode: 'create',
                    presetCheckIn: checkIn,
                    presetCheckOut: checkOut,
                    presetRoomIds: roomIds,
                  })
                }
              />
            )}

            {activeNav === 'bookings' && (
              <BookingsListView
                bookings={bookings}
                rooms={rooms}
                packages={packages}
                role={role}
                onSelectBooking={(b) => setSelectedBookingId(b.id)}
                onCreateNew={() => setFormInitial({ mode: 'create' })}
                onEdit={(b) => setFormInitial({ mode: 'edit', booking: b })}
                onDuplicate={(b) => setFormInitial({ mode: 'duplicate', booking: b })}
              />
            )}

            {activeNav === 'reports' && (
              <ReportsView
                rooms={rooms}
                bookings={bookings}
                roomBlocks={roomBlocks}
                packages={packages}
                onSelectBooking={(b) => setSelectedBookingId(b.id)}
              />
            )}

            {activeNav === 'settings' && role === 'admin' && (
              <SettingsView
                rooms={rooms}
                packages={packages}
                roomBlocks={roomBlocks}
                users={INITIAL_USERS}
                auditLogs={auditLogs}
                onToggleRoomActive={(roomId) =>
                  setRooms((prev) =>
                    prev.map((r) => (r.id === roomId ? { ...r, isActive: !r.isActive } : r))
                  )
                }
                onAddRoom={(room) =>
                  setRooms((prev) => [...prev, { ...room, id: prev.length + 1 }])
                }
                onTogglePackageActive={(pkgId) =>
                  setPackages((prev) =>
                    prev.map((p) => (p.id === pkgId ? { ...p, isActive: !p.isActive } : p))
                  )
                }
                onAddPackage={(pkg) =>
                  setPackages((prev) => [...prev, { ...pkg, id: prev.length + 1 }])
                }
                onAddRoomBlock={(block) => {
                  const nextId =
                    roomBlocks.length > 0 ? Math.max(...roomBlocks.map((b) => b.id)) + 1 : 1;
                  setRoomBlocks((prev) => [...prev, { ...block, id: nextId, createdBy: 'admin01' }]);
                  const rm = rooms.find((r) => r.id === block.roomId);
                  appendAudit({
                    user: 'admin01',
                    action: 'create',
                    entity: 'room_blocks',
                    entityLabel: rm?.code ?? `Room#${block.roomId}`,
                    summary: `ปิดห้องชั่วคราว ${rm?.code} (${block.startDate} – ${block.endDate}): ${block.reason}`,
                  });
                }}
                onDeleteRoomBlock={(blockId) =>
                  setRoomBlocks((prev) => prev.filter((b) => b.id !== blockId))
                }
              />
            )}
          </Content>
        </Layout>
      </Layout>

      {/* Booking Detail Drawer (SCR-06) */}
      <BookingDetailDrawer
        booking={selectedBooking}
        open={Boolean(selectedBooking)}
        onClose={() => setSelectedBookingId(null)}
        rooms={rooms}
        packages={packages}
        auditLogs={auditLogs}
        role={role}
        onEdit={(b) => {
          setSelectedBookingId(null);
          setFormInitial({ mode: 'edit', booking: b });
        }}
        onDuplicate={(b) => {
          setSelectedBookingId(null);
          setFormInitial({ mode: 'duplicate', booking: b });
        }}
        onCancelBooking={handleCancelBooking}
      />

      {/* Booking Form Modal (SCR-05) */}
      <BookingFormModal
        open={Boolean(formInitial)}
        initial={formInitial}
        onClose={() => setFormInitial(null)}
        rooms={rooms}
        packages={packages}
        bookings={bookings}
        roomBlocks={roomBlocks}
        onSubmit={handleBookingSubmit}
      />
    </ConfigProvider>
  );
}

export default App;
