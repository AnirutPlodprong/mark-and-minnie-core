-- ============================================================================
-- Mark & Minnie Core — Room Booking Management System
-- 03_seed_sample_bookings.sql: Sample Bookings, Room Blocks & Audit Logs
-- OPTIONAL: Run for demo/testing. Skip this file for a clean production start.
-- ============================================================================

DO $$
DECLARE
  v_year   INTEGER := EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER;
  v_admin  INTEGER;
  v_pkg1   INTEGER;
  v_pkg2   INTEGER;
  v_pkg3   INTEGER;
  v_pkg4   INTEGER;
  v_b1     INTEGER;
  v_b2     INTEGER;
  v_b3     INTEGER;
  v_b4     INTEGER;
  v_b5     INTEGER;
  v_b6     INTEGER;
  v_b7     INTEGER;
BEGIN
  -- Skip if sample data already imported
  IF EXISTS (SELECT 1 FROM public.bookings) THEN
    RAISE NOTICE 'Bookings already exist — skipping sample bookings seed.';
    RETURN;
  END IF;

  SELECT id INTO v_admin FROM public.users WHERE username = 'admin01' LIMIT 1;
  SELECT id INTO v_pkg1 FROM public.packages WHERE name = 'ห้องพักอย่างเดียว' LIMIT 1;
  SELECT id INTO v_pkg2 FROM public.packages WHERE name = 'ห้องพัก + อาหารเช้า' LIMIT 1;
  SELECT id INTO v_pkg3 FROM public.packages WHERE name = 'ห้องพัก + อาหาร 3 มื้อ' LIMIT 1;
  SELECT id INTO v_pkg4 FROM public.packages WHERE name = 'แพ็กเกจสัมมนา + อาหาร 3 มื้อ' LIMIT 1;

  -- Booking 1: โรงเรียน ABC
  INSERT INTO public.bookings (booking_no, guest_name, contact_name, contact_phone, check_in, check_out, num_guests, package_id, status, color, note, created_by, created_at)
  VALUES (
    format('BK-%s-0001', v_year),
    'โรงเรียน ABC (ค่ายวิทยาศาสตร์)', 'ครูสมศรี ใจงาม', '081-234-5678',
    CURRENT_DATE - 1, CURRENT_DATE + 2, 24, v_pkg3, 'confirmed', '#2563EB',
    'มีนักเรียนแพ้อาหารทะเล 3 คน และขออาหารมังสวิรัติ 2 ชุด',
    v_admin, NOW() - INTERVAL '6 days'
  ) RETURNING id INTO v_b1;

  INSERT INTO public.booking_rooms (booking_id, room_id, check_in, check_out, guests_in_room, status)
  SELECT v_b1, r.id, CURRENT_DATE - 1, CURRENT_DATE + 2, r.capacity, 'active'
  FROM public.rooms r WHERE r.code IN ('A101', 'A102', 'A103', 'A104', 'A108');

  -- Booking 2: บริษัท XYZ เทคโนโลยี จำกัด
  INSERT INTO public.bookings (booking_no, guest_name, contact_name, contact_phone, check_in, check_out, num_guests, package_id, status, color, note, created_by, created_at)
  VALUES (
    format('BK-%s-0002', v_year),
    'บริษัท XYZ เทคโนโลยี จำกัด', 'คุณวิชัย การตลาด', '089-876-5432',
    CURRENT_DATE, CURRENT_DATE + 3, 16, v_pkg4, 'confirmed', '#7C3AED',
    'ขอจัดโต๊ะประชุมแบบ U-Shape และโปรเจกเตอร์เวลา 09:00 น.',
    v_admin, NOW() - INTERVAL '5 days'
  ) RETURNING id INTO v_b2;

  INSERT INTO public.booking_rooms (booking_id, room_id, check_in, check_out, guests_in_room, status)
  SELECT v_b2, r.id, CURRENT_DATE, CURRENT_DATE + 3, r.capacity, 'active'
  FROM public.rooms r WHERE r.code IN ('A201', 'A202', 'B201', 'B202');

  -- Booking 3: ชมรมวิ่งเพื่อสุขภาพ ชลบุรี (รอยืนยัน)
  INSERT INTO public.bookings (booking_no, guest_name, contact_name, contact_phone, check_in, check_out, num_guests, package_id, status, color, note, created_by, created_at)
  VALUES (
    format('BK-%s-0003', v_year),
    'ชมรมวิ่งเพื่อสุขภาพ ชลบุรี', 'คุณกิตติ นักวิ่ง', '086-555-1212',
    CURRENT_DATE, CURRENT_DATE + 2, 8, v_pkg2, 'tentative', '#D97706',
    'รอยืนยันยอดโอนมัดจำภายในเย็นนี้ ขออาหารเช้าเร็ว 06:30 น.',
    v_admin, NOW() - INTERVAL '2 days'
  ) RETURNING id INTO v_b3;

  INSERT INTO public.booking_rooms (booking_id, room_id, check_in, check_out, guests_in_room, status)
  SELECT v_b3, r.id, CURRENT_DATE, CURRENT_DATE + 2, r.capacity, 'active'
  FROM public.rooms r WHERE r.code IN ('A105', 'A106', 'B101');

  -- Booking 4: ครอบครัวคุณสมชาย (เข้าพักวันเดียวกับที่โรงเรียน ABC ออก — ทดสอบ BR-01)
  INSERT INTO public.bookings (booking_no, guest_name, contact_name, contact_phone, check_in, check_out, num_guests, package_id, status, color, note, created_by, created_at)
  VALUES (
    format('BK-%s-0004', v_year),
    'ครอบครัวคุณสมชาย ใจดี', 'คุณสมชาย ใจดี', '082-333-4455',
    CURRENT_DATE + 2, CURRENT_DATE + 4, 10, v_pkg2, 'confirmed', '#0D9488',
    'มีผู้สูงอายุ ขอห้องชั้น 1 ใกล้ทางเดิน (เข้าพักต่อจากโรงเรียน ABC วันเดียวกัน)',
    v_admin, NOW() - INTERVAL '4 days'
  ) RETURNING id INTO v_b4;

  INSERT INTO public.booking_rooms (booking_id, room_id, check_in, check_out, guests_in_room, status)
  SELECT v_b4, r.id, CURRENT_DATE + 2, CURRENT_DATE + 4, r.capacity, 'active'
  FROM public.rooms r WHERE r.code IN ('A101', 'B103');

  -- Booking 5: ค่ายอาสา มหาวิทยาลัยบูรพา
  INSERT INTO public.bookings (booking_no, guest_name, contact_name, contact_phone, check_in, check_out, num_guests, package_id, status, color, note, created_by, created_at)
  VALUES (
    format('BK-%s-0005', v_year),
    'ค่ายอาสา มหาวิทยาลัยบูรพา', 'น้องพลอย ประธานค่าย', '091-222-8899',
    CURRENT_DATE + 4, CURRENT_DATE + 7, 22, v_pkg3, 'confirmed', '#DB2777',
    'ขอพื้นที่ลานกิจกรรมช่วงเย็นวันที่ 1',
    v_admin, NOW() - INTERVAL '3 days'
  ) RETURNING id INTO v_b5;

  INSERT INTO public.booking_rooms (booking_id, room_id, check_in, check_out, guests_in_room, status)
  SELECT v_b5, r.id, CURRENT_DATE + 4, CURRENT_DATE + 7, r.capacity, 'active'
  FROM public.rooms r WHERE r.code IN ('A108', 'A204', 'A205', 'A107');

  -- Booking 6: คณะครู รร.สาธิตฯ (ผ่านมาแล้ว)
  INSERT INTO public.bookings (booking_no, guest_name, contact_name, contact_phone, check_in, check_out, num_guests, package_id, status, color, note, created_by, created_at)
  VALUES (
    format('BK-%s-0006', v_year),
    'คณะครู รร.สาธิตฯ', 'อ.นภา สุขสันต์', '084-999-1122',
    CURRENT_DATE - 4, CURRENT_DATE - 2, 8, v_pkg3, 'confirmed', '#4F46E5',
    'เข้าพักเรียบร้อยแล้ว',
    v_admin, NOW() - INTERVAL '12 days'
  ) RETURNING id INTO v_b6;

  INSERT INTO public.booking_rooms (booking_id, room_id, check_in, check_out, guests_in_room, status)
  SELECT v_b6, r.id, CURRENT_DATE - 4, CURRENT_DATE - 2, r.capacity, 'active'
  FROM public.rooms r WHERE r.code IN ('B101', 'B102');

  -- Booking 7: กลุ่มเพื่อนคุณมาร์ค (ยกเลิกแล้ว)
  INSERT INTO public.bookings (booking_no, guest_name, contact_name, contact_phone, check_in, check_out, num_guests, package_id, status, color, note, cancel_reason, created_by, created_at, updated_by, updated_at)
  VALUES (
    format('BK-%s-0007', v_year),
    'กลุ่มเพื่อนคุณมาร์ค', 'คุณมาร์ค', '085-777-3344',
    CURRENT_DATE + 5, CURRENT_DATE + 7, 6, v_pkg1, 'cancelled', '#DC2626',
    'ขอห้องติดสระ', 'ลูกค้าขอเลื่อนวันเดินทางเป็นเดือนหน้า',
    v_admin, NOW() - INTERVAL '7 days', v_admin, NOW() - INTERVAL '1 day'
  ) RETURNING id INTO v_b7;

  INSERT INTO public.booking_rooms (booking_id, room_id, check_in, check_out, guests_in_room, status)
  SELECT v_b7, r.id, CURRENT_DATE + 5, CURRENT_DATE + 7, r.capacity, 'cancelled'
  FROM public.rooms r WHERE r.code IN ('B101', 'A105');

  -- Sync yearly sequence counter
  INSERT INTO public.booking_sequences (year, last_seq)
  VALUES (v_year, 7)
  ON CONFLICT (year) DO UPDATE SET last_seq = GREATEST(public.booking_sequences.last_seq, 7);

  -- Sample Room Blocks
  INSERT INTO public.room_blocks (room_id, start_date, end_date, reason, created_by)
  SELECT r.id, CURRENT_DATE - 1, CURRENT_DATE + 4, 'ปรับปรุงและล้างระบบเครื่องปรับอากาศ', v_admin
  FROM public.rooms r WHERE r.code = 'A109';

  INSERT INTO public.room_blocks (room_id, start_date, end_date, reason, created_by)
  SELECT r.id, CURRENT_DATE + 3, CURRENT_DATE + 8, 'ซ่อมแซมห้องน้ำและทาสีใหม่', v_admin
  FROM public.rooms r WHERE r.code = 'B203';

  -- Sample Audit Logs
  INSERT INTO public.audit_logs (user_id, username, action, entity, entity_id, entity_label, summary, new_value, created_at)
  VALUES
    (v_admin, 'admin01', 'create', 'bookings', v_b1, format('BK-%s-0001', v_year),
     'สร้างการจอง โรงเรียน ABC (ค่ายวิทยาศาสตร์) จำนวน 5 ห้อง (24 คน)',
     '{"status":"confirmed","rooms":"A101, A102, A103, A104, A108"}'::jsonb, NOW() - INTERVAL '6 days'),
    (v_admin, 'admin01', 'create', 'bookings', v_b2, format('BK-%s-0002', v_year),
     'สร้างการจอง บริษัท XYZ เทคโนโลยี จำกัด จำนวน 4 ห้อง (16 คน)',
     '{"status":"confirmed","rooms":"A201, A202, B201, B202"}'::jsonb, NOW() - INTERVAL '5 days'),
    (v_admin, 'admin01', 'cancel', 'bookings', v_b7, format('BK-%s-0007', v_year),
     'ยกเลิกการจอง กลุ่มเพื่อนคุณมาร์ค — เหตุผล: ลูกค้าขอเลื่อนวันเดินทางเป็นเดือนหน้า',
     '{"status":"cancelled"}'::jsonb, NOW() - INTERVAL '1 day');
END $$;
