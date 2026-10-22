import { Component, inject } from '@angular/core';

import { type LocaleOption } from '@core/models/portfolio.interface';
import { LocaleService } from '@core/services/locale.service';

export const LANG_CHOICE_KEY = 'portfolio-lang';

@Component({ selector: 'app-language-switcher', templateUrl: './language-switcher.html', styleUrl: './language-switcher.scss' })
export class LanguageSwitcher {
  readonly #locale = inject(LocaleService);

  readonly option: LocaleOption = this.#locale.alternateOption;

  /** Remember the chosen locale so the root redirect honours it next time. */
  persist(): void {
    try {
      sessionStorage.setItem(LANG_CHOICE_KEY, this.option.code);
    } catch {
      // sessionStorage unavailable (e.g. prerender) — ignore.
    }
  }
}
