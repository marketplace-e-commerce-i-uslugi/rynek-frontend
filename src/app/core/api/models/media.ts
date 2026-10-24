import type { Id } from './common';

export type MediaPurpose = 'OFFER_PHOTO' | 'AVATAR' | 'BANNER' | 'KYC_DOCUMENT' | 'CHAT_ATTACHMENT';

export interface CreateUploadRequest {
  purpose: MediaPurpose;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export interface UploadTicket {
  uploadId: Id;
  mediaId: Id;
  uploadUrl: string;
  expiresAt: string;
}

export interface Media {
  id: Id;
  purpose: MediaPurpose;
  status: 'PROCESSING' | 'READY';
  url: string;
  variants: Record<string, string>;
  altText?: string | null;
}
