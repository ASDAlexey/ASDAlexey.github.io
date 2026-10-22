import { DOCUMENT } from '@angular/common';
import { Service, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

import { type LocaleCode } from '@core/models/portfolio.interface';

import { PROFILE } from '@shared/data/portfolio.data';

import { LocaleService } from './locale.service';

interface SeoCopy {
  readonly title: string;
  readonly description: string;
}

@Service()
export class SeoService {
  readonly #title = inject(Title);
  readonly #meta = inject(Meta);
  readonly #doc = inject(DOCUMENT);
  readonly #locale = inject(LocaleService);

  readonly #copy: Record<LocaleCode, SeoCopy> = {
    en: {
      title: $localize`:@@seo.title:Alexey Popov — Tech Lead / Senior Angular Developer`,
      description: $localize`:@@seo.desc:Tech Lead / Senior Angular Developer. 14+ years of commercial experience, 11+ on Angular (v2 → v22), across every platform — Web (SSR), Smart TV, Mobile (Ionic), Desktop (Tauri/Rust). Zoneless, signals, Nx monorepos, OpenAPI/zod codegen, design systems, GitLab CI/CD, 89–100% test coverage, 70+ technical interviews, AI code-review. Remote only.`,
    },
    ru: {
      title: $localize`:@@seo.title:Alexey Popov — Tech Lead / Senior Angular Developer`,
      description: $localize`:@@seo.desc:Tech Lead / Senior Angular Developer. 14+ years of commercial experience, 11+ on Angular (v2 → v22), across every platform — Web (SSR), Smart TV, Mobile (Ionic), Desktop (Tauri/Rust). Zoneless, signals, Nx monorepos, OpenAPI/zod codegen, design systems, GitLab CI/CD, 89–100% test coverage, 70+ technical interviews, AI code-review. Remote only.`,
    },
  };

  init(): void {
    const current = this.#locale.current;
    const copy = this.#copy[current];
    const ogLocale = current === 'ru' ? 'ru_RU' : 'en_US';
    const ogAlternate = current === 'ru' ? 'en_US' : 'ru_RU';
    const ogImage = `${PROFILE.siteUrl}/og-image.png`;

    // Reflect the build locale on <html lang> — search engines (especially
    // Yandex) weight it heavily for language targeting; it ships baked into
    // each prerendered locale instead of the static "en" from index.html.
    this.#doc.documentElement.lang = current;

    this.#title.setTitle(copy.title);
    this.#meta.updateTag({ name: 'description', content: copy.description });
    this.#meta.updateTag({ name: 'author', content: PROFILE.name });

    this.#meta.updateTag({ property: 'og:type', content: 'website' });
    this.#meta.updateTag({ property: 'og:site_name', content: PROFILE.name });
    this.#meta.updateTag({ property: 'og:title', content: copy.title });
    this.#meta.updateTag({ property: 'og:description', content: copy.description });
    this.#meta.updateTag({ property: 'og:url', content: this.#locale.localeUrl(current) });
    this.#meta.updateTag({ property: 'og:image', content: ogImage });
    this.#meta.updateTag({ property: 'og:image:width', content: '1200' });
    this.#meta.updateTag({ property: 'og:image:height', content: '630' });
    this.#meta.updateTag({ property: 'og:image:alt', content: copy.title });
    this.#meta.updateTag({ property: 'og:locale', content: ogLocale });
    this.#meta.updateTag({ property: 'og:locale:alternate', content: ogAlternate });

    this.#meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.#meta.updateTag({ name: 'twitter:title', content: copy.title });
    this.#meta.updateTag({ name: 'twitter:description', content: copy.description });
    this.#meta.updateTag({ name: 'twitter:image', content: ogImage });
    this.#meta.updateTag({ name: 'twitter:image:alt', content: copy.title });

    this.#setLink({ rel: 'canonical', hreflang: null, href: this.#locale.localeUrl(current) });
    this.#setLink({ rel: 'alternate', hreflang: 'en', href: this.#locale.localeUrl('en') });
    this.#setLink({ rel: 'alternate', hreflang: 'ru', href: this.#locale.localeUrl('ru') });
    this.#setLink({ rel: 'alternate', hreflang: 'x-default', href: this.#locale.localeUrl('en') });
  }

  #setLink({ rel, hreflang, href }: { rel: string; hreflang: string | null; href: string }): void {
    const selector = hreflang ? `link[rel="${rel}"][hreflang="${hreflang}"]` : `link[rel="${rel}"]`;
    let link = this.#doc.head.querySelector<HTMLLinkElement>(selector);

    if (!link) {
      link = this.#doc.createElement('link');
      link.setAttribute('rel', rel);

      if (hreflang) {
        link.setAttribute('hreflang', hreflang);
      }

      this.#doc.head.appendChild(link);
    }

    link.setAttribute('href', href);
  }
}
