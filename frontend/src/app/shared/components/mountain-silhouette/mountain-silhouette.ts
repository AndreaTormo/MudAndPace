import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { createRandom } from '../../utils/seeded-random.util';

interface SunPoint {
  cx: number;
  cy: number;
  r: number;
}

function ridgePath(
  random: () => number,
  peaks: number,
  minHeight: number,
  maxHeight: number,
  baseY: number
): string {
  const width = 400;
  const step = (width + 80) / Math.max(1, peaks - 1);
  const points: string[] = [];

  for (let index = 0; index < peaks; index += 1) {
    const x = -40 + index * step + (random() - 0.5) * step * 0.45;
    const height = minHeight + random() * (maxHeight - minHeight);
    points.push(`${x.toFixed(1)} ${(baseY - height).toFixed(1)}`);
  }

  return `M -40 220 L ${points.join(' L ')} L ${width + 40} 220 Z`;
}

@Component({
  selector: 'app-mountain-silhouette',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
      width: 100%;
      height: 100%;
      --sil-sky: rgb(var(--brand) / 0.12);
      --sil-back: rgb(var(--brand) / 0.35);
      --sil-front: rgb(var(--brand));
      --sil-sun: rgb(var(--accent));
    }

    :host-context(.dark) {
      --sil-sky: var(--ridge);
      --sil-back: rgb(var(--brand) / 0.25);
      --sil-front: rgb(var(--brand) / 0.45);
      --sil-sun: rgb(var(--accent));
    }

    .sil-sky {
      fill: var(--sil-sky);
    }

    .sil-back {
      fill: var(--sil-back);
    }

    .sil-front {
      fill: var(--sil-front);
    }

    .sil-sun {
      fill: var(--sil-sun);
    }
  `,
  template: `
    <svg
      viewBox="0 0 400 220"
      preserveAspectRatio="xMidYMax slice"
      class="block h-full w-full"
      aria-hidden="true"
      focusable="false"
    >
      <rect class="sil-sky" x="0" y="0" width="400" height="220" />
      <circle
        class="sil-sun"
        [attr.cx]="sun().cx"
        [attr.cy]="sun().cy"
        [attr.r]="sun().r"
      />
      <path class="sil-back" [attr.d]="backPath()" />
      <path class="sil-front" [attr.d]="frontPath()" />
    </svg>
  `
})
export class MountainSilhouette {
  readonly seed = input(0);
  readonly elevationGain = input(0);

  private readonly gainFactor = computed(() => {
    const gain = Number(this.elevationGain()) || 0;
    return Math.max(0, Math.min(1, gain / 3200));
  });

  protected readonly sun = computed<SunPoint>(() => {
    const random = createRandom(this.seed() ^ 0x9e3779b9);
    return {
      cx: 55 + random() * 290,
      cy: 40 + random() * 38,
      r: 15 + random() * 10
    };
  });

  protected readonly backPath = computed(() => {
    const random = createRandom(this.seed() ^ 0x85ebca6b);
    const gain = this.gainFactor();
    const peaks = 3 + Math.floor(random() * 2);
    return ridgePath(random, peaks, 55 + gain * 35, 100 + gain * 50, 210);
  });

  protected readonly frontPath = computed(() => {
    const random = createRandom(this.seed() ^ 0xc2b2ae35);
    const gain = this.gainFactor();
    const peaks = 3 + Math.floor(random() * 2);
    return ridgePath(random, peaks, 75 + gain * 35, 125 + gain * 65, 214);
  });
}
