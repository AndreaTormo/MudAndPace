import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ThemeToggle } from '../../shared/components/theme-toggle/theme-toggle';

@Component({
  selector: 'app-auth-layout',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, ThemeToggle],
  template: `
    <div class="mp-auth">
      <img class="mp-auth-photo" src="/auth-mountain.png" alt="" aria-hidden="true" />
      <div class="mp-auth-scrim" aria-hidden="true"></div>
      <div class="mp-auth-topo" aria-hidden="true"></div>

      <div class="mp-auth-theme-toggle">
        <app-theme-toggle />
      </div>

      <main class="mp-auth-main">
        <section class="mp-auth-card" aria-label="Acceso a Mud and Pace">
          <header class="mp-auth-card-head">
            <div class="mp-auth-brand-row">
              <a routerLink="/auth/login" class="mp-auth-brand" aria-label="Mud and Pace">
                <img class="mp-auth-logo mp-auth-logo--dark" src="/logo-dark.svg" alt="" aria-hidden="true" />
                <img class="mp-auth-logo mp-auth-logo--light" src="/logo-light.svg" alt="" aria-hidden="true" />
                <strong>MUD AND PACE</strong>
              </a>
              <span class="mp-auth-community">Trail Running Community</span>
            </div>

            <h1 class="mp-auth-title">Tu próxima aventura empieza aquí</h1>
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

          <router-outlet />
        </section>

        <section class="mp-auth-hero">
          <div class="mp-auth-hero-copy">
            <h1>
              El asfalto se acaba.<br />
              <span>La aventura comienza.</span>
            </h1>
            <p>Carreras, naturaleza y una comunidad que corre contigo.</p>
            <a routerLink="/shop/experiences" class="mp-auth-pill">
              Explorar carreras
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </section>
      </main>
    </div>
  `
})
export class AuthLayout {}
