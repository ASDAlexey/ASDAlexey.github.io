import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, afterNextRender, computed, inject, signal } from '@angular/core';

import { prefersReducedMotion } from '@shared/utils/motion';

import { KONAMI_LINE_MS, KONAMI_OUTPUT, KONAMI_SEQUENCE } from './konami.constant';

/**
 * Easter egg: the Konami code opens a terminal that types out a `whoami`.
 *
 * Deliberately undiscoverable by mouse — it is a wink at the visitors most
 * likely to try it. Nothing is rendered until the sequence lands, so it costs a
 * single keydown listener and no markup.
 *
 * Under reduced motion the output appears at once instead of typing itself out;
 * the egg still hatches, it just skips the theatre.
 */
@Component({ selector: 'app-konami', templateUrl: './konami.html', styleUrl: './konami.scss' })
export class Konami {
  readonly #document = inject(DOCUMENT);
  readonly #destroyRef = inject(DestroyRef);

  readonly #printed = signal(0);

  readonly open = signal(false);

  /** Lines revealed so far — the terminal types itself out one line per tick. */
  readonly lines = computed(() => KONAMI_OUTPUT.slice(0, this.#printed()));

  /** The last keys pressed, oldest first, one slot per key of the sequence; unused slots stay empty. */
  #recent = this.#emptyWindow();

  #timer?: ReturnType<typeof setInterval>;

  constructor() {
    afterNextRender(() => this.#listen());
  }

  close(): void {
    this.#stopPrinting();
    this.open.set(false);
  }

  #listen(): void {
    const onKey = (event: KeyboardEvent): void => this.#onKey(event);

    this.#document.addEventListener('keydown', onKey);
    this.#destroyRef.onDestroy(() => {
      this.#document.removeEventListener('keydown', onKey);
      this.#stopPrinting();
    });
  }

  #onKey(event: KeyboardEvent): void {
    if (this.open()) {
      if (event.key === 'Escape') {
        this.close();
      }

      return;
    }

    this.#recent = [...this.#recent.slice(1), event.key.toLowerCase()];

    if (this.#recent.every((key, index) => key === KONAMI_SEQUENCE[index])) {
      this.#recent = this.#emptyWindow();
      this.#hatch();
    }
  }

  #emptyWindow(): (string | undefined)[] {
    return Array.from<string | undefined>({ length: KONAMI_SEQUENCE.length });
  }

  #hatch(): void {
    this.open.set(true);

    if (prefersReducedMotion()) {
      this.#printed.set(KONAMI_OUTPUT.length);

      return;
    }

    this.#printed.set(0);
    this.#timer = setInterval(() => {
      this.#printed.update((count) => count + 1);

      if (this.#printed() >= KONAMI_OUTPUT.length) {
        this.#stopPrinting();
      }
    }, KONAMI_LINE_MS);
  }

  #stopPrinting(): void {
    clearInterval(this.#timer);
    this.#timer = undefined;
  }
}
