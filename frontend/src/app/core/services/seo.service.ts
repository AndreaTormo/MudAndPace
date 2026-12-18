import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

interface SeoPage {
  title: string;
  description: string;
  image?: string | null;
  path?: string;
}

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);

  setPage({ title, description, image, path }: SeoPage): void {
    this.title.setTitle(title);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ property: 'og:title', content: title });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.meta.updateTag({ name: 'twitter:title', content: title });
    this.meta.updateTag({ name: 'twitter:description', content: description });

    const absoluteImage = this.absoluteUrl(image);
    if (absoluteImage) {
      this.meta.updateTag({ property: 'og:image', content: absoluteImage });
      this.meta.updateTag({ name: 'twitter:image', content: absoluteImage });
    } else {
      this.meta.removeTag('property="og:image"');
      this.meta.removeTag('name="twitter:image"');
    }

    const absolutePath = this.absoluteUrl(path ?? this.document.location.pathname);
    if (absolutePath) {
      this.meta.updateTag({ property: 'og:url', content: absolutePath });
      this.setCanonical(absolutePath);
    }
  }

  private absoluteUrl(value?: string | null): string | null {
    if (!value) {
      return null;
    }
    try {
      return new URL(value, this.document.location.origin).toString();
    } catch {
      return null;
    }
  }

  private setCanonical(url: string): void {
    let link = this.document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.document.createElement('link');
      link.rel = 'canonical';
      this.document.head.appendChild(link);
    }
    link.href = url;
  }
}
