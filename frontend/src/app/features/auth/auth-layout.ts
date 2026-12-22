import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ThemeToggle } from '../../shared/components/theme-toggle/theme-toggle';

@Component({
  selector: 'app-auth-layout',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, ThemeToggle],
  template: `
    <div class="mp-auth" [class.mp-auth--register]="isRegister()">
      <div class="mp-auth-theme-toggle">
        <app-theme-toggle />
      </div>

      <main class="mp-auth-stage">
        <section
          class="mp-auth-frame"
          [attr.aria-label]="isRegister() ? 'Registro en Mud and Pace' : 'Acceso a Mud and Pace'"
        >
          <div class="mp-auth-form-panel">
            <header class="mp-auth-form-head">
              <div class="mp-auth-brand-row">
                <a routerLink="/auth/login" class="mp-auth-brand" aria-label="Mud and Pace">
                  <img class="mp-auth-logo mp-auth-logo--dark" src="/logo-dark.svg" alt="" aria-hidden="true" />
                  <img class="mp-auth-logo mp-auth-logo--light" src="/logo-light.svg" alt="" aria-hidden="true" />
                  <strong>MUD AND PACE</strong>
                </a>
                <span class="mp-auth-community">Trail Running Community</span>
              </div>

              <h1 class="mp-auth-title">{{ copy().formTitle }}</h1>
              <p class="mp-auth-subtitle">{{ copy().formSubtitle }}</p>
            </header>

            <nav class="mp-auth-tabs" aria-label="Tipo de acceso">
              <a
                routerLink="/auth/login"
                routerLinkActive="is-active"
                [routerLinkActiveOptions]="{ exact: true }"
                ariaCurrentWhenActive="page"
                class="mp-auth-tab"
              >
                Iniciar sesión
              </a>
              <a
                routerLink="/auth/register"
                routerLinkActive="is-active"
                [routerLinkActiveOptions]="{ exact: true }"
                ariaCurrentWhenActive="page"
                class="mp-auth-tab"
              >
                Registrarse
              </a>
            </nav>

            <div class="mp-auth-form-body">
              <router-outlet />
            </div>
          </div>

          <aside
            class="mp-auth-visual"
            [attr.aria-label]="isRegister() ? 'Invitación a iniciar sesión' : 'Invitación a crear una cuenta'"
          >
            <img class="mp-auth-visual-photo" src="/auth-trail.jpg" alt="" aria-hidden="true" />
            <div class="mp-auth-visual-shade" aria-hidden="true"></div>

            <div class="mp-auth-visual-copy">
              <h2 class="mp-auth-visual-title">{{ copy().visualTitle }}</h2>
              <p class="mp-auth-visual-text">{{ copy().visualText }}</p>
              <a [routerLink]="copy().visualLink" class="mp-auth-switch">
                <span>{{ copy().visualAction }}</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </a>
            </div>
          </aside>
        </section>
      </main>
    </div>
  `
})
export class AuthLayout {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isRegister = signal(this.isRegisterUrl(this.router.url));

  protected readonly copy = computed(() =>
    this.isRegister()
      ? {
          formTitle: 'Crea tu cuenta',
          formSubtitle: 'Únete a la comunidad y empieza tu próxima aventura.',
          visualTitle: 'Bienvenido de nuevo',
          visualText: 'Inicia sesión para volver a tus carreras, salidas y experiencias de montaña.',
          visualAction: 'Iniciar sesión',
          visualLink: '/auth/login'
        }
      : {
          formTitle: 'Inicia sesión',
          formSubtitle: 'Accede a tu cuenta para seguir explorando carreras y experiencias de montaña.',
          visualTitle: 'Hola, trail runner',
          visualText: 'Empieza tu próxima aventura con Mud and Pace y encuentra la carrera que te lleve más lejos.',
          visualAction: 'Crear cuenta',
          visualLink: '/auth/register'
        }
  );

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((event) => this.isRegister.set(this.isRegisterUrl(event.urlAfterRedirects)));
  }

  private isRegisterUrl(url: string): boolean {
    const path = url.split(/[?#]/)[0];
    return path === '/auth/register' || path.startsWith('/auth/register/');
  }
}
