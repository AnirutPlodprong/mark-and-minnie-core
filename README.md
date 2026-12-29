# Mark & Minnie Core — Room Booking Management System

ระบบบันทึกและจัดการการจองห้องพัก (Next.js App Router + Ant Design 5 + PostgreSQL / Supabase)

## โครงสร้างโปรเจกต์

- `sql/` — ไฟล์ SQL สำหรับ Import เข้า PostgreSQL / Supabase (ไม่มี Hardcode Data ในโค้ดแอป)
  - `01_schema.sql` — โครงสร้างตาราง, `btree_gist` Exclusion Constraint กันการจองซ้อน (`no_double_booking`), Indexes, RLS และ Transactional RPC Functions
  - `02_seed_master.sql` — ข้อมูลตั้งต้น (ผู้ใช้งาน, ห้องพัก 20 ห้องพร้อมพิกัดผังเริ่มต้น, Package 4 รายการ)
  - `03_seed_sample_bookings.sql` — ข้อมูลการจองตัวอย่าง ปิดห้องชั่วคราว และ Audit Log (ไม่จำเป็นต้องรันหากขึ้น Production จริง)
- `web/` — แอปพลิเคชันจริง (Next.js Full-stack App Router + API Routes + Ant Design 5)
- `prototype/` — ต้นแบบ UI เดิม (เก็บไว้เป็นอ้างอิง)
- `Mark-and-Minnie_booking.md` — เอกสาร SRS และการออกแบบระบบ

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
