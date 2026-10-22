import { Component } from '@angular/core';

import { CREDENTIALS } from '@shared/data/portfolio.data';
import { ScrollReveal } from '@shared/directives/scroll-reveal/scroll-reveal';

import { Pipeline } from './pipeline/pipeline';

@Component({ selector: 'app-about', imports: [ScrollReveal, Pipeline], templateUrl: './about.html', styleUrl: './about.scss' })
export class About {
  readonly credentials = CREDENTIALS;
}
