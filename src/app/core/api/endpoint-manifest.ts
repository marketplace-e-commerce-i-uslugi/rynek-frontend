import type { Observable } from 'rxjs';
import type { Apis } from './apis';

export type HttpVerb = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * Pełna lista publicznych endpointów, z których korzysta frontend — po jednej pozycji na endpoint z README serwisów.
 * Poza listą: /internal/** (tylko między serwisami), webhooki dostawców i GET /tiktok/callback (redirect OAuth).
 * `java` to nazwa metody kontrolera w repozytorium serwisu — ułatwia przejście z frontendu do backendu.
 * Test endpoint-manifest.spec.ts sprawdza, że każde `call` wysyła dokładnie `verb path`, a mock zna każdy endpoint.
 */
export interface EndpointEntry {
  service: string;
  verb: HttpVerb;
  path: string;
  java: string;
  call: (api: Apis) => Observable<unknown>;
}

const x = 'x';
const money = { amount: 100, currency: 'PLN' as const };

export const ENDPOINTS: EndpointEntry[] = [
  // identity-service
  { service: 'identity', verb: 'POST', path: '/api/v1/auth/register', java: 'AuthController.register', call: (a) => a.identity.register({ email: x, password: x, displayName: x }) },
  { service: 'identity', verb: 'POST', path: '/api/v1/auth/login', java: 'AuthController.login', call: (a) => a.identity.login({ login: x, password: x }) },
  { service: 'identity', verb: 'POST', path: '/api/v1/auth/oauth/google', java: 'AuthController.loginWithGoogle', call: (a) => a.identity.loginWithGoogle(x) },
  { service: 'identity', verb: 'POST', path: '/api/v1/auth/refresh', java: 'AuthController.refreshToken', call: (a) => a.identity.refreshToken(x) },
  { service: 'identity', verb: 'POST', path: '/api/v1/auth/logout', java: 'AuthController.logout', call: (a) => a.identity.logout() },
  { service: 'identity', verb: 'GET', path: '/api/v1/users/me/sessions', java: 'AuthController.listSessions', call: (a) => a.identity.listSessions() },
  { service: 'identity', verb: 'POST', path: '/api/v1/users/me/sessions/logout-others', java: 'AuthController.logoutOtherSessions', call: (a) => a.identity.logoutOtherSessions() },
  { service: 'identity', verb: 'POST', path: '/api/v1/auth/password/forgot', java: 'AuthController.requestPasswordReset', call: (a) => a.identity.requestPasswordReset(x) },
  { service: 'identity', verb: 'POST', path: '/api/v1/auth/password/reset', java: 'AuthController.resetPassword', call: (a) => a.identity.resetPassword(x, x) },
  { service: 'identity', verb: 'POST', path: '/api/v1/auth/phone/verify/request', java: 'AuthController.requestPhoneVerification', call: (a) => a.identity.requestPhoneVerification(x) },
  { service: 'identity', verb: 'POST', path: '/api/v1/auth/phone/verify/confirm', java: 'AuthController.confirmPhoneVerification', call: (a) => a.identity.confirmPhoneVerification(x) },
  { service: 'identity', verb: 'GET', path: '/api/v1/users/me', java: 'UsersController.getMe', call: (a) => a.identity.getMe() },
  { service: 'identity', verb: 'PATCH', path: '/api/v1/users/me', java: 'UsersController.updateMe', call: (a) => a.identity.updateMe({}) },
  { service: 'identity', verb: 'DELETE', path: '/api/v1/users/me', java: 'UsersController.deleteMe', call: (a) => a.identity.deleteMe() },
  { service: 'identity', verb: 'PUT', path: '/api/v1/users/me/roles', java: 'UsersController.setRoles', call: (a) => a.identity.setRoles(['BUYER']) },
  { service: 'identity', verb: 'GET', path: '/api/v1/users/me/preferences', java: 'UsersController.getPreferences', call: (a) => a.identity.getPreferences() },
  { service: 'identity', verb: 'PUT', path: '/api/v1/users/me/preferences', java: 'UsersController.setPreferences', call: (a) => a.identity.setPreferences({ interests: [], theme: 'system' }) },
  { service: 'identity', verb: 'GET', path: '/api/v1/users/me/addresses', java: 'UsersController.listAddresses', call: (a) => a.identity.listAddresses() },
  { service: 'identity', verb: 'POST', path: '/api/v1/users/me/addresses', java: 'UsersController.createAddress', call: (a) => a.identity.createAddress({ fullName: x, phone: x, street: x, postalCode: x, city: x }) },
  { service: 'identity', verb: 'PATCH', path: '/api/v1/users/me/addresses/{addressId}', java: 'UsersController.updateAddress', call: (a) => a.identity.updateAddress(x, {}) },
  { service: 'identity', verb: 'DELETE', path: '/api/v1/users/me/addresses/{addressId}', java: 'UsersController.deleteAddress', call: (a) => a.identity.deleteAddress(x) },
  { service: 'identity', verb: 'GET', path: '/api/v1/users/me/saved', java: 'UsersController.listSavedOffers', call: (a) => a.identity.listSavedOffers() },
  { service: 'identity', verb: 'GET', path: '/api/v1/users/me/saved/{offerId}', java: 'UsersController.isOfferSaved', call: (a) => a.identity.isOfferSaved(x) },
  { service: 'identity', verb: 'PUT', path: '/api/v1/users/me/saved/{offerId}', java: 'UsersController.saveOffer', call: (a) => a.identity.saveOffer(x) },
  { service: 'identity', verb: 'DELETE', path: '/api/v1/users/me/saved/{offerId}', java: 'UsersController.unsaveOffer', call: (a) => a.identity.unsaveOffer(x) },

  // channel-service
  { service: 'channel', verb: 'POST', path: '/api/v1/channels', java: 'ChannelsController.createChannel', call: (a) => a.channel.createChannel({ name: x, handle: x }) },
  { service: 'channel', verb: 'GET', path: '/api/v1/channels/{channelId}', java: 'ChannelsController.getChannel', call: (a) => a.channel.getChannel(x) },
  { service: 'channel', verb: 'GET', path: '/api/v1/channels/by-handle/{handle}', java: 'ChannelsController.getChannelByHandle', call: (a) => a.channel.getChannelByHandle(x) },
  { service: 'channel', verb: 'PATCH', path: '/api/v1/channels/{channelId}', java: 'ChannelsController.updateChannel', call: (a) => a.channel.updateChannel(x, {}) },
  { service: 'channel', verb: 'PUT', path: '/api/v1/channels/{channelId}/avatar', java: 'ChannelsController.setAvatar', call: (a) => a.channel.setAvatar(x, x) },
  { service: 'channel', verb: 'PUT', path: '/api/v1/channels/{channelId}/banner', java: 'ChannelsController.setBanner', call: (a) => a.channel.setBanner(x, x) },
  { service: 'channel', verb: 'GET', path: '/api/v1/channels/{channelId}/about', java: 'ChannelsController.getAbout', call: (a) => a.channel.getAbout(x) },
  { service: 'channel', verb: 'PUT', path: '/api/v1/channels/{channelId}/business-details', java: 'ChannelsController.setBusinessDetails', call: (a) => a.channel.setBusinessDetails(x, { companyName: x, nip: x, registeredAddress: x }) },
  { service: 'channel', verb: 'POST', path: '/api/v1/channels/{channelId}/verification', java: 'ChannelsController.requestVerification', call: (a) => a.channel.requestVerification(x, []) },
  { service: 'channel', verb: 'GET', path: '/api/v1/channels/{channelId}/verification', java: 'ChannelsController.getVerificationStatus', call: (a) => a.channel.getVerificationStatus(x) },
  { service: 'channel', verb: 'POST', path: '/api/v1/channels/{channelId}/follow', java: 'ChannelsController.follow', call: (a) => a.channel.follow(x) },
  { service: 'channel', verb: 'DELETE', path: '/api/v1/channels/{channelId}/follow', java: 'ChannelsController.unfollow', call: (a) => a.channel.unfollow(x) },
  { service: 'channel', verb: 'PATCH', path: '/api/v1/channels/{channelId}/follow', java: 'ChannelsController.updateFollowNotifications', call: (a) => a.channel.updateFollowNotifications(x, true) },
  { service: 'channel', verb: 'GET', path: '/api/v1/users/me/following', java: 'UsersController.listFollowedChannels', call: (a) => a.channel.listFollowedChannels() },

  // catalog-service
  { service: 'catalog', verb: 'GET', path: '/api/v1/categories', java: 'CategoriesController.listCategories', call: (a) => a.catalog.listCategories() },
  { service: 'catalog', verb: 'GET', path: '/api/v1/categories/{categoryId}/attributes', java: 'CategoriesController.getAttributes', call: (a) => a.catalog.getAttributes(x) },
  { service: 'catalog', verb: 'POST', path: '/api/v1/offers', java: 'OffersController.createOffer', call: (a) => a.catalog.createOffer({}) },
  { service: 'catalog', verb: 'GET', path: '/api/v1/offers/{offerId}', java: 'OffersController.getOffer', call: (a) => a.catalog.getOffer(x) },
  { service: 'catalog', verb: 'PATCH', path: '/api/v1/offers/{offerId}', java: 'OffersController.updateOffer', call: (a) => a.catalog.updateOffer(x, {}) },
  { service: 'catalog', verb: 'PUT', path: '/api/v1/offers/{offerId}/media', java: 'OffersController.setMedia', call: (a) => a.catalog.setMedia(x, { photoMediaIds: [] }) },
  { service: 'catalog', verb: 'PUT', path: '/api/v1/offers/{offerId}/service-details', java: 'OffersController.setServiceDetails', call: (a) => a.catalog.setServiceDetails(x, { priceFrom: money, unit: x, area: x, durationMin: 60, depositPercent: 20 }) },
  { service: 'catalog', verb: 'PATCH', path: '/api/v1/offers/{offerId}/stock', java: 'OffersController.updateStock', call: (a) => a.catalog.updateStock(x, 1) },
  { service: 'catalog', verb: 'GET', path: '/api/v1/offers/{offerId}/quality-score', java: 'OffersController.getQualityScore', call: (a) => a.catalog.getQualityScore(x) },
  { service: 'catalog', verb: 'POST', path: '/api/v1/offers/{offerId}/publish', java: 'OffersController.publish', call: (a) => a.catalog.publish(x) },
  { service: 'catalog', verb: 'POST', path: '/api/v1/offers/{offerId}/unpublish', java: 'OffersController.unpublish', call: (a) => a.catalog.unpublish(x) },
  { service: 'catalog', verb: 'POST', path: '/api/v1/offers/{offerId}/duplicate', java: 'OffersController.duplicate', call: (a) => a.catalog.duplicate(x) },
  { service: 'catalog', verb: 'DELETE', path: '/api/v1/offers/{offerId}', java: 'OffersController.deleteOffer', call: (a) => a.catalog.deleteOffer(x) },
  { service: 'catalog', verb: 'GET', path: '/api/v1/offers/mine', java: 'OffersController.listMyOffers', call: (a) => a.catalog.listMyOffers() },
  { service: 'catalog', verb: 'GET', path: '/api/v1/offers', java: 'OffersController.listOffers', call: (a) => a.catalog.listOffers(x) },
  { service: 'catalog', verb: 'GET', path: '/api/v1/offers/batch', java: 'OffersController.getOffersBatch', call: (a) => a.catalog.getOffersBatch([x]) },

  // media-service
  { service: 'media', verb: 'POST', path: '/api/v1/media/uploads', java: 'MediaController.createUpload', call: (a) => a.media.createUpload({ purpose: 'OFFER_PHOTO', fileName: x, contentType: x, sizeBytes: 1 }) },
  { service: 'media', verb: 'POST', path: '/api/v1/media/uploads/{uploadId}/complete', java: 'MediaController.completeUpload', call: (a) => a.media.completeUpload(x) },
  { service: 'media', verb: 'GET', path: '/api/v1/media/{mediaId}', java: 'MediaController.getMedia', call: (a) => a.media.getMedia(x) },
  { service: 'media', verb: 'PATCH', path: '/api/v1/media/{mediaId}', java: 'MediaController.updateMedia', call: (a) => a.media.updateMedia(x, x) },
  { service: 'media', verb: 'DELETE', path: '/api/v1/media/{mediaId}', java: 'MediaController.deleteMedia', call: (a) => a.media.deleteMedia(x) },

  // tiktok-integration-service
  { service: 'tiktok-integration', verb: 'GET', path: '/api/v1/tiktok/connect/url', java: 'TiktokController.getConnectUrl', call: (a) => a.tiktok.getConnectUrl() },
  { service: 'tiktok-integration', verb: 'GET', path: '/api/v1/tiktok/connection', java: 'TiktokController.getConnection', call: (a) => a.tiktok.getConnection() },
  { service: 'tiktok-integration', verb: 'DELETE', path: '/api/v1/tiktok/connection', java: 'TiktokController.disconnect', call: (a) => a.tiktok.disconnect() },
  { service: 'tiktok-integration', verb: 'POST', path: '/api/v1/tiktok/sync', java: 'TiktokController.sync', call: (a) => a.tiktok.sync() },
  { service: 'tiktok-integration', verb: 'GET', path: '/api/v1/tiktok/me/videos', java: 'TiktokController.listMyVideos', call: (a) => a.tiktok.listMyVideos() },
  { service: 'tiktok-integration', verb: 'POST', path: '/api/v1/tiktok/me/videos/{externalVideoId}/attach', java: 'TiktokController.attachVideoToOffer', call: (a) => a.tiktok.attachVideoToOffer(x, x) },
  { service: 'tiktok-integration', verb: 'POST', path: '/api/v1/tiktok/posts', java: 'TiktokController.createPost', call: (a) => a.tiktok.createPost({ offerId: x, title: x }) },
  { service: 'tiktok-integration', verb: 'GET', path: '/api/v1/tiktok/posts/{publishId}/status', java: 'TiktokController.getPostStatus', call: (a) => a.tiktok.getPostStatus(x) },
  { service: 'tiktok-integration', verb: 'POST', path: '/api/v1/videos/by-link', java: 'VideosController.addVideoByLink', call: (a) => a.tiktok.addVideoByLink(x) },
  { service: 'tiktok-integration', verb: 'GET', path: '/api/v1/videos/{videoId}', java: 'VideosController.getVideo', call: (a) => a.tiktok.getVideo(x) },
  { service: 'tiktok-integration', verb: 'GET', path: '/api/v1/videos/shorts', java: 'VideosController.listShorts', call: (a) => a.tiktok.listShorts() },
  { service: 'tiktok-integration', verb: 'GET', path: '/api/v1/offers/{offerId}/video', java: 'OffersController.getVideo', call: (a) => a.tiktok.getVideoForOffer(x) },
  { service: 'tiktok-integration', verb: 'GET', path: '/api/v1/channels/{channelId}/videos', java: 'ChannelsController.getVideos', call: (a) => a.tiktok.getVideos(x) },

  // feed-service
  { service: 'feed', verb: 'GET', path: '/api/v1/feed/home', java: 'FeedController.getHomeFeed', call: (a) => a.feed.getHomeFeed() },
  { service: 'feed', verb: 'GET', path: '/api/v1/feed/chips', java: 'FeedController.getChips', call: (a) => a.feed.getChips() },
  { service: 'feed', verb: 'GET', path: '/api/v1/feed/shorts', java: 'FeedController.getShortsFeed', call: (a) => a.feed.getShortsFeed() },
  { service: 'feed', verb: 'GET', path: '/api/v1/feed/following', java: 'FeedController.getFollowingFeed', call: (a) => a.feed.getFollowingFeed() },
  { service: 'feed', verb: 'GET', path: '/api/v1/feed/related', java: 'FeedController.getRelatedOffers', call: (a) => a.feed.getRelatedOffers(x) },
  { service: 'feed', verb: 'POST', path: '/api/v1/feed/events', java: 'FeedController.recordEvents', call: (a) => a.feed.recordEvents([]) },

  // search-service
  { service: 'search', verb: 'GET', path: '/api/v1/search/offers', java: 'SearchController.searchOffers', call: (a) => a.search.searchOffers({ q: x }) },
  { service: 'search', verb: 'GET', path: '/api/v1/search/suggest', java: 'SearchController.suggest', call: (a) => a.search.suggest(x) },
  { service: 'search', verb: 'GET', path: '/api/v1/search/channels', java: 'SearchController.searchChannels', call: (a) => a.search.searchChannels(x) },
  { service: 'search', verb: 'GET', path: '/api/v1/search/locations', java: 'SearchController.searchLocations', call: (a) => a.search.searchLocations(x) },
  { service: 'search', verb: 'GET', path: '/api/v1/search/history', java: 'SearchController.getHistory', call: (a) => a.search.getHistory() },
  { service: 'search', verb: 'DELETE', path: '/api/v1/search/history', java: 'SearchController.clearHistory', call: (a) => a.search.clearHistory() },
  { service: 'search', verb: 'GET', path: '/api/v1/search/saved', java: 'SearchController.listSavedSearches', call: (a) => a.search.listSavedSearches() },
  { service: 'search', verb: 'POST', path: '/api/v1/search/saved', java: 'SearchController.createSavedSearch', call: (a) => a.search.createSavedSearch({ label: x, filters: {}, notify: true }) },
  { service: 'search', verb: 'DELETE', path: '/api/v1/search/saved/{savedSearchId}', java: 'SearchController.deleteSavedSearch', call: (a) => a.search.deleteSavedSearch(x) },

  // engagement-service
  { service: 'engagement', verb: 'GET', path: '/api/v1/offers/{offerId}/questions', java: 'OffersController.listQuestions', call: (a) => a.engagement.listQuestions(x) },
  { service: 'engagement', verb: 'POST', path: '/api/v1/offers/{offerId}/questions', java: 'OffersController.createQuestion', call: (a) => a.engagement.createQuestion(x, x) },
  { service: 'engagement', verb: 'PUT', path: '/api/v1/offers/{offerId}/like', java: 'OffersController.likeOffer', call: (a) => a.engagement.likeOffer(x) },
  { service: 'engagement', verb: 'DELETE', path: '/api/v1/offers/{offerId}/like', java: 'OffersController.unlikeOffer', call: (a) => a.engagement.unlikeOffer(x) },
  { service: 'engagement', verb: 'POST', path: '/api/v1/questions/{questionId}/answers', java: 'QuestionsController.answerQuestion', call: (a) => a.engagement.answerQuestion(x, x) },
  { service: 'engagement', verb: 'PATCH', path: '/api/v1/questions/{questionId}', java: 'QuestionsController.updateQuestion', call: (a) => a.engagement.updateQuestion(x, x) },
  { service: 'engagement', verb: 'DELETE', path: '/api/v1/questions/{questionId}', java: 'QuestionsController.deleteQuestion', call: (a) => a.engagement.deleteQuestion(x) },
  { service: 'engagement', verb: 'PUT', path: '/api/v1/questions/{questionId}/like', java: 'QuestionsController.likeQuestion', call: (a) => a.engagement.likeQuestion(x) },
  { service: 'engagement', verb: 'GET', path: '/api/v1/channels/{channelId}/reviews', java: 'ChannelsController.listReviews', call: (a) => a.engagement.listReviews(x) },
  { service: 'engagement', verb: 'GET', path: '/api/v1/channels/{channelId}/rating-summary', java: 'ChannelsController.getRatingSummary', call: (a) => a.engagement.getRatingSummary(x) },
  { service: 'engagement', verb: 'POST', path: '/api/v1/orders/{orderId}/review', java: 'OrdersController.reviewOrder', call: (a) => a.engagement.reviewOrder(x, { rating: 5, text: x }) },
  { service: 'engagement', verb: 'POST', path: '/api/v1/bookings/{bookingId}/review', java: 'BookingsController.reviewBooking', call: (a) => a.engagement.reviewBooking(x, { rating: 5, text: x }) },
  { service: 'engagement', verb: 'POST', path: '/api/v1/reviews/{reviewId}/reply', java: 'ReviewsController.replyToReview', call: (a) => a.engagement.replyToReview(x, x) },
  { service: 'engagement', verb: 'GET', path: '/api/v1/admin/reports', java: 'AdminReportsController.listReports', call: (a) => a.engagement.listAdminReports() },
  { service: 'engagement', verb: 'POST', path: '/api/v1/admin/reports/{reportId}/reject', java: 'AdminReportsController.rejectReport', call: (a) => a.engagement.rejectReport(x) },
  { service: 'engagement', verb: 'POST', path: '/api/v1/admin/reports/{reportId}/resolve', java: 'AdminReportsController.resolveReport', call: (a) => a.engagement.resolveReport(x, { removeContent: false }) },
  { service: 'engagement', verb: 'POST', path: '/api/v1/admin/offers/{offerId}/unblock', java: 'AdminReportsController.unblockOffer', call: (a) => a.engagement.unblockOffer(x) },
  { service: 'engagement', verb: 'POST', path: '/api/v1/reports', java: 'ReportsController.createReport', call: (a) => a.engagement.createReport({ targetType: 'OFFER', targetId: x, reason: x }) },

  // chat-service
  { service: 'chat', verb: 'GET', path: '/api/v1/chats', java: 'ChatsController.listChats', call: (a) => a.chat.listChats() },
  { service: 'chat', verb: 'POST', path: '/api/v1/chats', java: 'ChatsController.createChat', call: (a) => a.chat.createChat(x) },
  { service: 'chat', verb: 'GET', path: '/api/v1/chats/{chatId}', java: 'ChatsController.getChat', call: (a) => a.chat.getChat(x) },
  { service: 'chat', verb: 'GET', path: '/api/v1/chats/{chatId}/messages', java: 'ChatsController.listMessages', call: (a) => a.chat.listMessages(x) },
  { service: 'chat', verb: 'POST', path: '/api/v1/chats/{chatId}/messages', java: 'ChatsController.createMessage', call: (a) => a.chat.createMessage(x, { text: x }) },
  { service: 'chat', verb: 'POST', path: '/api/v1/chats/{chatId}/read', java: 'ChatsController.markAsRead', call: (a) => a.chat.markAsRead(x) },
  { service: 'chat', verb: 'POST', path: '/api/v1/chats/{chatId}/price-offers', java: 'ChatsController.createPriceOffer', call: (a) => a.chat.createPriceOffer(x, money) },
  { service: 'chat', verb: 'POST', path: '/api/v1/chats/{chatId}/price-offers/{priceOfferId}/accept', java: 'ChatsController.acceptPriceOffer', call: (a) => a.chat.acceptPriceOffer(x, x) },
  { service: 'chat', verb: 'POST', path: '/api/v1/chats/{chatId}/price-offers/{priceOfferId}/decline', java: 'ChatsController.declinePriceOffer', call: (a) => a.chat.declinePriceOffer(x, x) },
  { service: 'chat', verb: 'POST', path: '/api/v1/chats/{chatId}/block', java: 'ChatsController.blockParticipant', call: (a) => a.chat.blockParticipant(x) },
  { service: 'chat', verb: 'GET', path: '/api/v1/chats/quick-replies', java: 'ChatsController.getQuickReplies', call: (a) => a.chat.getQuickReplies() },
  { service: 'chat', verb: 'GET', path: '/api/v1/chats/unread-count', java: 'ChatsController.getUnreadCount', call: (a) => a.chat.getUnreadCount() },

  // cart-service
  { service: 'cart', verb: 'GET', path: '/api/v1/cart', java: 'CartController.getCart', call: (a) => a.cart.getCart() },
  { service: 'cart', verb: 'POST', path: '/api/v1/cart/items', java: 'CartController.addItem', call: (a) => a.cart.addItem(x) },
  { service: 'cart', verb: 'PATCH', path: '/api/v1/cart/items/{itemId}', java: 'CartController.updateItemQuantity', call: (a) => a.cart.updateItemQuantity(x, 2) },
  { service: 'cart', verb: 'DELETE', path: '/api/v1/cart/items/{itemId}', java: 'CartController.removeItem', call: (a) => a.cart.removeItem(x) },
  { service: 'cart', verb: 'PUT', path: '/api/v1/cart/sellers/{channelId}/shipping', java: 'CartController.setSellerShipping', call: (a) => a.cart.setSellerShipping(x, x) },
  { service: 'cart', verb: 'POST', path: '/api/v1/cart/checkout/preview', java: 'CartController.previewCheckout', call: (a) => a.cart.previewCheckout() },
  { service: 'cart', verb: 'DELETE', path: '/api/v1/cart', java: 'CartController.clearCart', call: (a) => a.cart.clearCart() },

  // order-service
  { service: 'order', verb: 'POST', path: '/api/v1/orders', java: 'OrdersController.createOrder', call: (a) => a.order.createOrder({ source: 'CART', addressId: x }) },
  { service: 'order', verb: 'GET', path: '/api/v1/orders/mine', java: 'OrdersController.listMyOrders', call: (a) => a.order.listMyOrders() },
  { service: 'order', verb: 'GET', path: '/api/v1/orders/{orderId}', java: 'OrdersController.getOrder', call: (a) => a.order.getOrder(x) },
  { service: 'order', verb: 'GET', path: '/api/v1/orders/{orderId}/timeline', java: 'OrdersController.getTimeline', call: (a) => a.order.getTimeline(x) },
  { service: 'order', verb: 'POST', path: '/api/v1/orders/{orderId}/cancel', java: 'OrdersController.cancelOrder', call: (a) => a.order.cancelOrder(x) },
  { service: 'order', verb: 'POST', path: '/api/v1/orders/{orderId}/returns', java: 'OrdersController.requestReturn', call: (a) => a.order.requestReturn(x, x) },
  { service: 'order', verb: 'GET', path: '/api/v1/seller/orders', java: 'SellerOrdersController.listOrders', call: (a) => a.order.listSellerOrders() },
  { service: 'order', verb: 'POST', path: '/api/v1/seller/orders/{orderId}/ship', java: 'SellerOrdersController.markShipped', call: (a) => a.order.markShipped(x, x) },
  { service: 'order', verb: 'POST', path: '/api/v1/seller/orders/{orderId}/status', java: 'SellerOrdersController.changeStatus', call: (a) => a.order.changeStatus(x, 'W drodze') },
  { service: 'order', verb: 'POST', path: '/api/v1/seller/orders/{orderId}/returns/reject', java: 'SellerOrdersController.rejectReturn', call: (a) => a.order.rejectReturn(x, x) },

  // payment-service
  { service: 'payment', verb: 'GET', path: '/api/v1/payments/methods', java: 'PaymentsController.listPaymentMethods', call: (a) => a.payment.listPaymentMethods() },
  { service: 'payment', verb: 'POST', path: '/api/v1/payments', java: 'PaymentsController.createPayment', call: (a) => a.payment.createPayment({ referenceType: 'ORDER', referenceId: x, method: 'BLIK' }) },
  { service: 'payment', verb: 'POST', path: '/api/v1/payments/{paymentId}/blik', java: 'PaymentsController.confirmBlik', call: (a) => a.payment.confirmBlik(x, '123456') },
  { service: 'payment', verb: 'GET', path: '/api/v1/payments/{paymentId}', java: 'PaymentsController.getPayment', call: (a) => a.payment.getPayment(x) },
  { service: 'payment', verb: 'POST', path: '/api/v1/payments/{paymentId}/refund', java: 'PaymentsController.refund', call: (a) => a.payment.refund(x, x) },
  { service: 'payment', verb: 'GET', path: '/api/v1/seller/payouts', java: 'SellerPayoutsController.listPayouts', call: (a) => a.payment.listPayouts() },
  { service: 'channel', verb: 'GET', path: '/api/v1/admin/channel-verifications', java: 'AdminVerificationsController.list', call: (a) => a.channel.listVerificationApplications() },
  { service: 'channel', verb: 'POST', path: '/api/v1/admin/channel-verifications/{channelId}/approve', java: 'AdminVerificationsController.approve', call: (a) => a.channel.approveVerification(x) },
  { service: 'channel', verb: 'POST', path: '/api/v1/admin/channel-verifications/{channelId}/reject', java: 'AdminVerificationsController.reject', call: (a) => a.channel.rejectVerification(x) },
  { service: 'payment', verb: 'GET', path: '/api/v1/seller/earnings', java: 'SellerBalanceController.listEarnings', call: (a) => a.payment.listEarnings() },
  { service: 'payment', verb: 'GET', path: '/api/v1/seller/balance', java: 'SellerBalanceController.getBalance', call: (a) => a.payment.getBalance() },
  { service: 'payment', verb: 'GET', path: '/api/v1/seller/payout-account', java: 'SellerPayoutAccountController.getPayoutAccount', call: (a) => a.payment.getPayoutAccount() },
  { service: 'payment', verb: 'PUT', path: '/api/v1/seller/payout-account', java: 'SellerPayoutAccountController.setPayoutAccount', call: (a) => a.payment.setPayoutAccount({ holder: x, iban: x }) },

  // booking-service
  { service: 'booking', verb: 'GET', path: '/api/v1/services/{offerId}/availability', java: 'ServicesController.getAvailability', call: (a) => a.booking.getAvailability(x) },
  { service: 'booking', verb: 'PUT', path: '/api/v1/services/{offerId}/availability', java: 'ServicesController.setAvailability', call: (a) => a.booking.setAvailability(x, { weekly: [], exceptions: [], slotMinutes: 60 }) },
  { service: 'booking', verb: 'GET', path: '/api/v1/services/{offerId}/slots', java: 'ServicesController.listFreeSlots', call: (a) => a.booking.listFreeSlots(x, x, x) },
  { service: 'booking', verb: 'GET', path: '/api/v1/services/{offerId}/next-slot', java: 'ServicesController.getNextSlot', call: (a) => a.booking.getNextSlot(x) },
  { service: 'booking', verb: 'POST', path: '/api/v1/bookings', java: 'BookingsController.createBooking', call: (a) => a.booking.createBooking({ offerId: x, start: x, address: x }) },
  { service: 'booking', verb: 'GET', path: '/api/v1/bookings/mine', java: 'BookingsController.listMyBookings', call: (a) => a.booking.listMyBookings() },
  { service: 'booking', verb: 'GET', path: '/api/v1/bookings/{bookingId}', java: 'BookingsController.getBooking', call: (a) => a.booking.getBooking(x) },
  { service: 'booking', verb: 'POST', path: '/api/v1/bookings/{bookingId}/cancel', java: 'BookingsController.cancelBooking', call: (a) => a.booking.cancelBooking(x) },
  { service: 'booking', verb: 'POST', path: '/api/v1/bookings/{bookingId}/accept-proposal', java: 'BookingsController.acceptProposal', call: (a) => a.booking.acceptProposal(x) },
  { service: 'booking', verb: 'GET', path: '/api/v1/bookings/{bookingId}/calendar.ics', java: 'BookingsController.getCalendarEvent', call: (a) => a.booking.getCalendarEvent(x) },
  { service: 'booking', verb: 'GET', path: '/api/v1/seller/bookings', java: 'SellerBookingsController.listBookings', call: (a) => a.booking.listSellerBookings() },
  { service: 'booking', verb: 'POST', path: '/api/v1/seller/bookings/{bookingId}/accept', java: 'SellerBookingsController.accept', call: (a) => a.booking.accept(x) },
  { service: 'booking', verb: 'POST', path: '/api/v1/seller/bookings/{bookingId}/decline', java: 'SellerBookingsController.decline', call: (a) => a.booking.decline(x) },
  { service: 'booking', verb: 'POST', path: '/api/v1/seller/bookings/{bookingId}/propose-time', java: 'SellerBookingsController.proposeTime', call: (a) => a.booking.proposeTime(x, x) },
  { service: 'booking', verb: 'POST', path: '/api/v1/seller/bookings/{bookingId}/complete', java: 'SellerBookingsController.complete', call: (a) => a.booking.complete(x) },

  // shipping-service
  { service: 'shipping', verb: 'GET', path: '/api/v1/shipping/methods', java: 'ShippingController.listShippingMethods', call: (a) => a.shipping.listShippingMethods([x]) },
  { service: 'shipping', verb: 'GET', path: '/api/v1/shipping/pickup-points', java: 'ShippingController.listPickupPoints', call: (a) => a.shipping.listPickupPoints({ city: x }) },
  { service: 'shipping', verb: 'POST', path: '/api/v1/shipping/shipments', java: 'ShippingController.createShipment', call: (a) => a.shipping.createShipment(x, x) },
  { service: 'shipping', verb: 'GET', path: '/api/v1/shipping/shipments/{shipmentId}/label', java: 'ShippingController.getLabel', call: (a) => a.shipping.getLabel(x) },
  { service: 'shipping', verb: 'GET', path: '/api/v1/shipping/shipments/{shipmentId}/tracking', java: 'ShippingController.getTracking', call: (a) => a.shipping.getTracking(x) },

  // notification-service
  { service: 'notification', verb: 'POST', path: '/api/v1/notifications/devices', java: 'NotificationsController.registerDevice', call: (a) => a.notification.registerDevice(x) },
  { service: 'notification', verb: 'DELETE', path: '/api/v1/notifications/devices/{deviceId}', java: 'NotificationsController.unregisterDevice', call: (a) => a.notification.unregisterDevice(x) },
  { service: 'notification', verb: 'GET', path: '/api/v1/notifications', java: 'NotificationsController.listNotifications', call: (a) => a.notification.listNotifications() },
  { service: 'notification', verb: 'POST', path: '/api/v1/notifications/{notificationId}/read', java: 'NotificationsController.markAsRead', call: (a) => a.notification.markAsRead(x) },
  { service: 'notification', verb: 'POST', path: '/api/v1/notifications/read-all', java: 'NotificationsController.markAllAsRead', call: (a) => a.notification.markAllAsRead() },
  { service: 'notification', verb: 'GET', path: '/api/v1/notifications/settings', java: 'NotificationsController.getSettings', call: (a) => a.notification.getSettings() },
  { service: 'notification', verb: 'PUT', path: '/api/v1/notifications/settings', java: 'NotificationsController.setSettings', call: (a) => a.notification.setSettings({ push: true, email: true, categories: { messages: true, orders: true, bookings: true, followed: true } }) },

  // analytics-service
  { service: 'analytics', verb: 'POST', path: '/api/v1/analytics/events', java: 'AnalyticsController.recordEvents', call: (a) => a.analytics.recordEvents([]) },
  { service: 'analytics', verb: 'GET', path: '/api/v1/seller/analytics/overview', java: 'SellerAnalyticsController.getOverview', call: (a) => a.analytics.getOverview('30d') },
  { service: 'analytics', verb: 'GET', path: '/api/v1/seller/analytics/timeseries', java: 'SellerAnalyticsController.getTimeseries', call: (a) => a.analytics.getTimeseries('views', '30d') },
  { service: 'analytics', verb: 'GET', path: '/api/v1/seller/analytics/top-offers', java: 'SellerAnalyticsController.getTopOffers', call: (a) => a.analytics.getTopOffers('30d') },
  { service: 'analytics', verb: 'GET', path: '/api/v1/seller/analytics/offers/{offerId}', java: 'SellerAnalyticsController.getOfferStats', call: (a) => a.analytics.getOfferStats(x) },
];
