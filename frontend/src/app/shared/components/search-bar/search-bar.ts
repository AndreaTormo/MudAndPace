import { ChangeDetectionStrategy, Component, OnDestroy, effect, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface Debounced<T extends (...args: never[]) => void> {
  (...args: Parameters<T>): void;
  cancel(): void;
}

function debounce<T extends (...args: never[]) => void>(fn: T, delay: number): Debounced<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const debounced = (...args: Parameters<T>) => {
    debounced.cancel();
    timer = setTimeout(() => {
      timer = undefined;
      fn(...args);
    }, delay);
  };

  debounced.cancel = () => {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  };

  return debounced;
}

@Component({
  selector: 'app-search-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    <div class="shop-search-bar relative">
      <svg
        class="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        stroke-width="2"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="8" />
        <path stroke-linecap="round" d="M21 21l-4.35-4.35" />
      </svg>

      <input
        type="search"
        [placeholder]="placeholder()"
        [attr.aria-label]="ariaLabel()"
        [(ngModel)]="_value"
        (ngModelChange)="onInput($event)"
        class="shop-search-input w-full rounded-2xl border border-gray-300 bg-surface py-3.5 pl-12 pr-12 text-sm text-gray-800 shadow-sm transition placeholder:text-gray-400 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand"
      />

      @if (_value) {
        <button
          type="button"
          (click)="clear()"
          class="shop-search-clear absolute right-3.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
          aria-label="Borrar búsqueda"
        >
          <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      }
    </div>
  `
})
export class SearchBar implements OnDestroy {
  readonly placeholder = input('Buscar eventos...');
  readonly ariaLabel = input('Buscar experiencias');
  readonly value = input<string>('');
  readonly searchChange = output<string>();

  protected _value = '';

  private readonly debouncedEmit = debounce((value: string) => {
    this.searchChange.emit(value);
  }, 350);

  constructor() {
    effect(() => {
      const external = this.value();
      if (external !== this._value) {
        this.debouncedEmit.cancel();
        this._value = external;
      }
    });
  }

  ngOnDestroy(): void {
    this.debouncedEmit.cancel();
  }

  protected onInput(value: string): void {
    this._value = value;
    this.debouncedEmit(value);
  }

  protected clear(): void {
    this.debouncedEmit.cancel();
    this._value = '';
    this.searchChange.emit('');
  }
}
