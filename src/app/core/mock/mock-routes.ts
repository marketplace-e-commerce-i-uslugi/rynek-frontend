import { CATALOG_MOCKS, MEDIA_MOCKS, TIKTOK_MOCKS } from './handlers/catalog-media-tiktok.mock';
import { CHAT_MOCKS } from './handlers/chat.mock';
import { BOOKING_MOCKS, CART_MOCKS, ORDER_MOCKS, PAYMENT_MOCKS, SHIPPING_MOCKS } from './handlers/commerce.mock';
import { ENGAGEMENT_MOCKS, FEED_MOCKS, SEARCH_MOCKS } from './handlers/discovery.mock';
import { CHANNEL_MOCKS, IDENTITY_MOCKS } from './handlers/identity-channel.mock';
import { ANALYTICS_MOCKS, NOTIFICATION_MOCKS } from './handlers/notification-analytics.mock';
import type { MockRoute } from './mock-registry';

/** Wszystkie handlery mocków — po jednym na każdy publiczny endpoint (sprawdza endpoint-manifest.spec.ts). */
export const MOCK_ROUTES: readonly MockRoute[] = [
  ...IDENTITY_MOCKS, ...CHANNEL_MOCKS, ...CATALOG_MOCKS, ...MEDIA_MOCKS, ...TIKTOK_MOCKS, ...FEED_MOCKS,
  ...SEARCH_MOCKS, ...ENGAGEMENT_MOCKS, ...CHAT_MOCKS, ...CART_MOCKS, ...ORDER_MOCKS, ...PAYMENT_MOCKS,
  ...BOOKING_MOCKS, ...SHIPPING_MOCKS, ...NOTIFICATION_MOCKS, ...ANALYTICS_MOCKS,
];
