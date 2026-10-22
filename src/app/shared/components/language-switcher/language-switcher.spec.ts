import { describe, expect, it, vi } from 'vitest';
import { mockValueProp } from 'vitest-auto-spy';
import { provideAutoSpy, renderShallow } from 'vitest-auto-spy/angular';
import { stubWebStorage } from 'vitest-auto-spy/dom-stubs';

import { type LocaleOption } from '@core/models/portfolio.interface';
import { LocaleService } from '@core/services/locale.service';

import { LANG_CHOICE_KEY, LanguageSwitcher } from './language-switcher';

const RU_OPTION: LocaleOption = { code: 'ru', label: 'RU', href: '/ru/' };

describe(LanguageSwitcher, () => {
  const render = (): LanguageSwitcher =>
    renderShallow(LanguageSwitcher, { providers: [provideAutoSpy(LocaleService, { overrides: { alternateOption: RU_OPTION } })] })
      .component;

  it('takes the alternate locale from the locale service', () => {
    expect(render().option).toStrictEqual(RU_OPTION);
  });

  it('remembers the chosen locale in sessionStorage, ignoring a storage that refuses writes', () => {
    const session = stubWebStorage('sessionStorage');
    const setItem = vi.fn<Storage['setItem']>(() => {
      throw new Error('blocked');
    });
    mockValueProp(session.storage, 'setItem', setItem);
    const switcher = render();

    expect(() => {
      switcher.persist();
    }).not.toThrow();
    expect(setItem).toHaveBeenCalledExactlyOnceWith(LANG_CHOICE_KEY, 'ru');
  });
});
