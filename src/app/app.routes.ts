import { Routes } from '@angular/router';
import { adminGuard, authGuard, channelGuard, guestGuard, sellerGuard } from './core/auth/guards';
import { unsavedChangesGuard } from './core/unsaved-changes.guard';
import { FocusLayout } from './layout/focus-layout';
import { Shell } from './layout/shell';

/**
 * Mapa serwisu z 02-architektura-informacji.md. Ekrany ładowane leniwie.
 * Shell: nawigacja główna; FocusLayout: checkout/rezerwacja/logowanie bez nawigacji; SellerLayout: menu panelu.
 * Kolejność ma znaczenie: Shell (ze stroną Start pod '') musi być przed FocusLayout, a '**' na samym końcu.
 */
export const routes: Routes = [
  {
    path: '',
    component: Shell,
    children: [
      { path: '', pathMatch: 'full', title: 'Rynek — Zobacz, zanim kupisz', loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage) },
      { path: 'shorts', title: 'Shorts — Rynek', loadComponent: () => import('./features/shorts/shorts.page').then((m) => m.ShortsPage) },
      { path: 'obserwowane', title: 'Obserwowane — Rynek', canActivate: [authGuard], loadComponent: () => import('./features/following/following.page').then((m) => m.FollowingPage) },
      { path: 'szukaj', title: 'Szukaj — Rynek', loadComponent: () => import('./features/search/search.page').then((m) => m.SearchPage) },
      { path: 'oferta/:id', title: 'Oferta — Rynek', loadComponent: () => import('./features/offer/offer.page').then((m) => m.OfferPage) },
      { path: 'kanal/:handle', title: 'Kanał — Rynek', loadComponent: () => import('./features/channel/channel.page').then((m) => m.ChannelPage) },
      { path: 'wiadomosci', title: 'Wiadomości — Rynek', canActivate: [authGuard], loadComponent: () => import('./features/messages/messages.page').then((m) => m.MessagesPage) },
      { path: 'wiadomosci/:id', title: 'Wiadomości — Rynek', canActivate: [authGuard], loadComponent: () => import('./features/messages/messages.page').then((m) => m.MessagesPage) },
      { path: 'admin/zgloszenia', title: 'Zgłoszenia — Moderacja — Rynek', canActivate: [adminGuard], loadComponent: () => import('./features/admin/admin-reports.page').then((m) => m.AdminReportsPage) },
      { path: 'admin/weryfikacje', title: 'Weryfikacja kanałów — Moderacja — Rynek', canActivate: [adminGuard], loadComponent: () => import('./features/admin/admin-verifications.page').then((m) => m.AdminVerificationsPage) },
      { path: 'powiadomienia', title: 'Powiadomienia — Rynek', canActivate: [authGuard], loadComponent: () => import('./features/notifications/notifications.page').then((m) => m.NotificationsPage) },
      {
        path: 'profil',
        canActivate: [authGuard],
        children: [
          { path: '', title: 'Profil — Rynek', loadComponent: () => import('./features/profile/profile.page').then((m) => m.ProfilePage) },
          { path: 'zamowienia', title: 'Moje zamówienia — Rynek', loadComponent: () => import('./features/profile/orders.page').then((m) => m.OrdersPage) },
          { path: 'rezerwacje', title: 'Moje rezerwacje — Rynek', loadComponent: () => import('./features/profile/bookings.page').then((m) => m.BookingsPage) },
          { path: 'zapisane', title: 'Zapisane — Rynek', loadComponent: () => import('./features/profile/saved.page').then((m) => m.SavedPage) },
          { path: 'adresy', title: 'Adresy — Rynek', loadComponent: () => import('./features/profile/addresses.page').then((m) => m.AddressesPage) },
          { path: 'ustawienia', title: 'Ustawienia — Rynek', loadComponent: () => import('./features/profile/settings.page').then((m) => m.SettingsPage) },
        ],
      },
    ],
  },
  {
    path: '',
    component: FocusLayout,
    children: [
      { path: 'logowanie', title: 'Zaloguj się — Rynek', canActivate: [guestGuard], loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage) },
      { path: 'rejestracja', title: 'Załóż konto — Rynek', canActivate: [guestGuard], loadComponent: () => import('./features/auth/register.page').then((m) => m.RegisterPage) },
      { path: 'haslo', title: 'Reset hasła — Rynek', loadComponent: () => import('./features/auth/password.page').then((m) => m.PasswordPage) },
      { path: 'regulamin', title: 'Regulamin — Rynek', loadComponent: () => import('./features/legal/terms.page').then((m) => m.TermsPage) },
      { path: 'polityka-prywatnosci', title: 'Polityka prywatności — Rynek', loadComponent: () => import('./features/legal/privacy.page').then((m) => m.PrivacyPage) },
      { path: 'witaj', title: 'Witaj na Rynku', canActivate: [authGuard], loadComponent: () => import('./features/onboarding/onboarding.page').then((m) => m.OnboardingPage) },
      { path: 'koszyk', title: 'Koszyk — Rynek', canActivate: [authGuard], loadComponent: () => import('./features/checkout/cart.page').then((m) => m.CartPage) },
      { path: 'zamowienie', title: 'Dostawa i płatność — Rynek', canActivate: [authGuard], loadComponent: () => import('./features/checkout/checkout.page').then((m) => m.CheckoutPage) },
      { path: 'zamowienie/potwierdzenie', title: 'Potwierdzenie — Rynek', canActivate: [authGuard], loadComponent: () => import('./features/checkout/confirmation.page').then((m) => m.ConfirmationPage) },
      { path: 'rezerwacja/:offerId', title: 'Rezerwacja — Rynek', canActivate: [authGuard], loadComponent: () => import('./features/checkout/booking-checkout.page').then((m) => m.BookingCheckoutPage) },
    ],
  },
  {
    path: 'sprzedawca',
    canActivate: [sellerGuard],
    canActivateChild: [channelGuard],
    loadComponent: () => import('./features/seller/seller-layout').then((m) => m.SellerLayout),
    children: [
      { path: '', title: 'Panel sprzedawcy — Rynek', loadComponent: () => import('./features/seller/overview.page').then((m) => m.SellerOverviewPage) },
      { path: 'oferty', title: 'Moje oferty — Rynek', loadComponent: () => import('./features/seller/offers.page').then((m) => m.SellerOffersPage) },
      { path: 'oferta/nowa', title: 'Nowa oferta — Rynek', canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/seller/offer-wizard.page').then((m) => m.OfferWizardPage) },
      { path: 'oferta/:id/edycja', title: 'Edycja oferty — Rynek', canDeactivate: [unsavedChangesGuard], loadComponent: () => import('./features/seller/offer-wizard.page').then((m) => m.OfferWizardPage) },
      { path: 'zamowienia', title: 'Zamówienia — Rynek', loadComponent: () => import('./features/seller/seller-orders.page').then((m) => m.SellerOrdersPage) },
      { path: 'rezerwacje', title: 'Rezerwacje — Rynek', loadComponent: () => import('./features/seller/seller-bookings.page').then((m) => m.SellerBookingsPage) },
      { path: 'filmy', title: 'Filmy — Rynek', loadComponent: () => import('./features/seller/videos.page').then((m) => m.SellerVideosPage) },
      { path: 'statystyki', title: 'Statystyki — Rynek', loadComponent: () => import('./features/seller/stats.page').then((m) => m.SellerStatsPage) },
      { path: 'opinie', title: 'Opinie — Rynek', loadComponent: () => import('./features/seller/seller-reviews.page').then((m) => m.SellerReviewsPage) },
      { path: 'wyplaty', title: 'Wypłaty — Rynek', loadComponent: () => import('./features/seller/payouts.page').then((m) => m.SellerPayoutsPage) },
      { path: 'kanal', title: 'Kanał — Rynek', loadComponent: () => import('./features/seller/channel-settings.page').then((m) => m.ChannelSettingsPage) },
    ],
  },
  {
    path: '',
    component: Shell,
    children: [{ path: '**', title: 'Nie znaleziono — Rynek', loadComponent: () => import('./features/not-found.page').then((m) => m.NotFoundPage) }],
  },
];
