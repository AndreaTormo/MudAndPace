import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs/operators';
import { AuthStore } from '../../core/stores/auth.store';
import { Navbar } from '../../shared/components/navbar/navbar';
import { Sidebar } from '../../shared/components/sidebar/sidebar';
import { Loader } from '../../shared/components/loader/loader';
import { CartPanel } from '../../shared/components/cart-panel/cart-panel';
import { ChatWidget } from '../../shared/components/chat-widget/chat-widget';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, Navbar, Sidebar, Loader, CartPanel, ChatWidget],
  template: `
    <div class="min-h-screen bg-gray-50" [class.admin-shell]="isAdminShell()">
      <div class="mountain-backdrop" aria-hidden="true"></div>
      <div class="mountain-fade" aria-hidden="true"></div>
      <div class="relative z-10">
        <app-navbar [overlay]="isShopHome()" [compact]="isShopRoute()" />
        <app-loader />
        <div class="flex">
          @if (isAdminShell()) {
            <app-sidebar />
          }
          <main class="min-w-0 flex-1">
            <router-outlet />
          </main>
        </div>
        @if (isAuthenticated()) {
          <app-cart-panel />
          @defer (on idle) {
            <app-chat-widget />
          }
        }
      </div>
    </div>
  `
})
export class MainLayout {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);

  protected readonly isShopHome = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects.split('?')[0] === '/shop')
    ),
    {
      initialValue: ['/', '/shop'].includes(this.router.url.split('?')[0])
    }
  );

  protected readonly isShopRoute = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects.split('?')[0].startsWith('/shop'))
    ),
    {
      initialValue: this.router.url.split('?')[0].startsWith('/shop')
    }
  );

  private readonly isAdmin = this.auth.isAdmin;
  protected readonly isAuthenticated = () => this.auth.isAuthenticated();
  protected readonly isAdminShell = computed(() => this.isAdmin() && !this.isShopHome());

  private readonly redirectOnExpiry = effect(() => {
    if (this.auth.sessionExpired() && !this.router.url.startsWith('/auth')) {
      void this.router.navigate(['/auth/login'], {
        queryParams: { returnUrl: this.router.url }
      });
    }
  });
}
