import { Component } from '@angular/core';

import { ExperienceCard } from '@shared/components/experience-card/experience-card';
import { EXPERIENCES } from '@shared/data/portfolio.data';
import { ScrollReveal } from '@shared/directives/scroll-reveal/scroll-reveal';

import { CareerPath } from './career-path/career-path';

@Component({
  selector: 'app-experience',
  imports: [ExperienceCard, ScrollReveal, CareerPath],
  templateUrl: './experience.html',
  styleUrl: './experience.scss',
})
export class Experience {
  readonly experiences = EXPERIENCES;
}
