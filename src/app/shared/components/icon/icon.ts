import { Component, input } from '@angular/core';

import { type SocialIcon } from '@core/models/portfolio.interface';

@Component({ selector: 'app-icon', templateUrl: './icon.html', styleUrl: './icon.scss' })
export class Icon {
  readonly name = input.required<SocialIcon>();
  readonly size = input(20);
}
