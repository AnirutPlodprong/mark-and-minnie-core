'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Avatar,
  Badge,
  Button,
  Dropdown,
  Layout,
  Menu,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  AppstoreOutlined,
  BarChartOutlined,
  CalendarOutlined,
  KeyOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  PlusOutlined,
  ReloadOutlined,
  SettingOutlined,
  TableOutlined,
  UnorderedListOutlined,
  UserOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import 'dayjs/locale/th';
import type { RoomLayoutItem, SessionPayload } from '@/types';
import { PAGE_META, type NavKey } from '@/config/navigation';
import { api } from '@/lib/api-client';
import { useBookingData } from '@/hooks/useBookingData';
import { ChangePasswordModal } from './ChangePasswordModal';
import { CalendarView } from '@/features/calendar/CalendarView';
import { RoomMapView } from '@/features/room-map/RoomMapView';
import { AvailabilityView } from '@/features/availability/AvailabilityView';
import { BookingsListView } from '@/features/bookings/BookingsListView';
import { BookingDetailDrawer } from '@/features/bookings/BookingDetailDrawer';
import {
  BookingFormModal,
  type BookingFormInitial,
  type BookingFormPayload,
} from '@/features/bookings/BookingFormModal';
import { ReportsView } from '@/features/reports/ReportsView';
import { SettingsView } from '@/features/settings/SettingsView';

dayjs.locale('th');

const { Header, Sider, Content } = Layout;
const { Text, Title } = Typography;

interface AppShellProps {
  initialUser: SessionPayload;
}

export const AppShell: React.FC<AppShellProps> = ({ initialUser }) => {
  const router = useRouter();
  const { user, loading, rooms, packages, bookings, roomBlocks, users, auditLogs, reload } =
    useBookingData(initialUser);

  const [activeNav, setActiveNav] = useState<NavKey>('calendar');
  const [collapsed, setCollapsed] = useState(false);
  const [selectedBookingId, setSelectedBookingId] = useState<number | null>(null);
  const [formInitial, setFormInitial] = useState<BookingFormInitial | null>(null);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);

  const role = user.role;
  const selectedBooking = bookings.find((b) => b.id === selectedBookingId) ?? null;

  useEffect(() => {
    document.title = `${PAGE_META[activeNav].title} | Mark & Minnie Core`;
  }, [activeNav]);

  const handleLogout = async () => {
    await api.auth.logout();
    router.push('/login');
    router.refresh();
  };

  const handleBookingSubmit = async (data: BookingFormPayload, editId?: number) => {
    if (editId) {
      const res = await api.bookings.update(editId, data);
      message.success(`บันทึกการแก้ไข ${res.bookingNo} เรียบร้อยแล้ว`);
      await reload(true);
    } else {
      const res = await api.bookings.create(data);
      message.success(`บันทึกการจอง ${res.bookingNo} สำเร็จ!`);
      await reload(true);
      setSelectedBookingId(res.id);
    }
  };

  const handleCancelBooking = async (bookingId: number, reason: string) => {
    await api.bookings.cancel(bookingId, reason);
    await reload(true);
  };

  const handleSaveRoomLayout = async (items: RoomLayoutItem[]) => {
    await api.rooms.saveLayout(items);
    await reload(true);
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
    <>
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
              M&amp;M
            </div>
            {!collapsed && (
              <div style={{ lineHeight: 1.2, overflow: 'hidden' }}>
                <div style={{ fontWeight: 700, fontSize: 14, color: '#142423' }}>
                  Mark &amp; Minnie Core
                </div>
                <div style={{ fontSize: 11, color: '#64748b' }}>PostgreSQL Production</div>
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
                  สรุปข้อมูลระบบ
                </div>
                <div style={{ color: '#475569' }}>
                  ห้องที่เปิดใช้: <strong>{rooms.filter((r) => r.isActive).length} ห้อง</strong>
                </div>
                <div style={{ color: '#475569', marginTop: 2 }}>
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
              <Button icon={<ReloadOutlined />} onClick={() => reload(true)} title="รีเฟรชข้อมูล">
                รีเฟรช
              </Button>

              {role === 'admin' && (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => setFormInitial({ mode: 'create' })}
                >
                  สร้างการจอง
                </Button>
              )}

              <Dropdown
                menu={{
                  items: [
                    {
                      key: 'info',
                      label: (
                        <div>
                          <div style={{ fontWeight: 600 }}>{user.fullName}</div>
                          <div style={{ fontSize: 11, color: '#64748b' }}>
                            {user.department || user.role}
                          </div>
                        </div>
                      ),
                      disabled: true,
                    },
                    { type: 'divider' },
                    {
                      key: 'pwd',
                      icon: <KeyOutlined />,
                      label: 'เปลี่ยนรหัสผ่าน',
                      onClick: () => setPwdModalOpen(true),
                    },
                    {
                      key: 'logout',
                      icon: <LogoutOutlined />,
                      label: 'ออกจากระบบ',
                      danger: true,
                      onClick: handleLogout,
                    },
                  ],
                }}
              >
                <Button type="text" style={{ height: 'auto', padding: '4px 8px' }}>
                  <Space size={6}>
                    <Avatar
                      size="small"
                      icon={<UserOutlined />}
                      style={{ backgroundColor: role === 'admin' ? '#0f766e' : '#3b82f6' }}
                    />
                    <Tag color={role === 'admin' ? 'cyan' : 'blue'} style={{ margin: 0 }}>
                      {user.username} ({role})
                    </Tag>
                  </Space>
                </Button>
              </Dropdown>
            </Space>
          </Header>

          <Content
            id="main-content"
            tabIndex={-1}
            style={{ padding: 20, maxWidth: 1560, width: '100%', marginInline: 'auto' }}
          >
            {loading ? (
              <div style={{ display: 'grid', placeItems: 'center', minHeight: 360 }}>
                <Spin size="large" tip="กำลังโหลดข้อมูลจากฐานข้อมูล..." />
              </div>
            ) : (
              <>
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
                    onSaveLayout={handleSaveRoomLayout}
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
                    users={users}
                    auditLogs={auditLogs}
                    currentUserId={user.userId}
                    onToggleRoomActive={async (room) => {
                      await api.rooms.toggleActive(room.id, !room.isActive);
                      await reload(true);
                    }}
                    onAddRoom={async (room) => {
                      await api.rooms.create(room);
                      await reload(true);
                    }}
                    onTogglePackageActive={async (pkg) => {
                      await api.packages.toggleActive(pkg.id, !pkg.isActive);
                      await reload(true);
                    }}
                    onAddPackage={async (pkg) => {
                      await api.packages.create(pkg);
                      await reload(true);
                    }}
                    onAddRoomBlock={async (block) => {
                      await api.roomBlocks.create(block);
                      await reload(true);
                    }}
                    onDeleteRoomBlock={async (blockId) => {
                      await api.roomBlocks.remove(blockId);
                      await reload(true);
                    }}
                    onAddUser={async (newUser) => {
                      await api.users.create(newUser);
                      await reload(true);
                    }}
                    onUpdateUser={async (userId, updates) => {
                      await api.users.update(userId, updates);
                      await reload(true);
                    }}
                  />
                )}
              </>
            )}
          </Content>
        </Layout>
      </Layout>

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

      <ChangePasswordModal open={pwdModalOpen} onClose={() => setPwdModalOpen(false)} />
    </>
  );
};
