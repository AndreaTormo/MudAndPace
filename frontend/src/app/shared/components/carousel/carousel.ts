import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  TemplateRef,
  ViewChild,
  computed,
  contentChild,
  effect,
  input,
  signal,
  untracked
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

@Component({
  selector: 'app-carousel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  template: `
    <div class="relative">
      <div
        #viewport
        class="pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        [class.overflow-x-auto]="manualScroll()"
        [class.scroll-smooth]="manualScroll()"
        [class.overflow-hidden]="!manualScroll()"
      >
        <div
          #track
          class="flex w-max gap-4"
          [class.will-change-transform]="continuous() && !showArrows()"
        >
          @for (copy of copies(); track copy) {
            <div
              class="flex shrink-0 gap-4"
              [attr.aria-hidden]="copy > 0 ? 'true' : null"
              [attr.data-carousel-copy]="copy"
            >
              @for (item of items(); track $index) {
                <div [class]="'shrink-0 ' + itemClass()">
                  <ng-container
                    [ngTemplateOutlet]="itemTemplate()"
                    [ngTemplateOutletContext]="{ $implicit: item, index: $index }"
                  />
                </div>
              }
            </div>
          }
        </div>
      </div>

      @if (showArrows()) {
        <button
          type="button"
          (click)="scroll(-1)"
          aria-label="Anterior"
          class="overlay-control absolute -left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full shadow-md transition-shadow hover:shadow-lg sm:-left-4"
        >
          <svg class="h-4 w-4 text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>

        <button
          type="button"
          (click)="scroll(1)"
          aria-label="Siguiente"
          class="overlay-control absolute -right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full shadow-md transition-shadow hover:shadow-lg sm:-right-4"
        >
          <svg class="h-4 w-4 text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      }

      @if (showContinuousToggle()) {
        <button
          type="button"
          data-carousel-autoplay-toggle
          (click)="toggleContinuous()"
          [attr.aria-label]="userPaused() ? 'Reanudar desplazamiento automático' : 'Pausar desplazamiento automático'"
          [attr.title]="userPaused() ? 'Reanudar desplazamiento automático' : 'Pausar desplazamiento automático'"
          class="overlay-control absolute -bottom-8 right-0 z-10 inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold shadow-md"
        >
          @if (userPaused()) {
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8 5.5v13l11-6.5z" />
            </svg>
          } @else {
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
            </svg>
          }
          <span>{{ userPaused() ? 'Reanudar' : 'Pausar' }}</span>
        </button>
      }
    </div>
  `
})
export class Carousel<T> implements AfterViewInit, OnDestroy {
  readonly items = input.required<T[]>();
  readonly itemClass = input('w-44 sm:w-48');
  readonly continuous = input(false);
  readonly scrollSpeed = input(80);

  readonly itemTemplate = contentChild.required<TemplateRef<{ $implicit: T; index: number }>>('item');

  @ViewChild('viewport') private viewport?: ElementRef<HTMLDivElement>;
  @ViewChild('track') private track?: ElementRef<HTMLDivElement>;

  protected readonly userPaused = signal(false);
  private readonly hasSpace = signal(false);
  private readonly prefersReducedMotion = signal(false);
  private readonly viewReady = signal(false);

  protected readonly copies = computed(() => (this.continuous() ? [0, 1] : [0]));

  protected readonly continuousPossible = computed(
    () =>
      this.continuous() &&
      this.viewReady() &&
      this.items().length > 1 &&
      this.hasSpace() &&
      !this.prefersReducedMotion()
  );

  protected readonly showArrows = computed(() => {
    if (this.items().length < 2) {
      return false;
    }

    if (!this.continuous()) {
      return true;
    }

    return this.viewReady() && !this.continuousPossible();
  });

  protected readonly showContinuousToggle = computed(() => this.continuousPossible());

  protected readonly manualScroll = computed(() => !this.continuous() || this.showArrows());

  private animationFrameId: number | null = null;
  private syncFrameId: number | null = null;
  private lastTimestamp = 0;
  private offset = 0;
  private cycleWidth = 0;
  private intersectionObserver: IntersectionObserver | null = null;
  private reducedMotionQuery: MediaQueryList | null = null;
  private isVisible = false;
  private documentHidden = false;

  private readonly continuousSync = effect(
    () => {
      this.continuous();
      this.items();
      this.prefersReducedMotion();

      if (!this.viewReady()) {
        return;
      }

      untracked(() => this.queueSync());
    },
    { allowSignalWrites: true }
  );

  private readonly onWindowResize = (): void => {
    this.queueSync();
  };

  private readonly onVisibilityChange = (): void => {
    this.documentHidden = typeof document !== 'undefined' && document.hidden;

    if (this.documentHidden) {
      this.stopAnimation();
    } else {
      this.startAnimation();
    }
  };

  private readonly onReducedMotionChange = (event: MediaQueryListEvent): void => {
    this.prefersReducedMotion.set(event.matches);
    this.queueSync();
  };

  private readonly tick = (timestamp: number): void => {
    this.animationFrameId = null;

    if (!this.canAnimateNow()) {
      return;
    }

    const track = this.track?.nativeElement;
    if (!track || this.cycleWidth <= 0) {
      return;
    }

    if (this.lastTimestamp === 0) {
      this.lastTimestamp = timestamp;
    }

    const delta = Math.min(timestamp - this.lastTimestamp, 100);
    this.lastTimestamp = timestamp;
    this.offset += (delta / 1000) * Math.max(10, this.scrollSpeed());

    if (this.offset >= this.cycleWidth) {
      this.offset %= this.cycleWidth;
    }

    track.style.transform = `translate3d(-${this.offset.toFixed(3)}px, 0, 0)`;
    this.animationFrameId = requestAnimationFrame(this.tick);
  };

  ngAfterViewInit(): void {
    this.setupEnvironment();
    this.setupIntersectionObserver();
    this.viewReady.set(true);
    this.queueSync();
  }

  ngOnDestroy(): void {
    this.stopAnimation();

    if (this.syncFrameId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.syncFrameId);
      this.syncFrameId = null;
    }

    this.intersectionObserver?.disconnect();
    this.intersectionObserver = null;

    if (this.reducedMotionQuery) {
      this.reducedMotionQuery.removeEventListener('change', this.onReducedMotionChange);
      this.reducedMotionQuery = null;
    }

    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.onWindowResize);
    }

    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  protected scroll(direction: number): void {
    const viewport = this.viewport?.nativeElement;
    if (!viewport) {
      return;
    }

    viewport.scrollBy({
      left: direction * viewport.clientWidth * 0.85,
      behavior: 'smooth'
    });
  }

  protected toggleContinuous(): void {
    this.userPaused.update((paused) => !paused);

    if (this.userPaused()) {
      this.stopAnimation();
    } else {
      this.startAnimation();
    }
  }

  private setupEnvironment(): void {
    if (typeof window === 'undefined') {
      this.isVisible = true;
      return;
    }

    this.reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.prefersReducedMotion.set(this.reducedMotionQuery.matches);
    this.reducedMotionQuery.addEventListener('change', this.onReducedMotionChange);
    window.addEventListener('resize', this.onWindowResize);

    if (typeof document !== 'undefined') {
      this.documentHidden = document.hidden;
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  private setupIntersectionObserver(): void {
    const element = this.viewport?.nativeElement;
    if (!element || typeof IntersectionObserver === 'undefined') {
      this.isVisible = true;
      return;
    }

    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        this.isVisible = entry?.isIntersecting ?? false;

        if (this.isVisible) {
          this.startAnimation();
        } else {
          this.stopAnimation();
        }
      },
      { threshold: 0.3 }
    );
    this.intersectionObserver.observe(element);
  }

  private queueSync(): void {
    if (typeof requestAnimationFrame === 'undefined') {
      this.syncAnimation();
      return;
    }

    if (this.syncFrameId !== null) {
      cancelAnimationFrame(this.syncFrameId);
    }

    this.syncFrameId = requestAnimationFrame(() => {
      this.syncFrameId = null;
      this.syncAnimation();
    });
  }

  private syncAnimation(): void {
    this.updateMetrics();
    this.stopAnimation();

    if (!this.continuousPossible()) {
      this.offset = 0;
      if (this.track) {
        this.track.nativeElement.style.transform = '';
      }
      return;
    }

    this.startAnimation();
  }

  private updateMetrics(): void {
    const viewport = this.viewport?.nativeElement;
    const track = this.track?.nativeElement;

    if (!viewport || !track) {
      this.cycleWidth = 0;
      this.hasSpace.set(false);
      return;
    }

    const groups = Array.from(track.children) as HTMLElement[];
    const firstGroup = groups[0];
    const secondGroup = groups[1];
    const singleWidth = firstGroup?.offsetWidth ?? 0;
    const cycleWidth =
      firstGroup && secondGroup ? secondGroup.offsetLeft - firstGroup.offsetLeft : 0;

    this.cycleWidth = cycleWidth;
    this.hasSpace.set(
      this.continuous() &&
        this.items().length > 1 &&
        singleWidth > viewport.clientWidth + 1 &&
        cycleWidth > 0
    );

    if (!this.continuous()) {
      this.offset = 0;
      track.style.transform = '';
      return;
    }

    if (this.cycleWidth > 0) {
      this.offset = ((this.offset % this.cycleWidth) + this.cycleWidth) % this.cycleWidth;
    }

    track.style.transform = `translate3d(-${this.offset.toFixed(3)}px, 0, 0)`;
    this.configureCloneFocusability(track);
  }

  private configureCloneFocusability(track: HTMLElement): void {
    const clone = track.querySelector<HTMLElement>('[data-carousel-copy="1"]');
    if (!clone) {
      return;
    }

    clone
      .querySelectorAll<HTMLElement>('a, button, input, select, textarea, [tabindex]')
      .forEach((element) => {
        element.tabIndex = -1;
      });
  }

  private startAnimation(): void {
    this.stopAnimation();

    if (!this.canAnimateNow() || this.cycleWidth <= 0) {
      return;
    }

    this.lastTimestamp = 0;
    this.animationFrameId = requestAnimationFrame(this.tick);
  }

  private stopAnimation(): void {
    if (this.animationFrameId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.animationFrameId);
    }

    this.animationFrameId = null;
    this.lastTimestamp = 0;
  }

  private canAnimateNow(): boolean {
    return (
      this.continuousPossible() &&
      !this.userPaused() &&
      this.isVisible &&
      !this.documentHidden
    );
  }
}
