import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, firstValueFrom, map, Observable, of, switchMap, tap } from 'rxjs';
import { IdentityApi } from '../api/identity.api';
import type { AuthTokens, RegisterRequest, Role, User } from '../api/models';

const STORAGE_KEY = 'rynek.auth';

function readTokens(): AuthTokens | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthTokens) : null;
  } catch {
    return null;
  }
}

function writeTokens(tokens: AuthTokens | null): void {
  try {
    if (tokens) localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* sesja tylko w pamięci */
  }
}

/** Sesja użytkownika (identity-service): tokeny JWT, profil i role. */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly identity = inject(IdentityApi);

  private readonly _tokens = signal<AuthTokens | null>(readTokens());
  private readonly _user = signal<User | null>(null);

  readonly user = this._user.asReadonly();
  readonly accessToken = computed(() => this._tokens()?.accessToken ?? null);
  readonly refreshTokenValue = computed(() => this._tokens()?.refreshToken ?? null);
  readonly isLoggedIn = computed(() => this._tokens() !== null);
  readonly roles = computed<Role[]>(() => this._user()?.roles ?? []);
  readonly isAdmin = computed(() => this.roles().includes('ADMIN'));
  readonly isSeller = computed(() => this.roles().some((r) => r === 'MERCHANT' || r === 'SERVICE_PROVIDER'));

  /** Wołane przy starcie aplikacji: dociąga profil, jeśli są zapisane tokeny. */
  restore(): Promise<void> {
    if (!this._tokens()) return Promise.resolve();
    return firstValueFrom(this.loadMe().pipe(map(() => undefined), catchError(() => of(undefined))));
  }

  login(login: string, password: string): Observable<User> {
    return this.identity.login({ login, password }).pipe(
      tap((tokens) => this.setTokens(tokens)),
      switchMap(() => this.loadMe()),
    );
  }

  loginWithGoogle(idToken: string): Observable<User> {
    return this.identity.loginWithGoogle(idToken).pipe(
      tap((tokens) => this.setTokens(tokens)),
      switchMap(() => this.loadMe()),
    );
  }

  register(body: RegisterRequest): Observable<User> {
    return this.identity.register(body).pipe(
      tap((tokens) => this.setTokens(tokens)),
      switchMap(() => this.loadMe()),
    );
  }

  loadMe(): Observable<User> {
    return this.identity.getMe().pipe(tap((user) => this._user.set(user)));
  }

  setUser(user: User): void {
    this._user.set(user);
  }

  setTokens(tokens: AuthTokens): void {
    this._tokens.set(tokens);
    writeTokens(tokens);
  }

  /**
   * Tokeny, które inna karta zapisała w localStorage (np. odświeżyła sesję chwilę wcześniej), jeśli różnią się
   * od tych w pamięci tej karty. Przejęte zastępują tokeny w pamięci.
   */
  adoptTokensFromOtherTab(): AuthTokens | null {
    const stored = readTokens();
    if (!stored || stored.refreshToken === this.refreshTokenValue()) return null;
    this._tokens.set(stored);
    return stored;
  }

  /** Czyści sesję lokalnie (np. po nieudanym odświeżeniu tokenu). */
  clear(): void {
    this._tokens.set(null);
    this._user.set(null);
    writeTokens(null);
  }

  logout(): Observable<void> {
    return this.identity.logout().pipe(
      catchError(() => of(undefined)),
      tap(() => this.clear()),
      map(() => undefined),
    );
  }
}
