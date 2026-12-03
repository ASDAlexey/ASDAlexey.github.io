import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';

import { ASK_AI_PROMPT, ASK_AI_QUESTIONS, COPIED_RESET_MS, LLMS_INDEX_URL, LLMS_PROFILE_URL } from './ask-ai.constant';

// Deliberately rxjs-free: it is the only initial-bundle code that would pull rxjs into main.js.
@Component({ selector: 'app-ask-ai', templateUrl: './ask-ai.html', styleUrl: './ask-ai.scss' })
export class AskAi {
  readonly #document = inject(DOCUMENT);
  readonly #destroyRef = inject(DestroyRef);

  readonly copied = signal(false);
  readonly llmsUrl = LLMS_INDEX_URL;
  readonly profileUrl = LLMS_PROFILE_URL;
  readonly prompt = ASK_AI_PROMPT;
  readonly questions = ASK_AI_QUESTIONS;
  #resetTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.#destroyRef.onDestroy(() => clearTimeout(this.#resetTimer));
  }

  copyPrompt(): void {
    const clipboard = this.#document.defaultView?.navigator.clipboard;

    if (!clipboard) {
      return;
    }

    void clipboard.writeText(ASK_AI_PROMPT).then(
      () => this.#confirm(),
      () => undefined,
    );
  }

  #confirm(): void {
    if (this.#destroyRef.destroyed) {
      return;
    }

    this.copied.set(true);
    clearTimeout(this.#resetTimer);
    this.#resetTimer = setTimeout(() => this.copied.set(false), COPIED_RESET_MS);
  }
}
