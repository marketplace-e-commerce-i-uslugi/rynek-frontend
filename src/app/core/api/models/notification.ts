import type { Id, IsoDateTime } from './common';

export interface AppNotification {
  id: Id;
  title: string;
  body: string;
  createdAt: IsoDateTime;
  read: boolean;
  link?: string | null;
}

export interface NotificationSettings {
  push: boolean;
  email: boolean;
  categories: Record<'messages' | 'orders' | 'bookings' | 'followed', boolean>;
}

export interface DeviceRegistration {
  id: Id;
  platform: 'WEB' | 'ANDROID' | 'IOS';
}
