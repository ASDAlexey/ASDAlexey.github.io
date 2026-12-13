import { Component, signal } from '@angular/core';

import { ProjectCard } from '@shared/components/project-card/project-card';
import { PROFILE, PROJECTS } from '@shared/data/portfolio.data';
import { ScrollReveal } from '@shared/directives/scroll-reveal/scroll-reveal';

import { DevKitCase } from './dev-kit-case/dev-kit-case';
import { GithubActivity } from './github-activity/github-activity';

@Component({
  selector: 'app-projects',
  imports: [DevKitCase, GithubActivity, ProjectCard, ScrollReveal],
  templateUrl: './projects.html',
  styleUrl: './projects.scss',
})
export class Projects {
  readonly projects = PROJECTS;
  protected readonly githubUrl = signal(PROFILE.github).asReadonly();
}
