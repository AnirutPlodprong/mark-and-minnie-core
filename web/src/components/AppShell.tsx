'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Avatar,
  Badge,
  Button,
  ConfigProvider,
  Dropdown,
  Form,
  Input,
  Layout,
  Menu,
  Modal,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from 'antd';
import thTH from 'antd/locale/th_TH';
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
import { AuditLog, Booking, PackageItem, Room, RoomBlock, User } from '@/types';
import { SessionPayload } from '@/lib/auth';
import { CalendarView } from './CalendarView';
import { RoomMapView } from './RoomMapView';
import { AvailabilityView } from './AvailabilityView';
import { BookingsListView } from './BookingsListView';
import { ReportsView } from './ReportsView';
import { SettingsView } from './SettingsView';
import { BookingDetailDrawer } from './BookingDetailDrawer';
import { BookingFormInitial, BookingFormModal, BookingFormPayload } from './BookingFormModal';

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
    subtitle: 'เลือกอาคารและชั้น คลิกห้องเพื่อดูตารางจอง หรือจัดตำแหน่งผังแบบ Drag & Drop',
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

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && typeof window !== 'undefined') {
      window.location.href = '/login';
    }
    throw new Error(data.message || data.error || 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
  }
  return data as T;
}

interface AppShellProps {
  initialUser: SessionPayload;
}

export const AppShell: React.FC<AppShellProps> = ({ initialUser }) => {
  const router = useRouter();
  const [user, setUser] = useState<SessionPayload>(initialUser);
  const [activeNav, setActiveNav] = useState<NavKey>('calendar');
  const [collapsed, setCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);

  const [rooms, setRooms] = useState<Room[]>([]);
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [roomBlocks, setRoomBlocks] = useState<RoomBlock[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [selectedBookingId, setSelectedBookingId] = useState<number | null>(null);
  const [formInitial, setFormInitial] = useState<BookingFormInitial | null>(null);
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdForm] = Form.useForm();

  const role = user.role;
  const selectedBooking = bookings.find((b) => b.id === selectedBookingId) ?? null;

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await apiFetch<{
        user: SessionPayload;
        rooms: Room[];
        packages: PackageItem[];
        bookings: Booking[];
        roomBlocks: RoomBlock[];
        users: User[];
        auditLogs: AuditLog[];
      }>('/api/bootstrap');
      setUser(data.user);
      setRooms(data.rooms);
      setPackages(data.packages);
      setBookings(data.bookings);
      setRoomBlocks(data.roomBlocks);
      setUsers(data.users);
      setAuditLogs(data.auditLogs);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'โหลดข้อมูลไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    document.title = `${PAGE_META[activeNav].title} | Mark & Minnie Core`;
  }, [activeNav]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  const handleChangePassword = async () => {
    const vals = await pwdForm.validateFields();
    setPwdSaving(true);
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(vals),
      });
      pwdForm.resetFields();
      setPwdModalOpen(false);
      message.success('เปลี่ยนรหัสผ่านเรียบร้อยแล้ว');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'เปลี่ยนรหัสผ่านไม่สำเร็จ');
    } finally {
      setPwdSaving(false);
    }
  };

  const handleBookingSubmit = async (data: BookingFormPayload, editId?: number) => {
    if (editId) {
      const res = await apiFetch<{ id: number; bookingNo: string }>(`/api/bookings/${editId}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
      message.success(`บันทึกการแก้ไข ${res.bookingNo} เรียบร้อยแล้ว`);
      await loadData(true);
    } else {
      const res = await apiFetch<{ id: number; bookingNo: string }>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      message.success(`บันทึกการจอง ${res.bookingNo} สำเร็จ!`);
      await loadData(true);
      setSelectedBookingId(res.id);
    }
  };

  const handleCancelBooking = async (bookingId: number, reason: string) => {
    await apiFetch(`/api/bookings/${bookingId}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    });
    await loadData(true);
  };

  const handleSaveRoomLayout = async (
    items: Array<{ id: number; mapX: number; mapY: number; mapW: number; mapH: number }>
  ) => {
    await apiFetch('/api/rooms/layout', {
      method: 'PATCH',
      body: JSON.stringify({ items }),
    });
    await loadData(true);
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
          fontFamily: "'Noto Sans Thai', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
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
              <Button icon={<ReloadOutlined />} onClick={() => loadData(true)} title="รีเฟรชข้อมูล">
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
                      await apiFetch(`/api/rooms/${room.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ isActive: !room.isActive }),
                      });
                      await loadData(true);
                    }}
                    onAddRoom={async (room) => {
                      await apiFetch('/api/rooms', {
                        method: 'POST',
                        body: JSON.stringify(room),
                      });
                      await loadData(true);
                    }}
                    onTogglePackageActive={async (pkg) => {
                      await apiFetch(`/api/packages/${pkg.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ isActive: !pkg.isActive }),
                      });
                      await loadData(true);
                    }}
                    onAddPackage={async (pkg) => {
                      await apiFetch('/api/packages', {
                        method: 'POST',
                        body: JSON.stringify(pkg),
                      });
                      await loadData(true);
                    }}
                    onAddRoomBlock={async (block) => {
                      await apiFetch('/api/room-blocks', {
                        method: 'POST',
                        body: JSON.stringify(block),
                      });
                      await loadData(true);
                    }}
                    onDeleteRoomBlock={async (blockId) => {
                      await apiFetch(`/api/room-blocks/${blockId}`, { method: 'DELETE' });
                      await loadData(true);
                    }}
                    onAddUser={async (newUser) => {
                      await apiFetch('/api/users', {
                        method: 'POST',
                        body: JSON.stringify(newUser),
                      });
                      await loadData(true);
                    }}
                    onUpdateUser={async (userId, updates) => {
                      await apiFetch(`/api/users/${userId}`, {
                        method: 'PATCH',
                        body: JSON.stringify(updates),
                      });
                      await loadData(true);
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

      <Modal
        title="เปลี่ยนรหัสผ่าน"
        open={pwdModalOpen}
        onCancel={() => setPwdModalOpen(false)}
        onOk={handleChangePassword}
        confirmLoading={pwdSaving}
        okText="บันทึกรหัสผ่านใหม่"
        cancelText="ยกเลิก"
      >
        <Form form={pwdForm} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item name="currentPassword" label="รหัสผ่านเดิม" rules={[{ required: true }]}>
            <Input.Password />
          </Form.Item>
          <Form.Item
            name="newPassword"
            label="รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)"
            rules={[{ required: true }, { min: 6, message: 'อย่างน้อย 6 ตัวอักษร' }]}
          >
            <Input.Password />
          </Form.Item>
        </Form>
      </Modal>
    </ConfigProvider>
  );
};
