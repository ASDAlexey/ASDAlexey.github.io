import { CdkScrollable } from '@angular/cdk/scrolling';
import { DOCUMENT } from '@angular/common';
import {
  Component,
  type ElementRef,
  LOCALE_ID,
  afterNextRender,
  computed,
  inject,
  input,
  resource,
  signal,
  viewChildren,
} from '@angular/core';
import { MatTooltip } from '@angular/material/tooltip';

import { ACTIVITY_LEVELS, DAY_KEY_OFFSETS, GITHUB_ACTIVITY_URL } from './github-activity.constant';
import { type ActivitySnapshot } from './github-activity.interface';
import { buildCalendar, readSnapshot } from './github-activity.util';

@Component({ selector: 'app-github-activity', templateUrl: './github-activity.html', imports: [CdkScrollable, MatTooltip] })
export class GithubActivity {
  readonly #document = inject(DOCUMENT);
  readonly #locale = inject(LOCALE_ID);
  readonly #ready = signal(false);
  readonly #snapshot = resource({
    params: (): string | undefined => (this.#ready() ? GITHUB_ACTIVITY_URL : undefined),
    loader: async ({ params, abortSignal }): Promise<ActivitySnapshot | null> => {
      const response = await this.#document.defaultView?.fetch(params, { signal: abortSignal, cache: 'no-cache' });
      return response?.ok ? readSnapshot(await response.json()) : null;
    },
  });

  readonly githubUrl = input.required<string>();
  readonly snapshot = computed(() => (this.#snapshot.hasValue() ? this.#snapshot.value() : null));
  protected readonly levels = signal(ACTIVITY_LEVELS).asReadonly();
  protected readonly dayButtons = viewChildren<ElementRef<HTMLButtonElement>>('dayButton');
  protected readonly tabbableIndex = signal<number | null>(null);
  protected readonly loading = this.#snapshot.isLoading;
  protected readonly calendar = computed(() => {
    const snapshot = this.snapshot();
    return snapshot ? buildCalendar(snapshot, this.#locale) : null;
  });

  constructor() {
    afterNextRender((): void => this.#ready.set(true));
  }

  protected moveDay(event: KeyboardEvent, index: number): void {
    const offset = Object.hasOwn(DAY_KEY_OFFSETS, event.key) ? DAY_KEY_OFFSETS[event.key] : undefined;

    if (offset === undefined) {
      return;
    }

    event.preventDefault();
    this.dayButtons()[index + offset]?.nativeElement.focus();
  }
}
