import type { Id, IsoDateTime } from './common';

export interface Channel {
  id: Id;
  handle: string;
  name: string;
  description: string;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  verified: boolean;
  followersCount: number;
  offersCount: number;
  rating: { average: number; count: number };
  following?: boolean;
  notificationsOn?: boolean;
}

export interface ChannelAbout {
  description: string;
  address?: string | null;
  openingHours?: string | null;
  phone?: string | null;
  email?: string | null;
  company?: BusinessDetails | null;
  joinedAt: IsoDateTime;
}

export interface BusinessDetails {
  companyName: string;
  nip: string;
  registeredAddress: string;
}

export type VerificationStatus = 'NONE' | 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface CreateChannelRequest {
  name: string;
  handle: string;
  description?: string;
}

export interface UpdateChannelRequest {
  name?: string;
  description?: string;
  phone?: string;
  email?: string;
}

/** Wniosek o weryfikację kanału (panel ADMIN): dane firmy i krótko ważne adresy dokumentów. */
export interface VerificationApplication {
  channelId: Id;
  handle: string;
  name: string;
  companyName: string;
  nip: string;
  registeredAddress: string;
  documents: { mediaId: Id; url?: string | null; submittedAt: IsoDateTime }[];
}

export interface FollowedChannel {
  id: Id;
  handle: string;
  name: string;
  avatarUrl?: string | null;
  notificationsOn: boolean;
}
