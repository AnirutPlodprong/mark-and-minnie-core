# Mark & Minnie Core — Room Booking Management System

ระบบบันทึกและจัดการการจองห้องพัก (Next.js App Router + Ant Design 5 + PostgreSQL / Supabase)

## โครงสร้างโปรเจกต์

```text
Mark-and-Minnie_core/
├── docs/
│   └── booking-spec.md              # เอกสาร SRS และการออกแบบระบบ
├── sql/                             # ไฟล์ SQL สำหรับ Import เข้า PostgreSQL / Supabase
│   ├── 01_schema.sql                # โครงสร้างตาราง, btree_gist กันจองซ้อน, Indexes, RLS, RPC
│   ├── 02_seed_master.sql           # ข้อมูลตั้งต้น (ผู้ใช้, ห้องพัก 20 ห้อง, Package 4 รายการ)
│   └── 03_seed_sample_bookings.sql  # ข้อมูลตัวอย่างสำหรับทดสอบ (ไม่ต้องรันบน Production)
└── web/                             # Next.js 15 App Router Full-stack Application
    └── src/
        ├── app/                     # App Router Pages & REST API Route Handlers
        │   ├── api/                 # API Endpoints (auth, bootstrap, bookings, rooms, packages, users, ...)
        │   ├── login/               # หน้าเข้าสู่ระบบ
        │   ├── globals.css
        │   ├── layout.tsx
        │   └── page.tsx
        ├── components/              # Shared UI & Layout Components
        │   ├── layout/              # AppShell, ChangePasswordModal
        │   └── providers/           # AppThemeProvider (Ant Design ConfigProvider)
        ├── features/                # Feature-based Domain Modules
        │   ├── availability/        # AvailabilityView (Timeline / สรุปห้องว่างรายวัน)
        │   ├── bookings/            # BookingsListView, BookingDetailDrawer, BookingFormModal
        │   ├── calendar/            # CalendarView
        │   ├── reports/             # ReportsView
        │   ├── room-map/            # RoomMapView (Drag & Drop ผังห้อง)
        │   └── settings/            # SettingsView (ห้อง, ปิดห้อง, Package, ผู้ใช้, Audit Log)
        ├── config/                  # ค่าตั้งต้นระบบ (navigation.ts, theme.ts)
        ├── constants/               # ค่าคงที่ทางธุรกิจ (colors.ts)
        ├── hooks/                   # Custom React Hooks (useBookingData.ts)
        ├── lib/                     # Core Libraries (api-client, auth, mappers, supabase)
        ├── types/                   # TypeScript Types แยกหมวด (domain, api, database)
        └── utils/                   # Pure Utility Functions (date, booking)
```

## การนำเข้าข้อมูล SQL (Fresh Database)

รันไฟล์ตามลำดับใน Supabase SQL Editor หรือ `psql`:

```bash
psql "$DATABASE_URL" -f sql/01_schema.sql
psql "$DATABASE_URL" -f sql/02_seed_master.sql
# (ทางเลือก สำหรับทดสอบ)
psql "$DATABASE_URL" -f sql/03_seed_sample_bookings.sql
```

หากเชื่อมต่อผ่าน Supabase Data API ด้วย Publishable Key ให้ลงทะเบียน `SUPABASE_API_SECRET` hash ใน `app_private.api_secrets`:

```sql
INSERT INTO app_private.api_secrets (label, secret_sha)
VALUES ('nextjs-server', encode(extensions.digest('YOUR_SUPABASE_API_SECRET', 'sha256'), 'hex'))
ON CONFLICT (label) DO UPDATE SET secret_sha = EXCLUDED.secret_sha;
```

## การรันแอปพลิเคชัน

```bash
cd web
cp .env.example .env.local   # ตั้งค่าตัวแปรสภาพแวดล้อม
npm install
npm run dev                  # เปิดที่ http://localhost:3000
```

## บัญชีผู้ใช้เริ่มต้น (จาก `sql/02_seed_master.sql`)

| Username | Password | บทบาท |
|---|---|---|
| `admin01` | `admin1234` | Admin (จัดการได้ทั้งหมด) |
| `staff_front` | `staff1234` | Staff (ดูข้อมูลอย่างเดียว) |
| `staff_kitchen` | `staff1234` | Staff (ดูข้อมูลอย่างเดียว) |
