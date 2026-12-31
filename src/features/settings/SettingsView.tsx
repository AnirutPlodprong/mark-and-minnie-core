'use client';

import React, { useState } from 'react';
import {
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  BankOutlined,
  DeleteOutlined,
  EditOutlined,
  HistoryOutlined,
  HomeOutlined,
  PlusOutlined,
  SaveOutlined,
  TagOutlined,
  ToolOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Dayjs } from 'dayjs';
import { AuditLog, BusinessSettings, PackageItem, Room, RoomBlock, User } from '@/types';
import { DEFAULT_BUSINESS_SETTINGS } from '@/lib/mappers';
import { formatDateShort } from '@/utils';

const { Text } = Typography;
const { RangePicker } = DatePicker;

interface SettingsViewProps {
  rooms: Room[];
  packages: PackageItem[];
  roomBlocks: RoomBlock[];
  users: User[];
  auditLogs: AuditLog[];
  businessSettings?: BusinessSettings | null;
  currentUserId: number;
  onToggleRoomActive: (room: Room) => Promise<void>;
  onToggleRoomSellable?: (room: Room) => Promise<void>;
  onSaveBusinessSettings?: (settings: BusinessSettings) => Promise<void>;
  onAddRoom: (room: {
    code: string;
    name: string;
    building: string;
    floor: number;
    roomType: string;
    capacity: number;
  }) => Promise<void>;
  onTogglePackageActive: (pkg: PackageItem) => Promise<void>;
  onAddPackage: (pkg: { name: string; description: string; pricePerPerson: number }) => Promise<void>;
  onAddRoomBlock: (block: { roomId: number; startDate: string; endDate: string; reason: string }) => Promise<void>;
  onDeleteRoomBlock: (blockId: number) => Promise<void>;
  onAddUser: (user: {
    username: string;
    password: string;
    fullName: string;
    department: string;
    role: 'admin' | 'staff';
  }) => Promise<void>;
  onUpdateUser: (
    userId: number,
    updates: { fullName?: string; department?: string; role?: 'admin' | 'staff'; isActive?: boolean; password?: string }
  ) => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  rooms,
  packages,
  roomBlocks,
  users,
  auditLogs,
  businessSettings,
  currentUserId,
  onToggleRoomActive,
  onToggleRoomSellable,
  onSaveBusinessSettings,
  onAddRoom,
  onTogglePackageActive,
  onAddPackage,
  onAddRoomBlock,
  onDeleteRoomBlock,
  onAddUser,
  onUpdateUser,
}) => {
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [saving, setSaving] = useState(false);

  const [roomForm] = Form.useForm();
  const [pkgForm] = Form.useForm();
  const [blockForm] = Form.useForm();
  const [userForm] = Form.useForm();
  const [bizForm] = Form.useForm();

  const handleSaveBusiness = async () => {
    if (!onSaveBusinessSettings) return;
    const vals = await bizForm.validateFields();
    setSaving(true);
    try {
      await onSaveBusinessSettings(vals as BusinessSettings);
      message.success('บันทึกข้อมูลกิจการเรียบร้อยแล้ว');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'บันทึกข้อมูลกิจการไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRoom = async () => {
    const vals = await roomForm.validateFields();
    setSaving(true);
    try {
      await onAddRoom({
        code: vals.code.trim().toUpperCase(),
        name: vals.name.trim(),
        building: vals.building.trim(),
        floor: Number(vals.floor),
        roomType: vals.roomType.trim(),
        capacity: Number(vals.capacity),
      });
      roomForm.resetFields();
      setRoomModalOpen(false);
      message.success('เพิ่มห้องพักเรียบร้อยแล้ว');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'เพิ่มห้องพักไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePkg = async () => {
    const vals = await pkgForm.validateFields();
    setSaving(true);
    try {
      await onAddPackage({
        name: vals.name.trim(),
        description: (vals.description || '').trim(),
        pricePerPerson: Number(vals.pricePerPerson),
      });
      pkgForm.resetFields();
      setPkgModalOpen(false);
      message.success('เพิ่ม Package เรียบร้อยแล้ว');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'เพิ่ม Package ไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBlock = async () => {
    const vals = await blockForm.validateFields();
    const [start, end] = vals.range as [Dayjs, Dayjs];
    setSaving(true);
    try {
      await onAddRoomBlock({
        roomId: vals.roomId,
        startDate: start.format('YYYY-MM-DD'),
        endDate: end.format('YYYY-MM-DD'),
        reason: vals.reason.trim(),
      });
      blockForm.resetFields();
      setBlockModalOpen(false);
      message.success('บันทึกการปิดห้องชั่วคราวเรียบร้อยแล้ว');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  const openCreateUser = () => {
    setEditingUser(null);
    userForm.resetFields();
    userForm.setFieldsValue({ role: 'staff' });
    setUserModalOpen(true);
  };

  const openEditUser = (u: User) => {
    setEditingUser(u);
    userForm.setFieldsValue({
      username: u.username,
      fullName: u.fullName,
      department: u.department,
      role: u.role,
      password: '',
    });
    setUserModalOpen(true);
  };

  const handleSaveUser = async () => {
    const vals = await userForm.validateFields();
    setSaving(true);
    try {
      if (editingUser) {
        await onUpdateUser(editingUser.id, {
          fullName: vals.fullName.trim(),
          department: (vals.department || '').trim(),
          role: vals.role,
          ...(vals.password ? { password: vals.password } : {}),
        });
        message.success(`อัปเดตผู้ใช้ ${editingUser.username} เรียบร้อยแล้ว`);
      } else {
        await onAddUser({
          username: vals.username.trim().toLowerCase(),
          password: vals.password,
          fullName: vals.fullName.trim(),
          department: (vals.department || '').trim(),
          role: vals.role,
        });
        message.success('เพิ่มผู้ใช้งานเรียบร้อยแล้ว');
      }
      userForm.resetFields();
      setUserModalOpen(false);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'บันทึกผู้ใช้งานไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card styles={{ body: { padding: 16 } }} style={{ borderRadius: 12, borderColor: '#e5eceb' }}>
      <Tabs
        defaultActiveKey="rooms"
        items={[
          {
            key: 'rooms',
            label: (
              <span>
                <HomeOutlined /> ห้องพัก ({rooms.length})
              </span>
            ),
            children: (
              <>
                <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'flex-end' }}>
                  <Button type="primary" icon={<PlusOutlined />} onClick={() => setRoomModalOpen(true)}>
                    เพิ่มห้องพัก
                  </Button>
                </div>
                <Table
                  dataSource={rooms}
                  rowKey="id"
                  size="small"
                  pagination={{ pageSize: 10 }}
                  columns={[
                    { title: 'รหัสห้อง', dataIndex: 'code', render: (c: string) => <Text strong>{c}</Text> },
                    { title: 'ชื่อห้อง', dataIndex: 'name' },
                    { title: 'อาคาร', dataIndex: 'building', render: (b: string) => `อาคาร ${b}` },
                    { title: 'ชั้น', dataIndex: 'floor' },
                    { title: 'ประเภท', dataIndex: 'roomType', render: (t: string) => <Tag>{t}</Tag> },
                    { title: 'ความจุ', dataIndex: 'capacity', render: (c: number) => `${c} คน` },
                    {
                      title: 'พิกัดผัง',
                      render: (_, r) => (
                        <Text type="secondary" style={{ fontSize: 11 }}>
                          ({r.mapX}, {r.mapY})
                        </Text>
                      ),
                    },
                    {
                      title: 'เปิดขาย',
                      dataIndex: 'isSellable',
                      render: (sellable: boolean, row) =>
                        onToggleRoomSellable ? (
                          <Switch
                            checked={sellable}
                            checkedChildren="ขาย"
                            unCheckedChildren="สนง."
                            onChange={() => onToggleRoomSellable(row)}
                          />
                        ) : (
                          <Tag>{sellable ? 'ขาย' : 'สนง.'}</Tag>
                        ),
                    },
                    {
                      title: 'เปิดใช้งาน',
                      dataIndex: 'isActive',
                      render: (active: boolean, row) => (
                        <Switch checked={active} onChange={() => onToggleRoomActive(row)} />
                      ),
                    },
                  ]}
                />
              </>
            ),
          },
          {
            key: 'blocks',
            label: (
              <span>
                <ToolOutlined /> ปิดห้องชั่วคราว ({roomBlocks.length})
              </span>
            ),
            children: (
              <>
                <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <Text type="secondary">
                    ห้องที่ปิดชั่วคราวจะไม่แสดงให้เลือกจองในช่วงวันที่กำหนด (BR-07, AT-11)
                  </Text>
                  <Button type="primary" icon={<PlusOutlined />} onClick={() => setBlockModalOpen(true)}>
                    เพิ่มช่วงปิดห้อง
                  </Button>
                </div>
                <Table
                  dataSource={roomBlocks}
                  rowKey="id"
                  size="small"
                  pagination={false}
                  columns={[
                    {
                      title: 'ห้องพัก',
                      dataIndex: 'roomId',
                      render: (id: number) => {
                        const rm = rooms.find((r) => r.id === id);
                        return <Tag color="default">{rm?.code || id}</Tag>;
                      },
                    },
                    {
                      title: 'ช่วงวันที่ปิด',
                      render: (_, row) => `${formatDateShort(row.startDate)} – ${formatDateShort(row.endDate)}`,
                    },
                    { title: 'เหตุผล', dataIndex: 'reason' },
                    { title: 'ผู้บันทึก', dataIndex: 'createdBy' },
                    {
                      title: 'จัดการ',
                      width: 90,
                      render: (_, row) => (
                        <Popconfirm
                          title="ยกเลิกการปิดห้องชั่วคราวนี้?"
                          onConfirm={async () => {
                            await onDeleteRoomBlock(row.id);
                            message.success('เปิดห้องกลับเป็นปกติแล้ว');
                          }}
                        >
                          <Button size="small" danger icon={<DeleteOutlined />} />
                        </Popconfirm>
                      ),
                    },
                  ]}
                />
              </>
            ),
          },
          {
            key: 'packages',
            label: (
              <span>
                <TagOutlined /> Package ({packages.length})
              </span>
            ),
            children: (
              <>
                <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'flex-end' }}>
                  <Button type="primary" icon={<PlusOutlined />} onClick={() => setPkgModalOpen(true)}>
                    เพิ่ม Package
                  </Button>
                </div>
                <Table
                  dataSource={packages}
                  rowKey="id"
                  size="small"
                  pagination={false}
                  columns={[
                    { title: 'ชื่อ Package', dataIndex: 'name', render: (n: string) => <Text strong>{n}</Text> },
                    { title: 'รายละเอียด', dataIndex: 'description' },
                    {
                      title: 'ราคา/คน/คืน',
                      dataIndex: 'pricePerPerson',
                      render: (p: number) => <Text strong style={{ color: '#0f766e' }}>฿{p.toLocaleString()}</Text>,
                    },
                    {
                      title: 'เปิดใช้งาน',
                      dataIndex: 'isActive',
                      render: (active: boolean, row) => (
                        <Switch checked={active} onChange={() => onTogglePackageActive(row)} />
                      ),
                    },
                  ]}
                />
              </>
            ),
          },
          {
            key: 'users',
            label: (
              <span>
                <UserOutlined /> ผู้ใช้งาน ({users.length})
              </span>
            ),
            children: (
              <>
                <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'flex-end' }}>
                  <Button type="primary" icon={<PlusOutlined />} onClick={openCreateUser}>
                    เพิ่มผู้ใช้งาน
                  </Button>
                </div>
                <Table
                  dataSource={users}
                  rowKey="id"
                  size="small"
                  pagination={false}
                  columns={[
                    { title: 'Username', dataIndex: 'username', render: (u: string) => <Text code>{u}</Text> },
                    { title: 'ชื่อ-นามสกุล', dataIndex: 'fullName' },
                    { title: 'แผนก', dataIndex: 'department' },
                    {
                      title: 'บทบาท',
                      dataIndex: 'role',
                      render: (r: string) => (
                        <Tag color={r === 'admin' ? 'volcano' : 'blue'}>
                          {r === 'admin' ? 'Admin' : 'Staff (ดูอย่างเดียว)'}
                        </Tag>
                      ),
                    },
                    {
                      title: 'ใช้งาน',
                      dataIndex: 'isActive',
                      render: (active: boolean, row) => (
                        <Switch
                          checked={active}
                          disabled={row.id === currentUserId}
                          onChange={(checked) => onUpdateUser(row.id, { isActive: checked })}
                        />
                      ),
                    },
                    {
                      title: 'จัดการ',
                      width: 80,
                      render: (_, row) => (
                        <Button size="small" icon={<EditOutlined />} onClick={() => openEditUser(row)} />
                      ),
                    },
                  ]}
                />
              </>
            ),
          },
          {
            key: 'audit',
            label: (
              <span>
                <HistoryOutlined /> Audit Log ({auditLogs.length})
              </span>
            ),
            children: (
              <Table
                dataSource={auditLogs}
                rowKey="id"
                size="small"
                pagination={{ pageSize: 12 }}
                columns={[
                  { title: 'วันเวลา', dataIndex: 'createdAt', width: 150 },
                  { title: 'ผู้ใช้', dataIndex: 'user', width: 110, render: (u: string) => <Text code>{u}</Text> },
                  {
                    title: 'การกระทำ',
                    dataIndex: 'action',
                    width: 100,
                    render: (a: AuditLog['action']) => (
                      <Tag color={a === 'create' ? 'green' : a === 'cancel' || a === 'delete' ? 'red' : 'blue'}>
                        {a.toUpperCase()}
                      </Tag>
                    ),
                  },
                  { title: 'อ้างอิง', dataIndex: 'entityLabel', width: 130 },
                  { title: 'รายละเอียด', dataIndex: 'summary' },
                ]}
              />
            ),
          },
          {
            key: 'business',
            label: (
              <span>
                <BankOutlined /> ข้อมูลกิจการ (เอกสาร)
              </span>
            ),
            children: (
              <Form
                form={bizForm}
                layout="vertical"
                initialValues={businessSettings || DEFAULT_BUSINESS_SETTINGS}
                style={{ maxWidth: 760 }}
              >
                <Space direction="vertical" size={4} style={{ width: '100%' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <Form.Item name="nameTh" label="ชื่อกิจการ (ภาษาไทย)" rules={[{ required: true }]}>
                      <Input />
                    </Form.Item>
                    <Form.Item name="nameEn" label="ชื่อกิจการ (ภาษาอังกฤษ)">
                      <Input />
                    </Form.Item>
                  </div>
                  <Form.Item name="address" label="ที่อยู่กิจการ">
                    <Input.TextArea rows={2} />
                  </Form.Item>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                    <Form.Item name="phone" label="เบอร์โทร">
                      <Input placeholder="081-xxx-xxxx" />
                    </Form.Item>
                    <Form.Item name="lineId" label="LINE ID">
                      <Input placeholder="@markandminnie" />
                    </Form.Item>
                    <Form.Item name="licenseNo" label="ใบอนุญาตนำเที่ยว">
                      <Input placeholder="11/13890" />
                    </Form.Item>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <Form.Item name="taxId" label="เลขประจำตัวผู้เสียภาษี">
                      <Input />
                    </Form.Item>
                    <Form.Item name="signerName" label="ชื่อผู้รับเงิน / ผู้ลงนาม">
                      <Input />
                    </Form.Item>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                    <Form.Item name="bankName" label="ธนาคาร">
                      <Input placeholder="เช่น กสิกรไทย" />
                    </Form.Item>
                    <Form.Item name="bankAccountNo" label="เลขที่บัญชี">
                      <Input placeholder="xxx-x-xxxxx-x" />
                    </Form.Item>
                    <Form.Item name="bankAccountName" label="ชื่อบัญชี">
                      <Input />
                    </Form.Item>
                  </div>
                  <Form.Item name="quoteTerms" label="เงื่อนไขใบเสนอราคาเริ่มต้น">
                    <Input.TextArea rows={3} />
                  </Form.Item>
                  <Form.Item name="diveWeatherPolicy" label="เงื่อนไขกรณีดำน้ำไม่ได้ (สภาพอากาศ)">
                    <Input.TextArea rows={2} />
                  </Form.Item>
                  <Button
                    type="primary"
                    icon={<SaveOutlined />}
                    loading={saving}
                    onClick={handleSaveBusiness}
                  >
                    บันทึกข้อมูลกิจการ
                  </Button>
                </Space>
              </Form>
            ),
          },
        ]}
      />

      {/* Add Room Modal */}
      <Modal
        title="เพิ่มห้องพักใหม่"
        open={roomModalOpen}
        onCancel={() => setRoomModalOpen(false)}
        onOk={handleSaveRoom}
        confirmLoading={saving}
        okText="บันทึก"
        cancelText="ยกเลิก"
      >
        <Form form={roomForm} layout="vertical" initialValues={{ building: 'A', floor: 1, roomType: 'Deluxe', capacity: 4 }}>
          <Form.Item name="code" label="รหัสห้อง" rules={[{ required: true }]}>
            <Input placeholder="เช่น A110 หรือ C101" />
          </Form.Item>
          <Form.Item name="name" label="ชื่อห้อง" rules={[{ required: true }]}>
            <Input placeholder="เช่น ห้อง A110 วิวสวน" />
          </Form.Item>
          <Space wrap style={{ width: '100%' }}>
            <Form.Item name="building" label="อาคาร" rules={[{ required: true }]}>
              <Input placeholder="เช่น A, B, C" style={{ width: 110 }} />
            </Form.Item>
            <Form.Item name="floor" label="ชั้น" rules={[{ required: true }]}>
              <InputNumber min={1} max={20} style={{ width: 90 }} />
            </Form.Item>
            <Form.Item name="roomType" label="ประเภท" rules={[{ required: true }]}>
              <Select
                style={{ width: 130 }}
                options={['Standard', 'Deluxe', 'Dorm', 'Villa'].map((v) => ({ value: v, label: v }))}
              />
            </Form.Item>
            <Form.Item name="capacity" label="ความจุ (คน)" rules={[{ required: true }]}>
              <InputNumber min={1} max={40} style={{ width: 90 }} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      {/* Add Package Modal */}
      <Modal
        title="เพิ่ม Package ใหม่"
        open={pkgModalOpen}
        onCancel={() => setPkgModalOpen(false)}
        onOk={handleSavePkg}
        confirmLoading={saving}
        okText="บันทึก"
        cancelText="ยกเลิก"
      >
        <Form form={pkgForm} layout="vertical">
          <Form.Item name="name" label="ชื่อ Package" rules={[{ required: true }]}>
            <Input placeholder="เช่น ห้องพัก + อาหาร 2 มื้อ" />
          </Form.Item>
          <Form.Item name="description" label="รายละเอียด">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="pricePerPerson" label="ราคาต่อคนต่อคืน (บาท)" rules={[{ required: true }]}>
            <InputNumber min={0} step={50} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>

      {/* Add Room Block Modal */}
      <Modal
        title="ปิดห้องชั่วคราว (ปรับปรุง/ซ่อมบำรุง)"
        open={blockModalOpen}
        onCancel={() => setBlockModalOpen(false)}
        onOk={handleSaveBlock}
        confirmLoading={saving}
        okText="บันทึก"
        cancelText="ยกเลิก"
      >
        <Form form={blockForm} layout="vertical">
          <Form.Item name="roomId" label="เลือกห้องพัก" rules={[{ required: true }]}>
            <Select
              showSearch
              optionFilterProp="label"
              options={rooms.map((r) => ({
                value: r.id,
                label: `${r.code} — ${r.name} (${r.roomType})`,
              }))}
            />
          </Form.Item>
          <Form.Item name="range" label="ช่วงวันที่ปิด (วันสิ้นสุดคือวันที่กลับมาเปิดได้)" rules={[{ required: true }]}>
            <RangePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="reason" label="เหตุผล" rules={[{ required: true }]}>
            <Input placeholder="เช่น ล้างแอร์, ทาสีห้องใหม่, ซ่อมห้องน้ำ" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Create / Edit User Modal */}
      <Modal
        title={editingUser ? `แก้ไขผู้ใช้ ${editingUser.username}` : 'เพิ่มผู้ใช้งานใหม่'}
        open={userModalOpen}
        onCancel={() => setUserModalOpen(false)}
        onOk={handleSaveUser}
        confirmLoading={saving}
        okText="บันทึก"
        cancelText="ยกเลิก"
      >
        <Form form={userForm} layout="vertical">
          <Form.Item
            name="username"
            label="Username"
            rules={[{ required: !editingUser, message: 'กรุณาระบุ Username' }]}
          >
            <Input disabled={Boolean(editingUser)} placeholder="เช่น staff_sales" />
          </Form.Item>
          <Form.Item
            name="password"
            label={editingUser ? 'รหัสผ่านใหม่ (เว้นว่างหากไม่เปลี่ยน)' : 'รหัสผ่าน *'}
            rules={[
              { required: !editingUser, message: 'กรุณาระบุรหัสผ่าน' },
              { min: 6, message: 'รหัสผ่านอย่างน้อย 6 ตัวอักษร' },
            ]}
          >
            <Input.Password placeholder="อย่างน้อย 6 ตัวอักษร" />
          </Form.Item>
          <Form.Item name="fullName" label="ชื่อ-นามสกุล" rules={[{ required: true }]}>
            <Input placeholder="เช่น คุณสมชาย ฝ่ายขาย" />
          </Form.Item>
          <Form.Item name="department" label="แผนก">
            <Input placeholder="เช่น ฝ่ายต้อนรับ, ฝ่ายอาหาร" />
          </Form.Item>
          <Form.Item name="role" label="บทบาท" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'admin', label: 'Admin (จัดการได้ทั้งหมด)' },
                { value: 'staff', label: 'Staff (ดูข้อมูลอย่างเดียว)' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
};
