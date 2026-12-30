'use client';

import { useCallback, useEffect, useState } from 'react';
import { message } from 'antd';
import type {
  AuditLog,
  Booking,
  PackageItem,
  Room,
  RoomBlock,
  SessionPayload,
  User,
} from '@/types';
import { api } from '@/lib/api-client';

export function useBookingData(initialUser: SessionPayload) {
  const [user, setUser] = useState<SessionPayload>(initialUser);
  const [loading, setLoading] = useState(true);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [roomBlocks, setRoomBlocks] = useState<RoomBlock[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const reload = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.bootstrap();
      setUser(data.user);
      setRooms(data.rooms);
      setPackages(data.packages);
      setBookings(data.bookings);
      setRoomBlocks(data.roomBlocks);
      setUsers(data.users);
      setAuditLogs(data.auditLogs);
    } catch (err) {
      message.error(err instanceof Error ? err.message : 'โหลดข้อมูลไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return {
    user,
    loading,
    rooms,
    packages,
    bookings,
    roomBlocks,
    users,
    auditLogs,
    reload,
  };
}
