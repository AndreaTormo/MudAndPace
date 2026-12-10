import { Directive, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';

const MAX_STAGGER_MS = 240;
const STAGGER_STEP_MS = 45;

@Directive({
  selector: '[appRevealOnScroll]',
  standalone: true
})
export class RevealOnScroll implements OnInit, OnDestroy {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private observer?: IntersectionObserver;

  ngOnInit(): void {
    const element = this.host.nativeElement;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
      element.classList.add('reveal-in');
      return;
    }

    const delay = Math.min(this.siblingIndex() * STAGGER_STEP_MS, MAX_STAGGER_MS);
    element.style.setProperty('--reveal-delay', `${delay}ms`);
    element.classList.add('reveal-init');

    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            element.classList.add('reveal-in');
            this.observer?.disconnect();
            break;
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
    );

    this.observer.observe(element);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }

  private siblingIndex(): number {
    const parent = this.host.nativeElement.parentElement;
    if (!parent) {
      return 0;
    }
    return Math.max(0, Array.from(parent.children).indexOf(this.host.nativeElement));
  }
}
