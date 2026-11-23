import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient, enc, query } from './api-base';
import type {
  Address, AddressInput, AuthSession, AuthTokens, CursorPage, Id, LoginRequest, OfferCard, Preferences, RegisterRequest,
  Role, UpdateMeRequest, User,
} from './models';

/** identity-service (:8081) — konta, logowanie, role, profil. */
@Injectable({ providedIn: 'root' })
export class IdentityApi extends ApiClient {
  register(body: RegisterRequest): Observable<AuthTokens> {
    return this.http.post<AuthTokens>(this.url('/auth/register'), body);
  }

  login(body: LoginRequest): Observable<AuthTokens> {
    return this.http.post<AuthTokens>(this.url('/auth/login'), body);
  }

  loginWithGoogle(idToken: string): Observable<AuthTokens> {
    return this.http.post<AuthTokens>(this.url('/auth/oauth/google'), { idToken });
  }

  refreshToken(refreshToken: string): Observable<AuthTokens> {
    return this.http.post<AuthTokens>(this.url('/auth/refresh'), { refreshToken });
  }

  listSessions(): Observable<AuthSession[]> {
    return this.http.get<AuthSession[]>(this.url('/users/me/sessions'));
  }

  /** Wylogowanie ze wszystkich urządzeń poza bieżącym. */
  logoutOtherSessions(): Observable<void> {
    return this.http.post<void>(this.url('/users/me/sessions/logout-others'), null);
  }

  logout(): Observable<void> {
    return this.http.post<void>(this.url('/auth/logout'), null);
  }

  requestPasswordReset(email: string): Observable<void> {
    return this.http.post<void>(this.url('/auth/password/forgot'), { email });
  }

  resetPassword(token: string, password: string): Observable<void> {
    return this.http.post<void>(this.url('/auth/password/reset'), { token, password });
  }

  requestPhoneVerification(phone: string): Observable<void> {
    return this.http.post<void>(this.url('/auth/phone/verify/request'), { phone });
  }

  confirmPhoneVerification(code: string): Observable<void> {
    return this.http.post<void>(this.url('/auth/phone/verify/confirm'), { code });
  }

  getMe(): Observable<User> {
    return this.http.get<User>(this.url('/users/me'));
  }

  updateMe(body: UpdateMeRequest): Observable<User> {
    return this.http.patch<User>(this.url('/users/me'), body);
  }

  deleteMe(): Observable<void> {
    return this.http.delete<void>(this.url('/users/me'));
  }

  setRoles(roles: Role[]): Observable<User> {
    return this.http.put<User>(this.url('/users/me/roles'), { roles });
  }

  getPreferences(): Observable<Preferences> {
    return this.http.get<Preferences>(this.url('/users/me/preferences'));
  }

  setPreferences(body: Preferences): Observable<Preferences> {
    return this.http.put<Preferences>(this.url('/users/me/preferences'), body);
  }

  listAddresses(): Observable<Address[]> {
    return this.http.get<Address[]>(this.url('/users/me/addresses'));
  }

  createAddress(body: AddressInput): Observable<Address> {
    return this.http.post<Address>(this.url('/users/me/addresses'), body);
  }

  updateAddress(addressId: Id, body: Partial<AddressInput>): Observable<Address> {
    return this.http.patch<Address>(this.url(`/users/me/addresses/${enc(addressId)}`), body);
  }

  deleteAddress(addressId: Id): Observable<void> {
    return this.http.delete<void>(this.url(`/users/me/addresses/${enc(addressId)}`));
  }

  listSavedOffers(cursor?: string | null): Observable<CursorPage<OfferCard>> {
    return this.http.get<CursorPage<OfferCard>>(this.url('/users/me/saved'), { params: query({ cursor }) });
  }

  /** 204, gdy oferta jest zapisana, 404, gdy nie (ikona zakładki na karcie oferty). */
  isOfferSaved(offerId: Id): Observable<void> {
    return this.http.get<void>(this.url(`/users/me/saved/${enc(offerId)}`));
  }

  saveOffer(offerId: Id): Observable<void> {
    return this.http.put<void>(this.url(`/users/me/saved/${enc(offerId)}`), null);
  }

  unsaveOffer(offerId: Id): Observable<void> {
    return this.http.delete<void>(this.url(`/users/me/saved/${enc(offerId)}`));
  }
}
