import type { Metadata } from 'next';
import { Noto_Sans_Thai } from 'next/font/google';
import { AntdRegistry } from '@ant-design/nextjs-registry';
import { AppThemeProvider } from '@/components/providers/AppThemeProvider';
import './globals.css';

const notoSansThai = Noto_Sans_Thai({
  subsets: ['thai', 'latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Mark & Minnie Core — ระบบบันทึกการจองห้องพัก',
  description: 'Room Booking Management System (Calendar, Drag & Drop Room Map, Timeline, Reports)',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={notoSansThai.className}>
      <body>
        <AntdRegistry>
          <AppThemeProvider>{children}</AppThemeProvider>
        </AntdRegistry>
      </body>
    </html>
  );
}
