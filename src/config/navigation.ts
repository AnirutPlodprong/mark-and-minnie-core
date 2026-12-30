export type NavKey =
  | 'calendar'
  | 'room-map'
  | 'availability'
  | 'bookings'
  | 'reports'
  | 'settings';

export const PAGE_META: Record<NavKey, { title: string; subtitle: string }> = {
  calendar: {
    title: 'ปฏิทินการเข้าพัก (Calendar View)',
    subtitle: 'คลิกวันที่เพื่อดูกลุ่มผู้เข้าพัก ห้องที่ใช้ และห้องที่ยังว่าง',
  },
  'room-map': {
    title: 'ผังห้องพัก (Room Map View)',
    subtitle: 'เลือกอาคารและชั้น คลิกห้องเพื่อดูตารางจอง หรือจัดตำแหน่งผังแบบ Drag & Drop',
  },
  availability: {
    title: 'ตรวจสอบห้องว่าง (Availability / Timeline)',
    subtitle: 'สลับดูแบบตาราง Timeline ตามห้อง หรือสรุปรายวัน พร้อมค้นหาตามจำนวนคน',
  },
  bookings: {
    title: 'รายการจองทั้งหมด (Bookings)',
    subtitle: 'ค้นหา ดูรายละเอียด แก้ไข คัดลอก หรือยกเลิกการจอง',
  },
  reports: {
    title: 'รายงานผู้เข้าพักรายวัน (Reports)',
    subtitle: 'สรุปยอดผู้เข้าพักตาม Package สำหรับฝ่ายต้อนรับและฝ่ายอาหาร',
  },
  settings: {
    title: 'ตั้งค่าระบบและข้อมูลหลัก (Settings)',
    subtitle: 'จัดการห้องพัก ปิดห้องชั่วคราว Package ผู้ใช้งาน และ Audit Log',
  },
};
