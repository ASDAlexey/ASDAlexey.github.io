import { DOCUMENT } from '@angular/common';
import { ElementRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { type Mock, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Spy, asInstance, createAutoMock, narrow } from 'vitest-auto-spy';
import { mockReadonlyProp, mockValueProp, renderShallow } from 'vitest-auto-spy/angular';
import { provideDocumentDouble } from 'vitest-auto-spy/angular/doubles';

import { type Testimonial } from '@core/models/portfolio.interface';

import { TestimonialCard } from './testimonial-card';

const BASE: Testimonial = { quote: 'A great developer and team player.', author: 'Steve Cronan', title: 'Ex-CEO / CTO, The 5th Kind' };

const HREF = 'https://www.linkedin.com/in/stevecronan/';

describe(TestimonialCard, () => {
  let dialog: Spy<HTMLDialogElement>;
  let open: Mock<Window['open']>;

  const render = (testimonial: Testimonial): TestimonialCard => {
    const { component } = renderShallow(TestimonialCard, {
      providers: [provideDocumentDouble({ defaultView: {} })],
      inputs: { testimonial },
    });

    mockValueProp(narrow.defined(TestBed.inject(DOCUMENT).defaultView), 'open', open);
    mockReadonlyProp(component, 'dialog', signal(new ElementRef(asInstance(dialog))));

    return component;
  };

  beforeEach(() => {
    dialog = createAutoMock<HTMLDialogElement>();
    open = vi.fn<Window['open']>();
  });

  it("derives two capital initials from the first words of the author's name", () => {
    expect(render({ ...BASE, author: 'anna maria Lopez' }).initials).toHaveSignalValue('AM');
  });

  it('opens the confirmation dialog', () => {
    render({ ...BASE, href: HREF }).openConfirm();

    expect(dialog.showModal).toHaveBeenCalledExactlyOnceWith();
  });

  it('closes the dialog on cancel without navigating', () => {
    render({ ...BASE, href: HREF }).cancel();

    expect(dialog.close).toHaveBeenCalledExactlyOnceWith();
    expect(open).not.toHaveBeenCalled();
  });

  it('opens the profile in a new tab on confirm, then closes the dialog', () => {
    render({ ...BASE, href: HREF }).confirm();

    expect(open).toHaveBeenCalledExactlyOnceWith(HREF, '_blank', 'noopener,noreferrer');
    expect(dialog.close).toHaveBeenCalledExactlyOnceWith();
  });

  it('only closes the dialog on confirm when there is no href', () => {
    render(BASE).confirm();

    expect(open).not.toHaveBeenCalled();
    expect(dialog.close).toHaveBeenCalledExactlyOnceWith();
  });

  it('closes the dialog on confirm when there is no window', () => {
    const card = render({ ...BASE, href: HREF });
    mockValueProp(TestBed.inject(DOCUMENT), 'defaultView', null);
    card.confirm();

    expect(open).not.toHaveBeenCalled();
    expect(dialog.close).toHaveBeenCalledExactlyOnceWith();
  });

  it('ignores the dialog actions while no dialog is rendered', () => {
    const card = renderShallow(TestimonialCard, { inputs: { testimonial: BASE } }).component;

    expect(() => {
      card.openConfirm();
      card.cancel();
      card.confirm();
    }).not.toThrow();
  });
});
