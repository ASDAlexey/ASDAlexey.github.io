import { Component, computed, input } from '@angular/core';

import { type Experience } from '@core/models/portfolio.interface';

@Component({ selector: 'app-experience-card', templateUrl: './experience-card.html', styleUrl: './experience-card.scss' })
export class ExperienceCard {
  readonly experience = input.required<Experience>();

  readonly title = computed(() => {
    const exp = this.experience();

    return exp.company ? `${exp.role} · ${exp.company}` : exp.role;
  });
}
