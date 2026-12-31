'use client';

import React, { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  DeleteOutlined,
  EditOutlined,
  LeftOutlined,
  PlusOutlined,
  RightOutlined,
  TagOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import {
  CreateExpenseItemPayload,
  ExpenseCategory,
  PropertyExpense,
  UpdateExpensePayload,
} from '@/types';
import { formatThaiDateBE, formatThaiMonthYear } from '@/utils';

const { Text } = Typography;

export const EXPENSE_CATEGORY_META: Record<
  ExpenseCategory,
  { label: string; color: string }
> = {
  water: { label: 'ค่าน้ำ', color: 'blue' },
  electric: { label: 'ค่าไฟ', color: 'gold' },
  laundry: { label: 'ค่าซักผ้า', color: 'purple' },
  general: { label: 'ค่าใช้จ่ายทั่วไป', color: 'default' },
};

interface ExpensesViewProps {
  expenses: PropertyExpense[];
  onCreateBatch: (items: CreateExpenseItemPayload[]) => Promise<void>;
  onUpdate: (id: number, payload: UpdateExpensePayload) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

interface DraftRow {
  category: ExpenseCategory;
  amount: number | null;
  note: string;
}

export const ExpensesView: React.FC<ExpensesViewProps> = ({
  expenses,
  onCreateBatch,
  onUpdate,
  onDelete,
}) => {
  const [viewMonth, setViewMonth] = useState<Dayjs>(dayjs().startOf('month'));
  const [batchDate, setBatchDate] = useState<Dayjs>(dayjs());
  const [drafts, setDrafts] = useState<DraftRow[]>([
    { category: 'water', amount: null, note: '' },
  ]);
  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState<PropertyExpense | null>(null);
  const [editForm] = Form.useForm();

  const monthPrefix = viewMonth.format('YYYY-MM');

  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.expenseDate.startsWith(monthPrefix)),
    [expenses, monthPrefix]
  );

  const totalsByCategory = useMemo(() => {
    const totals: Record<ExpenseCategory, number> = {
      water: 0,
      electric: 0,
      laundry: 0,
      general: 0,
    };
    for (const e of monthExpenses) {
      totals[e.category] += e.amount;
    }
    const grand = totals.water + totals.electric + totals.laundry + totals.general;
    return { ...totals, grand };
  }, [monthExpenses]);

  const handleAddDraftRow = () => {
    setDrafts((prev) => [...prev, { category: 'general', amount: null, note: '' }]);
  };

  const handleAppendMeterTag = (idx: number) => {
    setDrafts((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              note: row.note
                ? `${row.note} (มิเตอร์ / รอบถัดไป)`
                : 'มิเตอร์ / รอบถัดไป',
            }
          : row
      )
    );
  };

  const handleSaveBatch = async () => {
    const valid = drafts.filter((d) => d.amount !== null && Number(d.amount) > 0);
    if (valid.length === 0) {
      message.warning('กรุณากรอกจำนวนเงินอย่างน้อย 1 รายการ');
      return;
    }
    setSaving(true);
    try {
      await onCreateBatch(
        valid.map((d) => ({
          expenseDate: batchDate.format('YYYY-MM-DD'),
          category: d.category,
          amount: Number(d.amount),
          note: d.note.trim(),
        }))
      );
      setDrafts([{ category: 'water', amount: null, note: '' }]);
      message.success(`บันทึกค่าใช้จ่าย ${valid.length} รายการเรียบร้อยแล้ว`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (item: PropertyExpense) => {
    setEditing(item);
    editForm.setFieldsValue({
      expenseDate: dayjs(item.expenseDate),
      category: item.category,
      amount: item.amount,
      note: item.note,
    });
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    const vals = await editForm.validateFields();
    setSaving(true);
    try {
      await onUpdate(editing.id, {
        expenseDate: (vals.expenseDate as Dayjs).format('YYYY-MM-DD'),
        category: vals.category,
        amount: Number(vals.amount),
        note: (vals.note || '').trim(),
      });
      setEditing(null);
      message.success('แก้ไขค่าใช้จ่ายเรียบร้อยแล้ว');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'แก้ไขไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Space direction="vertical" size={14} style={{ width: '100%' }}>
      {/* Month switcher & Category KPIs */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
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
        <Tag color="red" style={{ fontSize: 14, padding: '4px 12px', margin: 0 }}>
          รวมค่าใช้จ่ายเดือนนี้: <strong>฿{totalsByCategory.grand.toLocaleString()}</strong>
        </Tag>
      </div>

      <Row gutter={[10, 10]}>
        {(['water', 'electric', 'laundry', 'general'] as ExpenseCategory[]).map((cat) => (
          <Col xs={12} sm={6} key={cat}>
            <Card size="small" style={{ borderRadius: 10, borderColor: '#e5eceb' }}>
              <Statistic
                title={EXPENSE_CATEGORY_META[cat].label}
                value={totalsByCategory[cat]}
                suffix="฿"
                valueStyle={{ fontSize: 18, fontWeight: 700 }}
              />
            </Card>
          </Col>
        ))}
      </Row>

      {/* Multi-row Batch Entry Card */}
      <Card
        title="บันทึกค่าใช้จ่ายที่พัก (รองรับหลายรายการพร้อมกัน)"
        styles={{ body: { padding: 14 } }}
        style={{ borderRadius: 12, borderColor: '#e5eceb' }}
      >
        <Space direction="vertical" size={10} style={{ width: '100%' }}>
          <Space wrap>
            <Text strong>วันที่จ่าย:</Text>
            <DatePicker
              value={batchDate}
              onChange={(d) => d && setBatchDate(d)}
              format="DD/MM/YYYY"
              allowClear={false}
            />
          </Space>

          {drafts.map((row, idx) => (
            <Row key={idx} gutter={[8, 8]} align="middle">
              <Col xs={24} sm={5}>
                <Select
                  style={{ width: '100%' }}
                  value={row.category}
                  onChange={(val) =>
                    setDrafts((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, category: val } : r))
                    )
                  }
                  options={(Object.keys(EXPENSE_CATEGORY_META) as ExpenseCategory[]).map((k) => ({
                    value: k,
                    label: EXPENSE_CATEGORY_META[k].label,
                  }))}
                />
              </Col>
              <Col xs={12} sm={5}>
                <InputNumber
                  min={0}
                  placeholder="จำนวนเงิน (บาท)"
                  style={{ width: '100%' }}
                  value={row.amount}
                  onChange={(val) =>
                    setDrafts((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, amount: val } : r))
                    )
                  }
                />
              </Col>
              <Col xs={12} sm={10}>
                <Input
                  placeholder="รายละเอียด เช่น ค่าน้ำประปา, ซักผ้าห่ม 20 ชุด"
                  value={row.note}
                  onChange={(e) =>
                    setDrafts((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, note: e.target.value } : r))
                    )
                  }
                  suffix={
                    <Button
                      size="small"
                      type="text"
                      icon={<TagOutlined />}
                      onClick={() => handleAppendMeterTag(idx)}
                      title="เติมป้าย มิเตอร์ / รอบถัดไป"
                    >
                      มิเตอร์/รอบถัดไป
                    </Button>
                  }
                />
              </Col>
              <Col xs={24} sm={4} style={{ textAlign: 'right' }}>
                {drafts.length > 1 && (
                  <Button
                    danger
                    type="text"
                    icon={<DeleteOutlined />}
                    onClick={() => setDrafts((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    ลบแถว
                  </Button>
                )}
              </Col>
            </Row>
          ))}

          <Space wrap>
            <Button icon={<PlusOutlined />} onClick={handleAddDraftRow}>
              เพิ่มแถวรายการ
            </Button>
            <Button type="primary" loading={saving} onClick={handleSaveBatch}>
              บันทึกค่าใช้จ่ายทั้งหมด
            </Button>
          </Space>
        </Space>
      </Card>

      {/* Monthly List */}
      <Card
        title={`รายการค่าใช้จ่ายเดือน ${formatThaiMonthYear(viewMonth)} (${monthExpenses.length} รายการ)`}
        styles={{ body: { padding: 14 } }}
        style={{ borderRadius: 12, borderColor: '#e5eceb' }}
      >
        <Table
          dataSource={monthExpenses}
          rowKey="id"
          size="middle"
          pagination={{ pageSize: 15 }}
          locale={{ emptyText: 'ยังไม่มีรายการค่าใช้จ่ายในเดือนนี้' }}
          columns={[
            {
              title: 'วันที่',
              dataIndex: 'expenseDate',
              width: 140,
              render: (d: string) => formatThaiDateBE(d),
            },
            {
              title: 'หมวดหมู่',
              dataIndex: 'category',
              width: 150,
              render: (cat: ExpenseCategory) => (
                <Tag color={EXPENSE_CATEGORY_META[cat].color}>
                  {EXPENSE_CATEGORY_META[cat].label}
                </Tag>
              ),
            },
            {
              title: 'รายละเอียด',
              dataIndex: 'note',
              render: (note: string) => note || <Text type="secondary">-</Text>,
            },
            {
              title: 'จำนวนเงิน',
              dataIndex: 'amount',
              width: 140,
              align: 'right',
              render: (amt: number) => <Text strong>฿{amt.toLocaleString()}</Text>,
            },
            {
              title: 'จัดการ',
              width: 110,
              render: (_, row) => (
                <Space size={4}>
                  <Button
                    size="small"
                    icon={<EditOutlined />}
                    onClick={() => openEditModal(row)}
                    aria-label="แก้ไข"
                  />
                  <Popconfirm
                    title="ยืนยันลบรายการค่าใช้จ่ายนี้?"
                    okText="ลบ"
                    cancelText="ยกเลิก"
                    onConfirm={async () => {
                      await onDelete(row.id);
                      message.success('ลบรายการเรียบร้อยแล้ว');
                    }}
                  >
                    <Button size="small" danger icon={<DeleteOutlined />} aria-label="ลบ" />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title="แก้ไขรายการค่าใช้จ่าย"
        open={Boolean(editing)}
        onCancel={() => setEditing(null)}
        onOk={handleSaveEdit}
        confirmLoading={saving}
        okText="บันทึก"
        cancelText="ยกเลิก"
      >
        <Form form={editForm} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item name="expenseDate" label="วันที่" rules={[{ required: true }]}>
            <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="category" label="หมวดหมู่" rules={[{ required: true }]}>
            <Select
              options={(Object.keys(EXPENSE_CATEGORY_META) as ExpenseCategory[]).map((k) => ({
                value: k,
                label: EXPENSE_CATEGORY_META[k].label,
              }))}
            />
          </Form.Item>
          <Form.Item name="amount" label="จำนวนเงิน (บาท)" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="note" label="รายละเอียด">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
};
