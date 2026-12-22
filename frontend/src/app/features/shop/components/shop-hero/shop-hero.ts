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

    .shop-hero-bg-img {
      transform: scale(1.12);
      filter: blur(16px) brightness(0.72);
    }

    .shop-hero-stage-inner {
      --stage-h: clamp(22rem, 62vh, 32rem);
      --card-w: min(100%, calc(var(--stage-h) * 0.85));
      height: var(--stage-h);
      perspective: 1600px;
      transform-style: preserve-3d;
    }

    .shop-hero-card {
      position: absolute;
      top: 50%;
      left: 50%;
      width: var(--card-w);
      height: 100%;
      padding: 0;
      overflow: hidden;
      border: 1px solid rgba(244, 241, 232, 0.16);
      border-radius: 1.5rem;
      background: #0f160e;
      box-shadow: 0 30px 60px -24px rgba(0, 0, 0, 0.7);
      transform: translate(-50%, -50%);
      transform-style: preserve-3d;
      transition:
        transform 0.7s cubic-bezier(0.22, 1, 0.36, 1),
        opacity 0.5s ease,
        filter 0.5s ease,
        box-shadow 0.5s ease;
      will-change: transform, opacity;
    }

    .shop-hero-card-img {
      position: absolute;
      inset: 0;
      height: 100%;
      width: 100%;
      object-fit: cover;
    }

    .shop-hero-card-veil {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        to top,
        rgba(15, 22, 14, 0.35) 0%,
        rgba(15, 22, 14, 0.08) 48%,
        transparent 72%
      );
      transition: background 0.5s ease;
    }

    .shop-hero-card[data-pos='center'] {
      z-index: 30;
      opacity: 1;
      filter: none;
      cursor: default;
      transform: translate(-50%, -50%) rotateY(0deg) scale(1);
      box-shadow:
        0 40px 80px -20px rgba(0, 0, 0, 0.85),
        0 0 0 1px rgba(244, 241, 232, 0.08);
    }

    .shop-hero-card[data-pos='left'] {
      z-index: 20;
      opacity: 0.82;
      filter: brightness(0.52) saturate(0.85);
      cursor: pointer;
      transform: translate(-50%, -50%) translateX(-64%) rotateY(26deg) scale(0.84);
    }

    .shop-hero-card[data-pos='right'] {
      z-index: 20;
      opacity: 0.82;
      filter: brightness(0.52) saturate(0.85);
      cursor: pointer;
      transform: translate(-50%, -50%) translateX(64%) rotateY(-26deg) scale(0.84);
    }

    .shop-hero-card[data-pos='left'] .shop-hero-card-veil,
    .shop-hero-card[data-pos='right'] .shop-hero-card-veil {
      background: rgba(15, 22, 14, 0.42);
    }

    .shop-hero-card[data-pos='hidden'] {
      z-index: 10;
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
      transform: translate(-50%, -50%) scale(0.65);
    }

    .shop-hero-info {
      position: absolute;
      top: 50%;
      left: 50%;
      z-index: 40;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 1rem;
      width: var(--card-w);
      height: 100%;
      padding: clamp(1.25rem, 2.2vw, 2.25rem);
      pointer-events: none;
      text-shadow: 0 2px 18px rgba(0, 0, 0, 0.45);
      background:
        linear-gradient(
          to bottom,
          rgba(15, 22, 14, 0.82) 0%,
          rgba(15, 22, 14, 0.38) 24%,
          rgba(15, 22, 14, 0) 46%
        ),
        linear-gradient(
          to top,
          rgba(15, 22, 14, 0.92) 0%,
          rgba(15, 22, 14, 0.66) 34%,
          rgba(15, 22, 14, 0) 66%
        );
      border-radius: 1.5rem;
      transform: translate(-50%, -50%);
      animation: shop-hero-info-in 0.6s cubic-bezier(0.22, 1, 0.36, 1) both;
    }

    @keyframes shop-hero-info-in {
      from {
        opacity: 0;
        transform: translate(-50%, calc(-50% + 18px));
      }
      to {
        opacity: 1;
        transform: translate(-50%, -50%);
      }
    }

    @media (min-width: 640px) {
      .shop-hero-stage-inner {
        --stage-h: clamp(28rem, calc(100svh - 19rem), 42rem);
      }
    }

    @media (min-width: 1024px) {
      .shop-hero-stage-inner {
        --stage-h: clamp(30rem, calc(100svh - 19rem), 46rem);
      }
    }

    @media (min-width: 640px) and (max-width: 1023px) {
      .shop-hero-card[data-pos='left'] {
        transform: translate(-50%, -50%) translateX(-46%) rotateY(20deg) scale(0.84);
      }

      .shop-hero-card[data-pos='right'] {
        transform: translate(-50%, -50%) translateX(46%) rotateY(-20deg) scale(0.84);
      }
    }

    @media (max-width: 639px) {
      .shop-hero-card[data-pos='left'],
      .shop-hero-card[data-pos='right'] {
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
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

    @media (prefers-reduced-motion: reduce) {
      .shop-hero-bg,
      .shop-hero-card,
      .shop-hero-card-veil,
      .shop-hero-info {
        transition: none;
        animation: none;
      }

      .shop-hero-bg {
        transform: none;
      }

      .shop-hero-info {
        transform: translate(-50%, -50%);
      }

      .shop-hero-progress {
        animation: none !important;
        width: 100%;
      }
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
            class="shop-hero-bg-img absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-1000 ease-out motion-reduce:transition-none"
            [class.opacity-0]="activeIndex() !== index"
            [class.opacity-100]="activeIndex() === index"
          />
        }
      </div>

      <div
        class="pointer-events-none absolute inset-0 bg-[#0f160e]/45"
        aria-hidden="true"
      ></div>
      <div
        class="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0f160e]/85 via-[#0f160e]/25 to-[#0f160e]/35"
        aria-hidden="true"
      ></div>
      <div
        class="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0f160e]/95 via-transparent to-[#0f160e]/45"
        aria-hidden="true"
      ></div>

      <div
        class="relative z-20 flex flex-1 items-center justify-center px-4 pb-36 pt-24 sm:px-8 sm:pb-40 sm:pt-28 lg:pb-44"
      >
        <div class="shop-hero-stage w-full max-w-6xl">
          <div class="shop-hero-stage-inner relative mx-auto w-full">
            @for (slide of slides; track slide.id; let index = $index) {
              <button
                type="button"
                class="shop-hero-card"
                [attr.data-pos]="
                  index === activeIndex()
                    ? 'center'
                    : index === (activeIndex() + 1) % slides.length
                      ? 'right'
                      : index === (activeIndex() - 1 + slides.length) % slides.length
                        ? 'left'
                        : 'hidden'
                "
                (click)="goTo(index)"
                [attr.aria-label]="slide.titleLines.join(' ')"
                [attr.aria-current]="index === activeIndex() ? 'true' : null"
              >
                <img
                  [src]="slide.image"
                  alt=""
                  aria-hidden="true"
                  [attr.loading]="index === 0 ? 'eager' : 'lazy'"
                  class="shop-hero-card-img"
                />
                <span class="shop-hero-card-veil" aria-hidden="true"></span>
              </button>
            }

            @for (slide of [currentSlide()]; track slide.id) {
              <div class="shop-hero-info">
                <div>
                  <p
                    class="flex items-center gap-2.5 text-[0.68rem] font-semibold uppercase tracking-[0.24em] text-cream/90 sm:text-xs"
                  >
                    <span class="h-px w-6 shrink-0 bg-cream/70" aria-hidden="true"></span>
                    {{ slide.tag }}
                  </p>

                  <h1
                    class="mt-2 font-display text-[clamp(1.55rem,3.6vw,2.75rem)] font-bold uppercase leading-[0.98] tracking-[-0.01em] text-cream sm:mt-3"
                  >
                    @for (line of slide.titleLines; track $index) {
                      <span class="block">{{ line }}</span>
                    }
                  </h1>
                </div>

                <div>
                  <p
                    class="line-clamp-2 max-w-lg text-xs leading-relaxed text-cream/85 sm:line-clamp-3 sm:text-sm"
                  >
                    {{ slide.subtitle }}
                  </p>

                  <dl
                    class="mt-3 hidden flex-wrap items-center gap-x-5 gap-y-1.5 border-y border-cream/20 py-2.5 text-[0.68rem] font-medium text-cream/90 sm:mt-4 sm:flex lg:text-xs"
                  >
                    <div class="flex items-center gap-1.5">
                      <dt class="sr-only">Fecha</dt>
                      <svg class="h-3.5 w-3.5 text-cream/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <rect x="3" y="4" width="18" height="17" rx="2" />
                        <path stroke-linecap="round" d="M8 2v4M16 2v4M3 10h18" />
                      </svg>
                      <dd>{{ slide.date }}</dd>
                    </div>
                    <div class="flex items-center gap-1.5">
                      <dt class="sr-only">Distancia</dt>
                      <svg class="h-3.5 w-3.5 text-cream/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 17l5-5 4 4 7-7" />
                        <path stroke-linecap="round" stroke-linejoin="round" d="M16 9h4v4" />
                      </svg>
                      <dd>{{ slide.distance }}</dd>
                    </div>
                    <div class="flex items-center gap-1.5">
                      <dt class="sr-only">Desnivel</dt>
                      <svg class="h-3.5 w-3.5 text-cream/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M3 19l6-10 4 6 3-4 5 8H3z" />
                      </svg>
                      <dd>{{ slide.elevation }}</dd>
                    </div>
                    <div class="flex items-center gap-1.5">
                      <dt class="sr-only">Ubicación</dt>
                      <svg class="h-3.5 w-3.5 text-cream/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <circle cx="12" cy="11" r="3" />
                      </svg>
                      <dd>{{ slide.location }}</dd>
                    </div>
                  </dl>

                  <div class="pointer-events-auto mt-3.5 flex flex-col items-stretch gap-2 sm:mt-5 sm:flex-row sm:items-center">
                    <a
                      [routerLink]="['/shop/experiences', slide.eventSlug]"
                      [queryParams]="queryParams()"
                      class="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-cream px-4 py-2 text-xs font-semibold text-forest transition-colors hover:bg-[#E4DED0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream motion-reduce:transition-none sm:min-h-11 sm:px-5 sm:text-sm"
                    >
                      Ver carrera
                      <svg
                        class="h-3.5 w-3.5"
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
                      class="inline-flex min-h-10 items-center justify-center rounded-full border border-cream/60 bg-[#0f160e]/35 px-4 py-2 text-xs font-semibold text-cream backdrop-blur-sm transition-colors hover:bg-cream/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream motion-reduce:transition-none sm:min-h-11 sm:px-5 sm:text-sm"
                    >
                      Explorar catálogo
                    </a>
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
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

        <div class="pointer-events-none absolute inset-0 z-50">
          <button
            type="button"
            (click)="prev()"
            aria-label="Diapositiva anterior"
            class="pointer-events-auto absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-cream/40 bg-[#14220E]/55 text-cream backdrop-blur-sm transition-colors hover:bg-cream/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream motion-reduce:transition-none sm:left-6 sm:h-12 sm:w-12 lg:left-10"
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
            class="pointer-events-auto absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-cream/40 bg-[#14220E]/55 text-cream backdrop-blur-sm transition-colors hover:bg-cream/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream motion-reduce:transition-none sm:right-6 sm:h-12 sm:w-12 lg:right-10"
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
