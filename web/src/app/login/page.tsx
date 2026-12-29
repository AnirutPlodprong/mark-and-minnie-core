'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Button, Card, ConfigProvider, Form, Input, Typography } from 'antd';
import { LockOutlined, UserOutlined } from '@ant-design/icons';
import thTH from 'antd/locale/th_TH';

const { Title, Text } = Typography;

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const onFinish = async (values: { username: string; password: string }) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || 'เข้าสู่ระบบไม่สำเร็จ');
        setLoading(false);
        return;
      }
      router.push('/');
      router.refresh();
    } catch {
      setErrorMsg('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
      setLoading(false);
    }
  };

  return (
    <ConfigProvider
      locale={thTH}
      theme={{
        token: {
          colorPrimary: '#0f766e',
          borderRadius: 8,
          fontFamily: "'Noto Sans Thai', -apple-system, BlinkMacSystemFont, sans-serif",
        },
      }}
    >
      <div
        style={{
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          padding: 20,
          background: 'linear-gradient(145deg, #f0fdfa 0%, #f4f7f8 55%, #e6f4f1 100%)',
        }}
      >
        <Card
          style={{
            width: '100%',
            maxWidth: 410,
            borderRadius: 16,
            borderColor: '#dceae8',
            boxShadow: '0 12px 32px rgba(15, 118, 110, 0.08)',
          }}
          styles={{ body: { padding: 32 } }}
        >
          <div style={{ textAlign: 'center', marginBottom: 24 }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 14,
                background: 'linear-gradient(135deg, #0f766e 0%, #14b8a6 100%)',
                color: '#fff',
                display: 'inline-grid',
                placeItems: 'center',
                fontWeight: 700,
                fontSize: 20,
                marginBottom: 12,
              }}
            >
              M&amp;M
            </div>
            <Title level={3} style={{ margin: '0 0 4px', color: '#142423' }}>
              Mark &amp; Minnie Core
            </Title>
            <Text type="secondary">ระบบบันทึกและจัดการการจองห้องพัก</Text>
          </div>

          {errorMsg && (
            <Alert type="error" showIcon message={errorMsg} style={{ marginBottom: 16 }} />
          )}

          <Form layout="vertical" onFinish={onFinish} autoComplete="off" size="large">
            <Form.Item
              name="username"
              label="ชื่อผู้ใช้ (Username)"
              rules={[{ required: true, message: 'กรุณากรอกชื่อผู้ใช้' }]}
            >
              <Input prefix={<UserOutlined />} placeholder="เช่น admin01" autoFocus />
            </Form.Item>

            <Form.Item
              name="password"
              label="รหัสผ่าน (Password)"
              rules={[{ required: true, message: 'กรุณากรอกรหัสผ่าน' }]}
            >
              <Input.Password prefix={<LockOutlined />} placeholder="รหัสผ่าน" />
            </Form.Item>

            <Button type="primary" htmlType="submit" loading={loading} block style={{ marginTop: 8 }}>
              เข้าสู่ระบบ
            </Button>
          </Form>
        </Card>
      </div>
    </ConfigProvider>
  );
}
