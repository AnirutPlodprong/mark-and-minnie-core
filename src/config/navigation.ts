export type NavKey =
  | 'calendar'
  | 'room-map'
  | 'availability'
  | 'bookings'
  | 'expenses'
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
    title: 'ปฏิทินห้อง & เช็กห้องว่าง (Timeline)',
    subtitle: 'ดูตารางห้องว่างทั้งเดือน อัตราเข้าพัก คัดลอกส่ง LINE หรือทำใบเสนอราคา',
  },
  bookings: {
    title: 'รายการจองทั้งหมด (Bookings)',
    subtitle: 'ค้นหาทุกเดือน สรุปยอดรับเงิน-ค้างชำระ แก้ไข ออกเอกสาร หรือยกเลิกการจอง',
  },
  expenses: {
    title: 'ค่าใช้จ่ายที่พัก (Property Expenses)',
    subtitle: 'บันทึกค่าน้ำ ค่าไฟ ค่าซักผ้า และค่าใช้จ่ายทั่วไปแบบหลายรายการพร้อมกัน',
  },
  reports: {
    title: 'รายงาน & สรุปยอดรายปี (Reports)',
    subtitle: 'สรุปยอดผู้เข้าพักรายวันตาม Package และสรุปรายได้-ค่าใช้จ่าย-กำไรรายปี',
  },
  settings: {
    title: 'ตั้งค่าระบบและข้อมูลหลัก (Settings)',
    subtitle: 'จัดการห้องพัก ปิดห้องชั่วคราว Package ข้อมูลกิจการ ผู้ใช้งาน และ Audit Log',
  },
};
