import { Component } from '@angular/core';

import { ProjectCard } from '@shared/components/project-card/project-card';
import { PROJECTS } from '@shared/data/portfolio.data';
import { ScrollReveal } from '@shared/directives/scroll-reveal/scroll-reveal';

@Component({ selector: 'app-projects', imports: [ProjectCard, ScrollReveal], templateUrl: './projects.html', styleUrl: './projects.scss' })
export class Projects {
  readonly projects = PROJECTS;
}
