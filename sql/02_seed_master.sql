-- ============================================================================
-- Mark & Minnie Core — Room Booking Management System
-- 02_seed_master.sql: Master Data (Users, Rooms with Canvas Coords, Packages)
-- Run AFTER 01_schema.sql — safe for production initialization
-- ============================================================================

-- 1. Initial Users (bcrypt hashed passwords via pgcrypto)
-- Default passwords:
--   admin01       -> admin1234
--   staff_front   -> staff1234
--   staff_kitchen -> staff1234
INSERT INTO public.users (username, password_hash, full_name, department, role, is_active)
VALUES
  ('admin01',       extensions.crypt('admin1234', extensions.gen_salt('bf', 10)), 'คุณมินนี่ (ผู้จัดการรีสอร์ต)', 'ผู้ดูแลระบบ',          'admin', TRUE),
  ('staff_front',   extensions.crypt('staff1234', extensions.gen_salt('bf', 10)), 'คุณสมหญิง ฝ่ายต้อนรับ',         'ฝ่ายต้อนรับ',          'staff', TRUE),
  ('staff_kitchen', extensions.crypt('staff1234', extensions.gen_salt('bf', 10)), 'เชฟประเสริฐ ฝ่ายอาหาร',         'ฝ่ายอาหารและจัดเลี้ยง', 'staff', TRUE)
ON CONFLICT (username) DO NOTHING;

-- 2. Initial Rooms (20 rooms across Building A & B with Drag & Drop Canvas Coordinates)
INSERT INTO public.rooms (code, name, building, floor, room_type, capacity, map_x, map_y, map_w, map_h, is_active)
VALUES
  -- อาคาร A ชั้น 1 (แถวบน 5 ห้อง, แถวล่าง 4 ห้อง เว้นช่องทางเดินตรงกลาง)
  ('A101', 'ห้อง A101 วิวสวน',    'A', 1, 'Deluxe',   4,  24,  28, 148, 102, TRUE),
  ('A102', 'ห้อง A102 วิวสวน',    'A', 1, 'Deluxe',   4, 188,  28, 148, 102, TRUE),
  ('A103', 'ห้อง A103 วิวสวน',    'A', 1, 'Deluxe',   4, 352,  28, 148, 102, TRUE),
  ('A104', 'ห้อง A104 วิวสวน',    'A', 1, 'Deluxe',   4, 516,  28, 148, 102, TRUE),
  ('A105', 'ห้อง A105 มาตรฐาน',   'A', 1, 'Standard', 2, 680,  28, 148, 102, TRUE),
  ('A106', 'ห้อง A106 มาตรฐาน',   'A', 1, 'Standard', 2,  24, 196, 148, 102, TRUE),
  ('A107', 'ห้อง A107 มาตรฐาน',   'A', 1, 'Standard', 2, 188, 196, 148, 102, TRUE),
  ('A108', 'ห้อง A108 รวมใหญ่',   'A', 1, 'Dorm',     8, 352, 196, 224, 102, TRUE),
  ('A109', 'ห้อง A109 รวมใหญ่',   'A', 1, 'Dorm',     8, 592, 196, 236, 102, TRUE),

  -- อาคาร A ชั้น 2 (5 ห้อง)
  ('A201', 'ห้อง A201 ระเบียงกว้าง', 'A', 2, 'Deluxe',   4,  24,  28, 168, 106, TRUE),
  ('A202', 'ห้อง A202 ระเบียงกว้าง', 'A', 2, 'Deluxe',   4, 212,  28, 168, 106, TRUE),
  ('A203', 'ห้อง A203 มาตรฐาน',    'A', 2, 'Standard', 2, 400,  28, 152, 106, TRUE),
  ('A204', 'ห้อง A204 รวมกลุ่ม',   'A', 2, 'Dorm',     6,  24, 196, 240, 106, TRUE),
  ('A205', 'ห้อง A205 รวมกลุ่ม',   'A', 2, 'Dorm',     6, 288, 196, 240, 106, TRUE),

  -- อาคาร B ชั้น 1 (วิลล่า 3 หลัง)
  ('B101', 'วิลล่า B101 ริมสระ',   'B', 1, 'Villa', 4,  24,  28, 220, 118, TRUE),
  ('B102', 'วิลล่า B102 ริมสระ',   'B', 1, 'Villa', 4, 268,  28, 220, 118, TRUE),
  ('B103', 'วิลล่า B103 ครอบครัว', 'B', 1, 'Villa', 6, 140, 196, 260, 118, TRUE),

  -- อาคาร B ชั้น 2 (3 ห้อง)
  ('B201', 'ห้อง B201 ดีลักซ์',   'B', 2, 'Deluxe', 4,  24,  28, 190, 108, TRUE),
  ('B202', 'ห้อง B202 ดีลักซ์',   'B', 2, 'Deluxe', 4, 236,  28, 190, 108, TRUE),
  ('B203', 'ห้อง B203 รวมใหญ่',   'B', 2, 'Dorm',   8,  24, 196, 280, 108, TRUE)
ON CONFLICT (code) DO NOTHING;

-- 3. Initial Packages (ราคาต่อคนต่อคืน)
INSERT INTO public.packages (name, description, price_per_person, is_active)
SELECT v.name, v.description, v.price_per_person, TRUE
FROM (VALUES
  ('ห้องพักอย่างเดียว',              'เฉพาะที่พัก ไม่รวมอาหาร',                                  550.00),
  ('ห้องพัก + อาหารเช้า',           'รวมบุฟเฟต์อาหารเช้า 07:00–10:00 น.',                      750.00),
  ('ห้องพัก + อาหาร 3 มื้อ',        'อาหารเช้า กลางวัน เย็น พร้อมน้ำดื่มและของว่าง',              1200.00),
  ('แพ็กเกจสัมมนา + อาหาร 3 มื้อ',  'ห้องพัก + อาหาร 3 มื้อ + ห้องประชุม + เบรค 2 มื้อ',       1550.00)
) AS v(name, description, price_per_person)
WHERE NOT EXISTS (SELECT 1 FROM public.packages p WHERE p.name = v.name);
