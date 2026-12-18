import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

interface DepartureSectionTab {
  readonly label: string;
  readonly link: string;
  readonly exact: boolean;
}

@Component({
  selector: 'app-departure-section-tabs',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav
      class="mb-6 flex flex-wrap gap-1 rounded-xl border border-gray-200 bg-surface/80 p-1 shadow-sm backdrop-blur-sm"
      aria-label="Secciones de salidas"
    >
      @for (tab of tabs; track tab.link) {
        <a
          [routerLink]="tab.link"
          routerLinkActive
          #rla="routerLinkActive"
          [routerLinkActiveOptions]="{ exact: tab.exact }"
          [class]="rla.isActive ? activeTabClass : tabClass"
        >
          {{ tab.label }}
        </a>
      }
    </nav>
  `
})
export class DepartureSectionTabs {
  protected readonly tabs: readonly DepartureSectionTab[] = [
    { label: 'Salidas', link: '/departures', exact: true },
    { label: 'Ubicaciones', link: '/departures/locations', exact: false },
    { label: 'Categorías', link: '/departures/categories', exact: false },
    { label: 'Organizadores', link: '/departures/hosts', exact: false }
  ];

  protected readonly tabClass =
    'flex min-h-10 items-center justify-center rounded-lg px-3.5 py-2 text-sm font-semibold text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-gray-500 dark:hover:bg-night2';

  protected readonly activeTabClass =
    'flex min-h-10 items-center justify-center rounded-lg bg-brand px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition-colors dark:text-night';
}
