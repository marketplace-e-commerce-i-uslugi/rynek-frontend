import type { ChannelRef, Id, IsoDateTime } from './common';

export interface TiktokConnection {
  connected: boolean;
  displayName?: string | null;
  scopes: string[];
  expiresAt?: IsoDateTime | null;
  lastSyncAt?: IsoDateTime | null;
}

export interface ExternalVideo {
  externalVideoId: string;
  title: string;
  durationSec: number;
  coverUrl?: string | null;
  vertical: boolean;
  viewCount: number;
}

export interface Video {
  id: Id;
  title: string;
  embedUrl?: string | null;
  coverUrl?: string | null;
  durationSec: number;
  vertical: boolean;
  viewCount: number;
  captions: boolean;
  offerId?: Id | null;
  channel?: ChannelRef;
  tone: 1 | 2 | 3 | 4;
}

export interface TiktokPostRequest {
  offerId: Id;
  title: string;
  mediaId?: Id;
}

export interface TiktokPost {
  publishId: string;
  status: 'PROCESSING' | 'PUBLISHED' | 'FAILED' | 'PRIVATE_ONLY';
}
