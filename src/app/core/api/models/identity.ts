import type { Address, Id, Role, ThemePreference } from './common';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface RegisterRequest {
  email?: string;
  phone?: string;
  password: string;
  displayName: string;
}

export interface LoginRequest {
  login: string;
  password: string;
}

export interface User {
  id: Id;
  email: string;
  phone?: string | null;
  phoneVerified: boolean;
  displayName: string;
  initials: string;
  avatarUrl?: string | null;
  roles: Role[];
  channelId?: Id | null;
  channelHandle?: string | null;
  onboarded: boolean;
}

export interface UpdateMeRequest {
  displayName?: string;
  email?: string;
  phone?: string;
}

export interface Preferences {
  interests: string[];
  location?: string | null;
  theme: ThemePreference;
}

export type AddressInput = Omit<Address, 'id'>;
