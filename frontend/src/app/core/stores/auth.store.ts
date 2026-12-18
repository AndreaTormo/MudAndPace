import { Injectable, computed, inject, signal } from '@angular/core';
import {
  Observable,
  catchError,
  finalize,
  firstValueFrom,
  map,
  of,
  shareReplay,
  switchMap,
  tap
} from 'rxjs';
import {
  AuthSession,
  AuthUser,
  LoginPayload,
  RegisterPayload
} from '../models/auth.model';
import { AuthService } from '../services/auth.service';

const MAX_TIMEOUT = 2_147_483_647;

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly authService = inject(AuthService);
  private expiryTimer: ReturnType<typeof setTimeout> | null = null;
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;
  private terminating = false;

  private readonly _user = signal<AuthUser | null>(null);
  private readonly _username = signal<string | null>(null);
  private readonly _expiresAt = signal<number | null>(null);
  private readonly _refreshExpiresAt = signal<number | null>(null);
  private readonly _canManage = signal<boolean | null>(null);
  private readonly _sessionExpired = signal(false);
  private readonly _ready = signal(false);
  private userRevision = 0;
  private refreshInFlight: Observable<AuthSession> | null = null;
  private bootstrapInFlight: Observable<void> | null = null;

  readonly user = this._user.asReadonly();
  readonly username = this._username.asReadonly();
  readonly expiresAt = this._expiresAt.asReadonly();
  readonly refreshExpiresAt = this._refreshExpiresAt.asReadonly();
  readonly canManage = this._canManage.asReadonly();
  readonly sessionExpired = this._sessionExpired.asReadonly();
  readonly ready = this._ready.asReadonly();

  readonly isAdmin = computed(() => this._canManage() === true);

  isAuthenticated(): boolean {
    const expiresAt = this._expiresAt();
    const refreshExpiresAt = this._refreshExpiresAt();
    return (
      this._ready() &&
      Boolean(
        this._user() &&
          expiresAt &&
          refreshExpiresAt &&
          expiresAt > Date.now() &&
          refreshExpiresAt > Date.now()
      )
    );
  }

  bootstrap(): Observable<void> {
    if (this._ready()) return of(undefined);

    if (!this.bootstrapInFlight) {
      this.bootstrapInFlight = this.refreshSession().pipe(
        catchError(() => {
          this.clear();
          return of(null);
        }),
        tap(() => this._ready.set(true)),
        map(() => undefined),
        finalize(() => {
          this.bootstrapInFlight = null;
        }),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    }

    return this.bootstrapInFlight;
  }

  register(payload: RegisterPayload): Observable<AuthUser> {
    return this.authService.register(payload);
  }

  login(payload: LoginPayload): Observable<AuthUser> {
    return this.authService.login(payload).pipe(
      switchMap(() => this.refreshSession()),
      map((session) => session.user)
    );
  }

  loginUser(payload: LoginPayload): Observable<AuthUser> {
    return this.authService.userLogin(payload).pipe(
      switchMap(() => this.refreshSession()),
      map((session) => session.user)
    );
  }

  refreshMe(): Observable<AuthUser> {
    const revision = this.userRevision;

    return this.authService.me().pipe(
      map((user) => {
        if (revision === this.userRevision) {
          this.updateUser(user);
        }
        return user;
      })
    );
  }

  refreshSession(): Observable<AuthSession> {
    if (!this.refreshInFlight) {
      const revision = this.userRevision;

      this.refreshInFlight = this.authService.refresh().pipe(
        tap((session) => {
          if (revision === this.userRevision) {
            this.setSession(session);
          }
        }),
        finalize(() => {
          this.refreshInFlight = null;
        }),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    }

    return this.refreshInFlight;
  }

  logout(): Observable<void> {
    return this.authService.logout().pipe(finalize(() => this.clear()));
  }

  terminateSession(): void {
    if (this.terminating) return;

    this.terminating = true;
    this.clear();
    this.terminating = true;
    this._sessionExpired.set(true);

    void firstValueFrom(this.authService.logout())
      .catch((error) => {
        console.warn('No se pudo cerrar la sesión en el servidor:', error);
      })
      .finally(() => {
        this.terminating = false;
        this._sessionExpired.set(true);
      });
  }

  setSession(session: AuthSession): void {
    const expiresAt = new Date(session.expiresAt).getTime();
    const refreshExpiresAt = new Date(session.refreshExpiresAt).getTime();

    if (
      !session.user ||
      !Number.isFinite(expiresAt) ||
      !Number.isFinite(refreshExpiresAt) ||
      expiresAt <= Date.now() ||
      refreshExpiresAt <= Date.now()
    ) {
      this.clear();
      return;
    }

    this.userRevision += 1;
    this._sessionExpired.set(false);
    this._ready.set(true);
    this._user.set(session.user);
    this._username.set(session.user.name);
    this._expiresAt.set(expiresAt);
    this._refreshExpiresAt.set(refreshExpiresAt);
    this._canManage.set(session.user.canManage ?? false);
    this.scheduleExpiry();
    this.scheduleRefreshExpiry();
  }

  updateUser(user: AuthUser): void {
    this.userRevision += 1;
    this._user.set(user);
    this._username.set(user.name);
    this._canManage.set(user.canManage ?? false);
  }

  clear(): void {
    this.userRevision += 1;
    this.refreshInFlight = null;
    this.bootstrapInFlight = null;
    this.terminating = false;
    this.cancelExpiry();
    this.cancelRefreshExpiry();
    this._user.set(null);
    this._username.set(null);
    this._expiresAt.set(null);
    this._refreshExpiresAt.set(null);
    this._canManage.set(null);
    this._sessionExpired.set(false);
    this._ready.set(false);
  }

  private scheduleExpiry(): void {
    this.cancelExpiry();
    const expiresAt = this._expiresAt();
    if (!expiresAt) return;

    const delay = expiresAt - Date.now();
    if (delay <= 0) {
      this.expire();
      return;
    }

    this.expiryTimer = setTimeout(() => {
      if (Date.now() >= expiresAt) {
        this.expire();
        return;
      }
      this.scheduleExpiry();
    }, Math.min(delay, MAX_TIMEOUT));
  }

  private scheduleRefreshExpiry(): void {
    this.cancelRefreshExpiry();
    const refreshExpiresAt = this._refreshExpiresAt();
    if (!refreshExpiresAt) return;

    const delay = refreshExpiresAt - Date.now();
    if (delay <= 0) {
      this.terminateSession();
      return;
    }

    this.refreshTimer = setTimeout(() => {
      if (Date.now() >= refreshExpiresAt) {
        this.terminateSession();
        return;
      }
      this.scheduleRefreshExpiry();
    }, Math.min(delay, MAX_TIMEOUT));
  }

  private cancelExpiry(): void {
    if (this.expiryTimer !== null) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
  }

  private cancelRefreshExpiry(): void {
    if (this.refreshTimer !== null) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  private expire(): void {
    void firstValueFrom(this.refreshSession()).catch(() => {
      this.terminateSession();
    });
  }
}
