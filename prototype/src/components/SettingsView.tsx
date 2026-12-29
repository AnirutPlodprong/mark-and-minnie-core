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
  DeleteOutlined,
  HistoryOutlined,
  HomeOutlined,
  PlusOutlined,
  TagOutlined,
  ToolOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Dayjs } from 'dayjs';
import { AuditLog, PackageItem, Room, RoomBlock, User } from '../types';
import { formatDateShort } from '../utils/bookingUtils';

const { Text } = Typography;
const { RangePicker } = DatePicker;

interface SettingsViewProps {
  rooms: Room[];
  packages: PackageItem[];
  roomBlocks: RoomBlock[];
  users: User[];
  auditLogs: AuditLog[];
  onToggleRoomActive: (roomId: number) => void;
  onAddRoom: (room: Omit<Room, 'id'>) => void;
  onTogglePackageActive: (pkgId: number) => void;
  onAddPackage: (pkg: Omit<PackageItem, 'id'>) => void;
  onAddRoomBlock: (block: Omit<RoomBlock, 'id' | 'createdBy'>) => void;
  onDeleteRoomBlock: (blockId: number) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  rooms,
  packages,
  roomBlocks,
  users,
  auditLogs,
  onToggleRoomActive,
  onAddRoom,
  onTogglePackageActive,
  onAddPackage,
  onAddRoomBlock,
  onDeleteRoomBlock,
}) => {
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [blockModalOpen, setBlockModalOpen] = useState(false);

  const [roomForm] = Form.useForm();
  const [pkgForm] = Form.useForm();
  const [blockForm] = Form.useForm();

  const handleSaveRoom = async () => {
    const vals = await roomForm.validateFields();
    onAddRoom({
      code: vals.code.trim().toUpperCase(),
      name: vals.name.trim(),
      building: vals.building,
      floor: vals.floor,
      roomType: vals.roomType,
      capacity: vals.capacity,
      wing: 'south',
      order: rooms.length + 1,
      isActive: true,
    });
    roomForm.resetFields();
    setRoomModalOpen(false);
    message.success('เพิ่มห้องพักเรียบร้อยแล้ว');
  };

  const handleSavePkg = async () => {
    const vals = await pkgForm.validateFields();
    onAddPackage({
      name: vals.name.trim(),
      description: (vals.description || '').trim(),
      pricePerPerson: vals.pricePerPerson,
      isActive: true,
    });
    pkgForm.resetFields();
    setPkgModalOpen(false);
    message.success('เพิ่ม Package เรียบร้อยแล้ว');
  };

  const handleSaveBlock = async () => {
    const vals = await blockForm.validateFields();
    const [start, end] = vals.range as [Dayjs, Dayjs];
    onAddRoomBlock({
      roomId: vals.roomId,
      startDate: start.format('YYYY-MM-DD'),
      endDate: end.format('YYYY-MM-DD'),
      reason: vals.reason.trim(),
    });
    blockForm.resetFields();
    setBlockModalOpen(false);
    message.success('บันทึกการปิดห้องชั่วคราวเรียบร้อยแล้ว');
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
                      title: 'เปิดใช้งาน',
                      dataIndex: 'isActive',
                      render: (active: boolean, row) => (
                        <Switch checked={active} onChange={() => onToggleRoomActive(row.id)} />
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
                <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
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
                          onConfirm={() => {
                            onDeleteRoomBlock(row.id);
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
                        <Switch checked={active} onChange={() => onTogglePackageActive(row.id)} />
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
                    title: 'สถานะ',
                    dataIndex: 'isActive',
                    render: (a: boolean) => <Tag color={a ? 'success' : 'default'}>{a ? 'ใช้งาน' : 'ปิดใช้งาน'}</Tag>,
                  },
                ]}
              />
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
                pagination={{ pageSize: 10 }}
                columns={[
                  { title: 'วันเวลา', dataIndex: 'createdAt', width: 150 },
                  { title: 'ผู้ใช้', dataIndex: 'user', width: 110, render: (u: string) => <Text code>{u}</Text> },
                  {
                    title: 'การกระทำ',
                    dataIndex: 'action',
                    width: 100,
                    render: (a: AuditLog['action']) => (
                      <Tag color={a === 'create' ? 'green' : a === 'cancel' ? 'red' : 'blue'}>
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
        ]}
      />

      {/* Add Room Modal */}
      <Modal
        title="เพิ่มห้องพักใหม่"
        open={roomModalOpen}
        onCancel={() => setRoomModalOpen(false)}
        onOk={handleSaveRoom}
        okText="บันทึก"
        cancelText="ยกเลิก"
      >
        <Form form={roomForm} layout="vertical" initialValues={{ building: 'A', floor: 1, roomType: 'Deluxe', capacity: 4 }}>
          <Form.Item name="code" label="รหัสห้อง" rules={[{ required: true }]}>
            <Input placeholder="เช่น A110" />
          </Form.Item>
          <Form.Item name="name" label="ชื่อห้อง" rules={[{ required: true }]}>
            <Input placeholder="เช่น ห้อง A110 วิวสวน" />
          </Form.Item>
          <Space style={{ width: '100%' }}>
            <Form.Item name="building" label="อาคาร" rules={[{ required: true }]}>
              <Select style={{ width: 110 }} options={[{ value: 'A', label: 'อาคาร A' }, { value: 'B', label: 'อาคาร B' }]} />
            </Form.Item>
            <Form.Item name="floor" label="ชั้น" rules={[{ required: true }]}>
              <Select style={{ width: 90 }} options={[{ value: 1, label: 'ชั้น 1' }, { value: 2, label: 'ชั้น 2' }]} />
            </Form.Item>
            <Form.Item name="roomType" label="ประเภท" rules={[{ required: true }]}>
              <Select
                style={{ width: 120 }}
                options={['Standard', 'Deluxe', 'Dorm', 'Villa'].map((v) => ({ value: v, label: v }))}
              />
            </Form.Item>
            <Form.Item name="capacity" label="ความจุ (คน)" rules={[{ required: true }]}>
              <InputNumber min={1} max={20} style={{ width: 90 }} />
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
    </Card>
  );
};
