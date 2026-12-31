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

-- 2. Initial Rooms (17 rooms: มาร์ค 1–8 และ มินนี่ 1–9; มาร์ค 3 เป็นห้องสำนักงาน is_sellable = FALSE)
INSERT INTO public.rooms (code, name, building, floor, room_type, capacity, map_x, map_y, map_w, map_h, is_active, is_sellable)
VALUES
  -- ฝั่งมาร์ค (8 ห้อง — มาร์ค 3 เป็นสำนักงาน ไม่เปิดขาย)
  ('M1', 'มาร์ค 1', 'มาร์ค', 1, 'Standard', 4,  24,  28, 152, 102, TRUE, TRUE),
  ('M2', 'มาร์ค 2', 'มาร์ค', 1, 'Standard', 4, 192,  28, 152, 102, TRUE, TRUE),
  ('M3', 'มาร์ค 3 (สนง.)', 'มาร์ค', 1, 'Office',   2, 360,  28, 152, 102, TRUE, FALSE),
  ('M4', 'มาร์ค 4', 'มาร์ค', 1, 'Standard', 4, 528,  28, 152, 102, TRUE, TRUE),
  ('M5', 'มาร์ค 5', 'มาร์ค', 1, 'Standard', 4,  24, 168, 152, 102, TRUE, TRUE),
  ('M6', 'มาร์ค 6', 'มาร์ค', 1, 'Standard', 4, 192, 168, 152, 102, TRUE, TRUE),
  ('M7', 'มาร์ค 7', 'มาร์ค', 1, 'Standard', 4, 360, 168, 152, 102, TRUE, TRUE),
  ('M8', 'มาร์ค 8', 'มาร์ค', 1, 'Standard', 4, 528, 168, 152, 102, TRUE, TRUE),

  -- ฝั่งมินนี่ (9 ห้อง)
  ('N1', 'มินนี่ 1', 'มินนี่', 1, 'Standard', 4,  24,  28, 152, 102, TRUE, TRUE),
  ('N2', 'มินนี่ 2', 'มินนี่', 1, 'Standard', 4, 192,  28, 152, 102, TRUE, TRUE),
  ('N3', 'มินนี่ 3', 'มินนี่', 1, 'Standard', 4, 360,  28, 152, 102, TRUE, TRUE),
  ('N4', 'มินนี่ 4', 'มินนี่', 1, 'Standard', 4, 528,  28, 152, 102, TRUE, TRUE),
  ('N5', 'มินนี่ 5', 'มินนี่', 1, 'Standard', 4, 696,  28, 152, 102, TRUE, TRUE),
  ('N6', 'มินนี่ 6', 'มินนี่', 1, 'Standard', 4,  24, 168, 152, 102, TRUE, TRUE),
  ('N7', 'มินนี่ 7', 'มินนี่', 1, 'Standard', 4, 192, 168, 152, 102, TRUE, TRUE),
  ('N8', 'มินนี่ 8', 'มินนี่', 1, 'Standard', 4, 360, 168, 152, 102, TRUE, TRUE),
  ('N9', 'มินนี่ 9', 'มินนี่', 1, 'Standard', 4, 528, 168, 152, 102, TRUE, TRUE)
ON CONFLICT (code) DO NOTHING;

-- 2.1 Default Business Settings
INSERT INTO public.business_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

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
