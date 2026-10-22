import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, ElementRef, afterNextRender, inject } from '@angular/core';

import { prefersReducedMotion, supportsHover } from '@shared/utils/motion';

import { CURSOR_EASE, CURSOR_INDICES, CURSOR_ON_CLASS, CURSOR_REST_PX } from './cursor.constant';

/**
 * A comet trail that follows the pointer across the whole page.
 *
 * The head chases the cursor, each circle behind it chases the one ahead, and every circle is a
 * little smaller than its predecessor — so the tail stretches on a flick and collapses into a
 * single dot at rest, out of the arithmetic alone. Nothing keeps a history of where the pointer
 * has been.
 *
 * The trail is painted white under `mix-blend-mode: difference` (see the stylesheet), which is
 * what makes it worth having on this palette: over the near-black page it simply reads white, and
 * it inverts only where the page is bright — the amber call to action, the green figures in the
 * stats, the avatar, the screenshots. The effect turns itself on exactly at the accents.
 *
 * The system cursor stays: the trail is an addition, not a replacement, so a link still shows the
 * hand that says it is a link.
 *
 * The loop sleeps as soon as the chain has caught up and wakes on the next move, so a still
 * pointer costs nothing. Positions are written straight to `style.translate` and never through a
 * signal — this application is zoneless, and sixty change-detection passes a second to move seven
 * dots would be sixty too many.
 */
@Component({ selector: 'app-cursor', templateUrl: './cursor.html', styleUrl: './cursor.scss' })
export class Cursor {
  readonly #host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly #document = inject(DOCUMENT);
  readonly #destroyRef = inject(DestroyRef);

  readonly indices = CURSOR_INDICES;

  /** The pointer followed by one point per circle, each chasing the one before; empty while asleep. */
  #chain: { x: number; y: number }[] = [];
  #frame: number | null = null;

  constructor() {
    afterNextRender(() => this.#bind());
  }

  #bind(): void {
    if (prefersReducedMotion() || !supportsHover()) {
      return;
    }

    const dots = [...this.#host.nativeElement.querySelectorAll<HTMLElement>('.cursor__dot')];
    const root = this.#document.documentElement;
    const move = (event: PointerEvent): void => this.#onMove(event, dots);
    const leave = (): void => this.#onLeave();

    root.addEventListener('pointermove', move, { passive: true });
    root.addEventListener('pointerleave', leave, { passive: true });

    this.#destroyRef.onDestroy(() => {
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerleave', leave);
      this.#cancel();
    });
  }

  /**
   * The first move is a teleport, not a journey: the chain does not exist until then, and easing it
   * in from anywhere would draw a stroke the visitor never made.
   */
  #onMove(event: PointerEvent, dots: readonly HTMLElement[]): void {
    const pointer = { x: event.clientX, y: event.clientY };

    if (this.#chain.length) {
      this.#chain[0] = pointer;
    } else {
      this.#chain = [pointer, ...CURSOR_INDICES.map(() => ({ ...pointer }))];
      this.#host.nativeElement.classList.add(CURSOR_ON_CLASS);
    }

    this.#schedule(dots);
  }

  /** Pointer off the window — the trail goes with it rather than hanging in the last corner. */
  #onLeave(): void {
    this.#chain = [];
    this.#cancel();
    this.#host.nativeElement.classList.remove(CURSOR_ON_CLASS);
  }

  #schedule(dots: readonly HTMLElement[]): void {
    if (this.#frame === null) {
      this.#frame = requestAnimationFrame(() => this.#step(dots));
    }
  }

  #step(dots: readonly HTMLElement[]): void {
    this.#frame = null;

    let moving = false;

    dots.forEach((dot, index) => {
      const target = this.#chain[index];
      const point = this.#chain[index + 1];
      const dx = target.x - point.x;
      const dy = target.y - point.y;

      point.x += dx * CURSOR_EASE;
      point.y += dy * CURSOR_EASE;

      if (Math.abs(dx) > CURSOR_REST_PX || Math.abs(dy) > CURSOR_REST_PX) {
        moving = true;
      }

      dot.style.setProperty('translate', `${point.x.toFixed(1)}px ${point.y.toFixed(1)}px`);
    });

    if (moving) {
      this.#schedule(dots);
    }
  }

  #cancel(): void {
    if (this.#frame !== null) {
      cancelAnimationFrame(this.#frame);
      this.#frame = null;
    }
  }
}
