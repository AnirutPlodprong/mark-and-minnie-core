import type {
  BookingMutationPayload,
  BookingMutationResponse,
  BootstrapResponse,
  BusinessSettings,
  CreateDocumentPayload,
  CreateExpenseItemPayload,
  CreatePackagePayload,
  CreateRoomBlockPayload,
  CreateRoomPayload,
  CreateUserPayload,
  DocumentRecord,
  PropertyExpense,
  RoomLayoutItem,
  UpdateExpensePayload,
  UpdateUserPayload,
} from '@/types';

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && typeof window !== 'undefined') {
      window.location.href = '/login';
    }
    throw new Error(data.message || data.error || 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
  }
  return data as T;
}

export const api = {
  bootstrap: () => apiFetch<BootstrapResponse>('/api/bootstrap'),

  auth: {
    logout: () => fetch('/api/auth/logout', { method: 'POST' }),
    changePassword: (payload: { currentPassword: string; newPassword: string }) =>
      apiFetch<void>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  },

  bookings: {
    create: (payload: BookingMutationPayload) =>
      apiFetch<BookingMutationResponse>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: BookingMutationPayload) =>
      apiFetch<BookingMutationResponse>(`/api/bookings/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    cancel: (id: number, reason: string) =>
      apiFetch<void>(`/api/bookings/${id}/cancel`, {
        method: 'PATCH',
        body: JSON.stringify({ reason }),
      }),
  },

  rooms: {
    create: (payload: CreateRoomPayload) =>
      apiFetch<void>('/api/rooms', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    toggleActive: (id: number, isActive: boolean) =>
      apiFetch<void>(`/api/rooms/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      }),
    toggleSellable: (id: number, isSellable: boolean) =>
      apiFetch<void>(`/api/rooms/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isSellable }),
      }),
    saveLayout: (items: RoomLayoutItem[]) =>
      apiFetch<void>('/api/rooms/layout', {
        method: 'PATCH',
        body: JSON.stringify({ items }),
      }),
  },

  packages: {
    create: (payload: CreatePackagePayload) =>
      apiFetch<void>('/api/packages', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    toggleActive: (id: number, isActive: boolean) =>
      apiFetch<void>(`/api/packages/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      }),
  },

  roomBlocks: {
    create: (payload: CreateRoomBlockPayload) =>
      apiFetch<void>('/api/room-blocks', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    remove: (id: number) =>
      apiFetch<void>(`/api/room-blocks/${id}`, {
        method: 'DELETE',
      }),
  },

  users: {
    create: (payload: CreateUserPayload) =>
      apiFetch<void>('/api/users', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: UpdateUserPayload) =>
      apiFetch<void>(`/api/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
  },

  expenses: {
    createBatch: (items: CreateExpenseItemPayload[]) =>
      apiFetch<{ expenses: PropertyExpense[] }>('/api/expenses', {
        method: 'POST',
        body: JSON.stringify({ items }),
      }),
    update: (id: number, payload: UpdateExpensePayload) =>
      apiFetch<{ expense: PropertyExpense }>(`/api/expenses/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    remove: (id: number) =>
      apiFetch<void>(`/api/expenses/${id}`, {
        method: 'DELETE',
      }),
  },

  businessSettings: {
    save: (payload: BusinessSettings) =>
      apiFetch<{ settings: BusinessSettings }>('/api/business-settings', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
  },

  documents: {
    create: (payload: CreateDocumentPayload) =>
      apiFetch<{ document: DocumentRecord }>('/api/documents', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  },
};
