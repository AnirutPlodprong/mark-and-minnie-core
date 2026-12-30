'use client';

import React from 'react';
import { ConfigProvider } from 'antd';
import thTH from 'antd/locale/th_TH';
import { APP_THEME } from '@/config/theme';

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <ConfigProvider locale={thTH} theme={APP_THEME}>
      {children}
    </ConfigProvider>
  );
}
