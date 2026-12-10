import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  inject,
  input,
  signal
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { resolveAssetUrl } from '../../../../shared/utils/asset.util';
import { MountainDivider } from '../mountain-divider/mountain-divider';

export interface HeroSlide {
  readonly id: string;
  readonly image: string;
  readonly tag: string;
  readonly titleLines: readonly string[];
  readonly subtitle: string;
  readonly date: string;
  readonly distance: string;
  readonly elevation: string;
  readonly location: string;
  readonly eventSlug: string;
}

const CAROUSEL_VERSION = '20261117';
const ROTATE_INTERVAL_MS = 7000;

export const HERO_SLIDES: readonly HeroSlide[] = [
  {
    id: 'utmb-mont-blanc-2027',
    image: '/uploads/carousel/carousel.jpg',
    tag: 'Alpes · Ultra Trail',
    titleLines: ['Alrededor del', 'macizo del Mont-Blanc.'],
    subtitle:
      'La gran cita del trail mundial. Tres fronteras, glaciares y senderos de alta montaña.',
    date: '27–29 Ago 2027',
    distance: '174 km',
    elevation: '+9.900 m',
    location: 'Chamonix, Francia',
    eventSlug: 'utmb-mont-blanc-2027'
  },
  {
    id: 'val-daran-by-utmb-2027',
    image: '/uploads/carousel/carousel1.jpg',
    tag: 'Pirineos · Alta Montaña',
    titleLines: ['Cruza los valles', "de la Val d'Aran."],
    subtitle:
      'Bosques atlánticos, lagos glaciares y crestas pirenaicas en el corazón del Aran.',
    date: '9–11 Jul 2027',
    distance: '100 km',
    elevation: '+6.400 m',
    location: "Val d'Aran, España",
    eventSlug: 'val-daran-by-utmb-2027'
  },
  {
    id: 'zegama-aizkorri-2027',
    image: '/uploads/carousel/carousel2.jpg',
    tag: 'Golden Trail · Maratón',
    titleLines: ['Barro, niebla y', 'puro espíritu alpino.'],
    subtitle:
      'El maratón de montaña más mítico de Euskadi por las cimas del macizo de Aizkorri.',
    date: '30 May 2027',
    distance: '42 km',
    elevation: '+2.700 m',
    location: 'Zegama, España',
    eventSlug: 'zegama-aizkorri-2027'
  },
  {
    id: 'sierre-zinal-2027',
    image: '/uploads/carousel/carousel3.jpg',
    tag: 'Alpes Suizos · Clásica',
    titleLines: ['La carrera de los', 'cinco cuatromiles.'],
    subtitle:
      'Desde el valle del Ródano hasta Zinal entre glaciares y senderos históricos.',
    date: '15 Ago 2027',
    distance: '31 km',
    elevation: '+2.200 m',
    location: 'Zinal, Suiza',
    eventSlug: 'sierre-zinal-2027'
  },
  {
    id: 'ultra-trail-vall-de-boi-2027',
    image: '/uploads/carousel/carousel4.jpg',
    tag: 'Pirineos · Lagos',
    titleLines: ['Senderos entre', 'lagos y granito.'],
    subtitle:
      'Un recorrido circular por Aigüestortes con pasos técnicos y vistas inolvidables.',
    date: '12 Jun 2027',
    distance: '68,5 km',
    elevation: '+4.200 m',
    location: 'Vall de Boí, España',
    eventSlug: 'ultra-trail-vall-de-boi-2027'
  }
];

@Component({
  selector: 'app-shop-hero',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MountainDivider],
  styles: `
    .shop-hero-bg {
      transform: translate3d(var(--hero-px, 0px), var(--hero-py, 0px), 0) scale(1.05);
      transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
      will-change: transform;
    }

    @media (prefers-reduced-motion: reduce) {
      .shop-hero-bg {
        transform: none;
        transition: none;
      }

      .shop-hero-progress {
        animation: none !important;
        width: 100%;
      }
    }

    .shop-hero-progress {
      animation: shop-hero-progress 7000ms linear forwards;
    }

    @keyframes shop-hero-progress {
      from {
        width: 0%;
      }
      to {
        width: 100%;
      }
    }

    .shop-hero-divider {
      --ridge: rgb(var(--landing-paper, 244 241 232));
      --ridge-line: rgba(242, 237, 226, 0.25);
      opacity: 0.72;
    }

    :host-context(.dark) .shop-hero-divider {
      --ridge: #161b16;
      --ridge-line: rgba(242, 237, 226, 0.22);
    }
  `,
  template: `
    <section
      #heroSection
      class="relative isolate flex min-h-screen min-h-[100svh] w-full flex-col overflow-hidden bg-[#14220E] focus:outline-none"
      aria-roledescription="carrusel"
      aria-label="Carrusel editorial de carreras destacadas"
      tabindex="-1"
      (mouseenter)="hovering.set(true)"
      (mouseleave)="onMouseLeave()"
      (focusin)="focusWithin.set(true)"
      (focusout)="onFocusOut($event)"
      (keydown.arrowleft)="onKeyPrev($event)"
      (keydown.arrowright)="onKeyNext($event)"
    >
      <div class="shop-hero-bg pointer-events-none absolute inset-0" aria-hidden="true">
        @for (slide of slides; track slide.id; let index = $index) {
          <img
            [src]="slide.image"
            alt=""
            aria-hidden="true"
            [attr.loading]="index === 0 ? 'eager' : 'lazy'"
            [attr.fetchpriority]="index === 0 ? 'high' : null"
            class="absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-1000 ease-out motion-reduce:transition-none"
            [class.opacity-0]="activeIndex() !== index"
            [class.opacity-100]="activeIndex() === index"
          />
        }
      </div>

      <div
        class="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0f160e]/92 via-[#0f160e]/58 to-transparent"
        aria-hidden="true"
      ></div>
      <div
        class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0f160e]/95 via-[#0f160e]/35 to-[#0f160e]/40"
        aria-hidden="true"
      ></div>

      <div
        class="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-end px-5 pb-32 pt-28 sm:px-8 sm:pb-36 lg:px-12 lg:pb-44"
      >
        @if (currentSlide(); as slide) {
          <div class="max-w-3xl text-left">
            <p
              class="inline-flex items-center gap-2 rounded-full border border-cream/25 bg-[#0f160e]/45 px-3.5 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.26em] text-cream/90 backdrop-blur-sm sm:text-xs"
            >
              {{ slide.tag }}
            </p>

            <h1
              class="mt-4 font-display text-[clamp(2.35rem,6.5vw,5rem)] font-bold leading-[1.03] tracking-[-0.02em] text-cream"
            >
              @for (line of slide.titleLines; track $index) {
                <span class="block">{{ line }}</span>
              }
            </h1>

            <p class="mt-4 max-w-xl text-base leading-relaxed text-cream/85 sm:text-lg lg:max-w-2xl">
              {{ slide.subtitle }}
            </p>

            <dl
              class="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-y border-cream/20 py-3.5 text-xs font-medium text-cream/90 sm:text-sm"
            >
              <div class="flex items-center gap-2">
                <dt class="sr-only">Fecha</dt>
                <svg class="h-4 w-4 text-cream/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="17" rx="2" />
                  <path stroke-linecap="round" d="M8 2v4M16 2v4M3 10h18" />
                </svg>
                <dd>{{ slide.date }}</dd>
              </div>
              <div class="flex items-center gap-2">
                <dt class="sr-only">Distancia</dt>
                <svg class="h-4 w-4 text-cream/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M4 17l5-5 4 4 7-7" />
                  <path stroke-linecap="round" stroke-linejoin="round" d="M16 9h4v4" />
                </svg>
                <dd>{{ slide.distance }}</dd>
              </div>
              <div class="flex items-center gap-2">
                <dt class="sr-only">Desnivel</dt>
                <svg class="h-4 w-4 text-cream/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M3 19l6-10 4 6 3-4 5 8H3z" />
                </svg>
                <dd>{{ slide.elevation }}</dd>
              </div>
              <div class="flex items-center gap-2">
                <dt class="sr-only">Ubicación</dt>
                <svg class="h-4 w-4 text-cream/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <circle cx="12" cy="11" r="3" />
                </svg>
                <dd>{{ slide.location }}</dd>
              </div>
            </dl>

            <div class="mt-7 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
              <a
                [routerLink]="['/shop/experiences', slide.eventSlug]"
                [queryParams]="queryParams()"
                class="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-cream px-6 py-3 text-sm font-semibold text-forest transition-colors hover:bg-[#E4DED0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream motion-reduce:transition-none"
              >
                Ver carrera
                <svg
                  class="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  aria-hidden="true"
                >
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
                </svg>
              </a>
              <a
                [routerLink]="['/shop/experiences']"
                [queryParams]="queryParams()"
                class="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-cream/70 bg-[#0f160e]/30 px-6 py-3 text-sm font-semibold text-cream backdrop-blur-sm transition-colors hover:bg-cream/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream motion-reduce:transition-none"
              >
                Explorar catálogo
              </a>
            </div>
          </div>
        }
      </div>

      @if (slides.length > 1) {
        <div
          class="absolute bottom-24 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 sm:bottom-28 lg:bottom-32"
          role="group"
          aria-label="Indicadores de diapositiva"
        >
          @for (slide of slides; track slide.id; let index = $index) {
            <button
              type="button"
              (click)="goTo(index)"
              [attr.aria-label]="'Ir a la diapositiva ' + (index + 1) + ': ' + slide.titleLines.join(' ')"
              [attr.aria-current]="activeIndex() === index ? 'true' : null"
              class="relative h-2 overflow-hidden rounded-full transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream motion-reduce:transition-none"
              [class]="
                activeIndex() === index
                  ? 'w-10 bg-cream/30'
                  : 'w-2.5 bg-cream/45 hover:bg-cream/80'
              "
            >
              @if (activeIndex() === index) {
                <span
                  class="shop-hero-progress block h-full rounded-full bg-cream"
                  [style.animation-play-state]="paused() ? 'paused' : 'running'"
                ></span>
              }
            </button>
          }
        </div>

        <div
          class="absolute bottom-24 right-4 z-20 flex items-center gap-2 sm:bottom-28 sm:right-8 lg:bottom-32 lg:right-12"
        >
          <button
            type="button"
            (click)="prev()"
            aria-label="Diapositiva anterior"
            class="grid h-11 w-11 place-items-center rounded-full border border-cream/40 bg-[#14220E]/45 text-cream backdrop-blur-sm transition-colors hover:bg-cream/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream motion-reduce:transition-none"
          >
            <svg
              class="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              stroke-width="2.5"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <button
            type="button"
            (click)="next()"
            aria-label="Diapositiva siguiente"
            class="grid h-11 w-11 place-items-center rounded-full border border-cream/40 bg-[#14220E]/45 text-cream backdrop-blur-sm transition-colors hover:bg-cream/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream motion-reduce:transition-none"
          >
            <svg
              class="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              stroke-width="2.5"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      }

      <app-mountain-divider
        class="shop-hero-divider pointer-events-none absolute inset-x-0 bottom-0 z-10 h-20 sm:h-24 lg:h-28"
      />
    </section>
  `
})
export class ShopHero implements OnInit, OnDestroy {
  private readonly ngZone = inject(NgZone);

  @ViewChild('heroSection', { static: true })
  private heroSection?: ElementRef<HTMLElement>;

  readonly queryParams = input<Record<string, string>>({});

  protected readonly slides: readonly HeroSlide[] = HERO_SLIDES.map((slide) => ({
    ...slide,
    image: resolveAssetUrl(`${slide.image}?v=${CAROUSEL_VERSION}`)
  }));

  protected readonly activeIndex = signal(0);
  protected readonly currentSlide = computed(() => this.slides[this.activeIndex()] ?? this.slides[0]);
  protected readonly hovering = signal(false);
  protected readonly focusWithin = signal(false);
  protected readonly paused = computed(() => this.hovering() || this.focusWithin());

  private timer?: number;
  private rafId?: number;
  private reducedMotion = false;
  private readonly onMouseMoveBound = (event: MouseEvent): void => this.handleMouseMove(event);

  ngOnInit(): void {
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.startTimer();

    if (!this.reducedMotion && this.heroSection) {
      this.ngZone.runOutsideAngular(() => {
        this.heroSection?.nativeElement.addEventListener('mousemove', this.onMouseMoveBound, {
          passive: true
        });
      });
    }
  }

  ngOnDestroy(): void {
    this.clearTimer();
    if (this.rafId !== undefined) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = undefined;
    }
    this.heroSection?.nativeElement.removeEventListener('mousemove', this.onMouseMoveBound);
  }

  protected next(): void {
    this.activeIndex.update((index) => (index + 1) % this.slides.length);
    this.restartIfActive();
  }

  protected prev(): void {
    this.activeIndex.update((index) => (index - 1 + this.slides.length) % this.slides.length);
    this.restartIfActive();
  }

  protected goTo(index: number): void {
    this.activeIndex.set(index);
    this.restartIfActive();
  }

  protected onKeyPrev(event: Event): void {
    event.preventDefault();
    this.prev();
  }

  protected onKeyNext(event: Event): void {
    event.preventDefault();
    this.next();
  }

  protected onMouseLeave(): void {
    this.hovering.set(false);
    this.resetParallax();
    this.restartIfActive();
  }

  protected onFocusOut(event: FocusEvent): void {
    const host = event.currentTarget as HTMLElement | null;
    const next = event.relatedTarget instanceof Node ? event.relatedTarget : null;
    if (!host || !next || !host.contains(next)) {
      this.focusWithin.set(false);
      this.restartIfActive();
    }
  }

  private handleMouseMove(event: MouseEvent): void {
    const el = this.heroSection?.nativeElement;
    if (!el) {
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return;
    }

    const normX = (event.clientX - rect.left) / rect.width - 0.5;
    const normY = (event.clientY - rect.top) / rect.height - 0.5;
    const px = (-normX * 18).toFixed(2);
    const py = (-normY * 14).toFixed(2);

    if (this.rafId !== undefined) {
      window.cancelAnimationFrame(this.rafId);
    }

    this.rafId = window.requestAnimationFrame(() => {
      el.style.setProperty('--hero-px', `${px}px`);
      el.style.setProperty('--hero-py', `${py}px`);
      this.rafId = undefined;
    });
  }

  private resetParallax(): void {
    const el = this.heroSection?.nativeElement;
    if (!el || this.reducedMotion) {
      return;
    }
    if (this.rafId !== undefined) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = undefined;
    }
    el.style.setProperty('--hero-px', '0px');
    el.style.setProperty('--hero-py', '0px');
  }

  private startTimer(): void {
    if (this.reducedMotion) {
      return;
    }
    this.clearTimer();
    this.timer = window.setInterval(() => {
      if (!this.paused()) {
        this.activeIndex.update((index) => (index + 1) % this.slides.length);
      }
    }, ROTATE_INTERVAL_MS);
  }

  private restartIfActive(): void {
    if (!this.paused()) {
      this.startTimer();
    }
  }

  private clearTimer(): void {
    if (this.timer !== undefined) {
      window.clearInterval(this.timer);
      this.timer = undefined;
    }
  }
}
