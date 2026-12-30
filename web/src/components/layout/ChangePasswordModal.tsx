'use client';

import React, { useState } from 'react';
import { Form, Input, Modal, message } from 'antd';
import { api } from '@/lib/api-client';

interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({ open, onClose }) => {
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const handleSubmit = async () => {
    const vals = await form.validateFields();
    setSaving(true);
    try {
      await api.auth.changePassword(vals);
      form.resetFields();
      onClose();
      message.success('เปลี่ยนรหัสผ่านเรียบร้อยแล้ว');
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'เปลี่ยนรหัสผ่านไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="เปลี่ยนรหัสผ่าน"
      open={open}
      onCancel={onClose}
      onOk={handleSubmit}
      confirmLoading={saving}
      okText="บันทึกรหัสผ่านใหม่"
      cancelText="ยกเลิก"
    >
      <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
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
  );
};
