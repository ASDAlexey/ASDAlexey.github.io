import { type Mock, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Spy, injectSpy, mockValueProp, provideAutoSpy, renderShallow } from 'vitest-auto-spy/angular';

import { type GallerySlide, type Project } from '@core/models/portfolio.interface';
import { ProjectGalleryService } from '@core/services/project-gallery.service';

import { GalleryLightbox } from '@shared/components/gallery-lightbox/gallery-lightbox';

import { ProjectCard } from './project-card';
import { DESK_SLIDE, NO_ALT, NO_MEDIA, PHONE_SLIDE, SQUARE_SLIDE, VECTOR_SLIDE, WITH_COVER, WITH_LINKS } from './project-card.mock';

describe(ProjectCard, () => {
  let gallery: Spy<ProjectGalleryService>;
  let openLightbox: Mock<(this: GalleryLightbox) => void>;

  const render = (project: Project, slides: readonly GallerySlide[]): ProjectCard => {
    const { component } = renderShallow(ProjectCard, { providers: [provideAutoSpy(ProjectGalleryService)], inputs: { project } });

    gallery = injectSpy(ProjectGalleryService);
    gallery.slides.mockReturnValue(slides);

    return component;
  };

  const openedLightboxes = (): { slides: readonly GallerySlide[]; alt: string }[] =>
    openLightbox.mock.contexts.map((lightbox) => ({ slides: lightbox.slides(), alt: lightbox.alt() }));

  beforeEach(() => {
    openLightbox = vi.fn<(this: GalleryLightbox) => void>();
    mockValueProp(GalleryLightbox.prototype, 'open', openLightbox);
  });

  it("picks the shot named by cover from the project's gallery", () => {
    expect(render(WITH_COVER, [DESK_SLIDE, PHONE_SLIDE]).cover()).toBe(PHONE_SLIDE);
    expect(gallery.slides).toHaveBeenCalledExactlyOnceWith('sportdiary');
  });

  it.each([
    { shape: 'a phone shot', project: NO_ALT, slides: [PHONE_SLIDE], portrait: true },
    { shape: 'a square shot', project: NO_ALT, slides: [SQUARE_SLIDE], portrait: false },
    { shape: 'a project without media', project: NO_MEDIA, slides: [], portrait: false },
  ])('sets portrait to $portrait for $shape', ({ project, slides, portrait }) => {
    expect(render(project, slides).portrait).toHaveSignalValue(portrait);
  });

  it('builds the lightbox on the first open and reuses it after', async () => {
    const card = render(WITH_LINKS, [VECTOR_SLIDE]);

    await card.openGallery();
    await card.openGallery();

    expect(openedLightboxes()).toStrictEqual([
      { slides: [VECTOR_SLIDE], alt: 'one API, three runtimes diagram' },
      { slides: [VECTOR_SLIDE], alt: 'one API, three runtimes diagram' },
    ]);
    expect(openLightbox.mock.contexts[1]).toBe(openLightbox.mock.contexts[0]);
  });

  it('opens the lightbox with an empty caption when the project has no alt text', async () => {
    await render(NO_ALT, [DESK_SLIDE, PHONE_SLIDE]).openGallery();

    expect(openedLightboxes()).toStrictEqual([{ slides: [DESK_SLIDE, PHONE_SLIDE], alt: '' }]);
  });
});
