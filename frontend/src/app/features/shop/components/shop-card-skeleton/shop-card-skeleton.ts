import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NgxSkeletonLoaderModule } from 'ngx-skeleton-loader';

@Component({
  selector: 'app-shop-card-skeleton',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgxSkeletonLoaderModule],
  template: `
    <div class="shop-card-skeleton-grid" aria-hidden="true">
      @for (item of items(); track item) {
        <div class="shop-card-skeleton">
          <div class="shop-card-skeleton-cover">
            <ngx-skeleton-loader
              [theme]="{ height: '100%', width: '100%', 'border-radius': '0' }"
            />
          </div>
          <div class="shop-card-skeleton-body">
            <ngx-skeleton-loader
              appearance="line"
              [theme]="{ height: '14px', width: '34%', 'margin-bottom': '0' }"
            />
            <ngx-skeleton-loader
              [theme]="{ height: '20px', width: '86%', 'border-radius': '6px', 'margin-bottom': '0' }"
            />
            <ngx-skeleton-loader
              appearance="line"
              [theme]="{ height: '12px', width: '64%', 'margin-bottom': '0' }"
            />
            <ngx-skeleton-loader
              appearance="line"
              [theme]="{ height: '12px', width: '48%', 'margin-bottom': '0' }"
            />
            <div class="shop-card-skeleton-chips">
              <ngx-skeleton-loader
                [theme]="{ height: '26px', width: '72px', 'border-radius': '999px', 'margin-bottom': '0' }"
              />
              <ngx-skeleton-loader
                [theme]="{ height: '26px', width: '88px', 'border-radius': '999px', 'margin-bottom': '0' }"
              />
            </div>
            <div class="shop-card-skeleton-footer">
              <ngx-skeleton-loader
                [theme]="{ height: '18px', width: '46%', 'border-radius': '6px', 'margin-bottom': '0' }"
              />
              <ngx-skeleton-loader
                [theme]="{ height: '22px', width: '28%', 'border-radius': '6px', 'margin-bottom': '0' }"
              />
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class ShopCardSkeleton {
  readonly count = input(6);

  protected readonly items = computed(() =>
    Array.from({ length: this.count() }, (_, index) => index)
  );
}
