import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthStore } from '../../../core/stores/auth.store';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <aside class="sticky top-16 hidden h-[calc(100vh-4rem)] w-56 shrink-0 border-r border-gray-200 bg-surface/95 backdrop-blur-sm px-4 py-6 lg:block">
      <nav class="space-y-6" aria-label="Navegación lateral">
        <div>
          <p class="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">Principal</p>
          <ul class="space-y-1">
            <li>
              <a
                routerLink="/events"
                routerLinkActive="bg-brand/10 text-brand"
                class="block rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100"
              >
                Eventos
              </a>
            </li>
            <li>
              <a
                routerLink="/shop/experiences"
                routerLinkActive="bg-brand/10 text-brand"
                class="block rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100"
              >
                Shop
              </a>
            </li>
            <li>
              <a
                routerLink="/profile"
                routerLinkActive="bg-brand/10 text-brand"
                class="block rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100"
              >
                Mi perfil
              </a>
            </li>
            @if (!isAdmin()) {
              <li>
                <a
                  routerLink="/bookings"
                  routerLinkActive="bg-brand/10 text-brand"
                  class="block rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100"
                >
                  Mis reservas
                </a>
              </li>
            }
          </ul>
        </div>

        @if (isAdmin()) {
          <div>
            <p class="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">Administración</p>
            <ul class="space-y-1">
              <li>
                <a
                  routerLink="/departures"
                  routerLinkActive="bg-brand/10 text-brand ring-1 ring-brand/20"
                  class="block rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100"
                >
                  Salidas
                </a>
              </li>
              <li>
                <a
                  routerLink="/admin/profiles"
                  routerLinkActive="bg-brand/10 text-brand ring-1 ring-brand/20"
                  class="block rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100"
                >
                  Usuarios y perfiles
                </a>
              </li>
              <li>
                <a
                  routerLink="/admin/comments"
                  routerLinkActive="bg-brand/10 text-brand ring-1 ring-brand/20"
                  class="block rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100"
                >
                  Comentarios
                </a>
              </li>
              <li>
                <a
                  routerLink="/admin/analytics"
                  routerLinkActive="bg-brand/10 text-brand ring-1 ring-brand/20"
                  class="block rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100"
                >
                  Análisis IA
                </a>
              </li>
              <li>
                <a
                  routerLink="/admin/orders"
                  routerLinkActive="bg-brand/10 text-brand ring-1 ring-brand/20"
                  class="block rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100"
                >
                  Pedidos y reservas
                </a>
              </li>
              <li>
                <a
                  routerLink="/events/trash"
                  routerLinkActive="bg-brand/10 text-brand ring-1 ring-brand/20"
                  class="block rounded-lg px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100"
                >
                  Papelera de eventos
                </a>
              </li>
            </ul>
          </div>
        }
      </nav>

      <svg
        class="pointer-events-none absolute bottom-0 left-0 z-0 w-full"
        style="height: 9rem;"
        viewBox="0 0 224 144"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="182" cy="34" r="12" fill="#ece8dc" opacity="0.2" />

        <path
          d="M0 96 C 30 82 52 90 78 78 C 104 66 128 84 156 74 C 182 65 204 80 224 70 L 224 144 L 0 144 Z"
          style="fill: rgb(var(--brand-accent) / 0.16)"
        />
        <path
          d="M0 116 C 28 106 50 114 76 102 C 102 90 128 110 154 100 C 178 90 204 106 224 96 L 224 144 L 0 144 Z"
          style="fill: rgb(var(--brand) / 0.24)"
        />
        <path
          d="M0 132 C 34 122 64 131 96 122 C 128 113 158 128 190 120 C 206 116 216 124 224 120 L 224 144 L 0 144 Z"
          style="fill: rgb(var(--brand-dark) / 0.36)"
        />

        <g style="fill: rgb(var(--brand-dark) / 0.5)">
          <path d="M24 122 l -5 11 h 10 Z" />
          <path d="M24 117 l -4 9 h 8 Z" />
          <path d="M38 125 l -4 9 h 8 Z" />
          <path d="M38 121 l -3 7 h 6 Z" />
          <path d="M196 120 l -4 9 h 8 Z" />
          <path d="M210 124 l -5 11 h 10 Z" />
          <path d="M210 119 l -4 9 h 8 Z" />
        </g>
      </svg>
    </aside>
  `
})
export class Sidebar {
  protected readonly isAdmin = inject(AuthStore).isAdmin;
}
