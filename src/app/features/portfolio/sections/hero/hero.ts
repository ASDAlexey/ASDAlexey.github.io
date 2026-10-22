import { Component } from '@angular/core';

import { Icon } from '@shared/components/icon/icon';
import { StatCard } from '@shared/components/stat-card/stat-card';
import { PLATFORMS, PROFILE, STATS } from '@shared/data/portfolio.data';
import { LetterReveal } from '@shared/directives/letter-reveal/letter-reveal';
import { PointerTrack } from '@shared/directives/pointer-track/pointer-track';
import { ScrollReveal } from '@shared/directives/scroll-reveal/scroll-reveal';

import { AskAi } from './ask-ai/ask-ai';
import { RouteMap } from './route-map/route-map';
import { HeroShowcase } from './showcase/showcase';

@Component({
  selector: 'app-hero',
  imports: [AskAi, Icon, StatCard, HeroShowcase, ScrollReveal, PointerTrack, LetterReveal, RouteMap],
  templateUrl: './hero.html',
  styleUrl: './hero.scss',
})
export class Hero {
  readonly profile = PROFILE;
  readonly platforms = PLATFORMS;
  readonly stats = STATS;
}
