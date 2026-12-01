import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiErrorBody } from '../models/api.model';
import { AuthStore } from '../stores/auth.store';
import { Cart, EMPTY_CART } from '../models/cart.model';
import { CartService } from '../services/cart.service';

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly cartService = inject(CartService);
  private readonly auth = inject(AuthStore);

  private readonly _cart = signal<Cart>(EMPTY_CART);
  private readonly _loading = signal(false);
  private readonly _mutating = signal(false);
  private readonly _open = signal(false);
  private loadedUserId: string | null = null;
  private failedUserId: string | null = null;
  private pendingKey: string | null = null;
  private pendingSignature: string | null = null;

  readonly items = computed(() => this._cart().items);
  readonly count = computed(() => this._cart().total_items);
  readonly total = computed(() => this._cart().total);
  readonly isEmpty = computed(() => this._cart().items.length === 0);
  readonly loading = this._loading.asReadonly();
  readonly mutating = this._mutating.asReadonly();
  readonly isOpen = this._open.asReadonly();

  constructor() {
    effect(() => {
      const user = this.auth.user();
      if (!this.auth.ready() || !user) {
        this.reset();
        return;
      }
      if (this.loadedUserId !== user._id && this.failedUserId !== user._id) {
        untracked(() => {
          void this.load();
        });
      }
    }, { allowSignalWrites: true });
  }

  async load(force = false): Promise<void> {
    const user = this.auth.user();
    if (!user || this._loading()) return;
    if (!force && (this.loadedUserId === user._id || this.failedUserId === user._id)) return;

    this._loading.set(true);
    try {
      const cart = await firstValueFrom(this.cartService.get());
      if (this.auth.user()?._id === user._id) {
        this.apply(cart);
      }
    } catch {
      if (this.auth.user()?._id === user._id) {
        this.failedUserId = user._id;
      }
    } finally {
      this._loading.set(false);
    }
  }

  async add(departureId: string): Promise<boolean> {
    return this.mutate(
      (version, key) => this.cartService.addItem(departureId, version, key),
      true,
      `add:${departureId}`
    );
  }

  async setQuantity(itemId: string, quantity: number): Promise<void> {
    await this.mutate(
      (version, key) => this.cartService.setQuantity(itemId, quantity, version, key),
      false,
      `quantity:${itemId}:${quantity}`
    );
  }

  async remove(itemId: string): Promise<void> {
    await this.mutate(
      (version, key) => this.cartService.removeItem(itemId, version, key),
      false,
      `remove:${itemId}`
    );
  }

  async clear(): Promise<void> {
    await this.mutate((version, key) => this.cartService.clear(version, key), false, 'clear');
  }

  toggle(): void {
    this._open.update((open) => !open);
  }

  close(): void {
    this._open.set(false);
  }

  reset(): void {
    this._cart.set(EMPTY_CART);
    this.loadedUserId = null;
    this.failedUserId = null;
    this.pendingKey = null;
    this.pendingSignature = null;
    this._loading.set(false);
    this._mutating.set(false);
    this._open.set(false);
  }

  private apply(cart: Cart): void {
    this._cart.set(cart);
    this.loadedUserId = this.auth.user()?._id ?? null;
    this.failedUserId = null;
  }

  private newIdempotencyKey(): string {
    const cryptoApi = globalThis.crypto as Crypto | undefined;
    if (cryptoApi?.randomUUID) {
      return cryptoApi.randomUUID();
    }
    return `cart-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  private hasErrorCode(error: unknown, code: string): boolean {
    const body = (error as HttpErrorResponse | null | undefined)?.error as
      | ApiErrorBody
      | null
      | undefined;
    return body?.error?.code === code;
  }

  private async mutate(
    request: (version: number, idempotencyKey: string) => ReturnType<CartService['get']>,
    openOnSuccess = false,
    signature = ''
  ): Promise<boolean> {
    if (this._mutating()) return false;

    const version = this._cart().version;
    const canReuseKey = this.pendingKey !== null && this.pendingSignature === signature;
    const key = canReuseKey ? this.pendingKey! : this.newIdempotencyKey();
    this.pendingKey = key;
    this.pendingSignature = signature;
    this._mutating.set(true);

    try {
      const cart = await firstValueFrom(request(version, key));
      this.apply(cart);
      this.pendingKey = null;
      this.pendingSignature = null;
      if (openOnSuccess) this._open.set(true);
      return true;
    } catch (error) {
      const versionConflict = this.hasErrorCode(error, 'CART_VERSION_CONFLICT');
      const inProgress = this.hasErrorCode(error, 'IDEMPOTENCY_IN_PROGRESS');

      if (versionConflict) {
        await this.load(true);
      }
      if (!versionConflict && !inProgress) {
        this.pendingKey = null;
        this.pendingSignature = null;
      }
      return false;
    } finally {
      this._mutating.set(false);
    }
  }
}
