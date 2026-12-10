import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { createRandom } from '../../utils/seeded-random.util';

@Component({
  selector: 'app-elevation-profile',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
      width: 100%;
    }

    .profile-line {
      stroke: rgb(var(--accent));
      stroke-dasharray: 1;
      stroke-dashoffset: 0;
      fill: none;
    }
  `,
  template: `
    <svg
      viewBox="0 0 300 48"
      preserveAspectRatio="none"
      class="block h-full w-full"
      aria-hidden="true"
      focusable="false"
    >
      <path
        class="profile-line"
        [attr.d]="linePath()"
        pathLength="1"
        stroke-width="1.5"
        stroke-linejoin="round"
        stroke-linecap="round"
        vector-effect="non-scaling-stroke"
      />
    </svg>
  `
})
export class ElevationProfile {
  readonly seed = input(0);
  readonly points = input<number[] | null>(null);

  protected readonly linePath = computed(() => {
    const real = this.points();
    const values = real && real.length >= 2 ? real : this.syntheticProfile();
    return this.toPath(values);
  });

  private syntheticProfile(): number[] {
    const random = createRandom(this.seed() ^ 0x27d4eb2f);
    const count = 16;
    const values: number[] = [];

    for (let index = 0; index < count; index += 1) {
      const progress = index / (count - 1);
      const ridge = Math.sin(progress * Math.PI * 2.1 + random() * 0.6) * 0.18;
      const noise = (random() - 0.5) * 0.22;
      const value = 0.45 + ridge + noise;
      values.push(Math.max(0.1, Math.min(0.92, value)));
    }

    return values;
  }

  private toPath(values: number[]): string {
    const width = 300;
    const height = 48;
    const paddingY = 6;
    const usableHeight = height - paddingY * 2;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const step = values.length > 1 ? width / (values.length - 1) : width;

    const coordinates = values.map((value, index) => {
      const x = index * step;
      const y = paddingY + (1 - (value - min) / span) * usableHeight;
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    });

    return `M ${coordinates.join(' L ')}`;
  }
}
