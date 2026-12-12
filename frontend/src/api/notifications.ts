import api from './client';
import { AppNotification, ScreenRoute } from '../types';

interface ApiNotification {
  id: string;
  recipientRole: string;
  recipientUserId?: string;
  title: string;
  message: string;
  severity: string;
  category: string;
  read: boolean;
  actionRoute?: string;
  actionLabel?: string;
  relatedEntityId?: string;
  createdAt: string;
}

function toIstTime(isoStr: string): string {
  try {
    const d = new Date(isoStr);
    const ist = new Date(d.getTime() + (5.5 * 60 * 60 * 1000) - d.getTimezoneOffset() * 60000);
    const hh = String(ist.getUTCHours()).padStart(2, '0');
    const mm = String(ist.getUTCMinutes()).padStart(2, '0');
    return `${hh}:${mm} IST`;
  } catch {
    return '';
  }
}

function mapNotification(n: ApiNotification): AppNotification {
  return {
    id: n.id,
    recipientRole: n.recipientRole as AppNotification['recipientRole'],
    recipientUserId: n.recipientUserId,
    title: n.title,
    message: n.message,
    severity: n.severity as AppNotification['severity'],
    category: n.category as AppNotification['category'],
    timestampIst: toIstTime(n.createdAt),
    read: n.read,
    actionRoute: n.actionRoute as ScreenRoute | undefined,
    actionLabel: n.actionLabel,
    relatedEntityId: n.relatedEntityId,
  };
}

export async function listNotificationsApi(): Promise<AppNotification[]> {
  const { data } = await api.get('/notifications');
  return (data.data.notifications as ApiNotification[]).map(mapNotification);
}

export async function markNotificationReadApi(notificationId: string): Promise<void> {
  await api.patch(`/notifications/${notificationId}/read`);
}

export async function markAllNotificationsReadApi(): Promise<void> {
  await api.post('/notifications/read-all');
}

export async function clearNotificationsApi(): Promise<void> {
  await api.delete('/notifications');
}
