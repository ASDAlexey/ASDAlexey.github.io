import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { inputBinding } from '@angular/core';
import { type ComponentFixture, DeferBlockBehavior, DeferBlockState, TestBed } from '@angular/core/testing';
import { MatTooltipHarness } from '@angular/material/tooltip/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { spyOnGlobal } from 'vitest-auto-spy';
import { hostElement, queryElement } from 'vitest-auto-spy/angular';

import { GithubActivity } from './github-activity';
import { GITHUB_ACTIVITY_URL } from './github-activity.constant';
import { exampleSnapshot } from './github-activity.mock';

let fetchSnapshot: ReturnType<typeof spyOnGlobal<'fetch'>>;

function createActivity(): ComponentFixture<GithubActivity> {
  return TestBed.createComponent(GithubActivity, { bindings: [inputBinding('githubUrl', () => 'https://github.com/octocat')] });
}

async function renderCalendar(): Promise<ComponentFixture<GithubActivity>> {
  fetchSnapshot.mockResolvedValue(Response.json(exampleSnapshot()));
  const fixture = createActivity();
  fixture.detectChanges();
  await fixture.whenStable();

  const calendar = (await fixture.getDeferBlocks()).at(0);

  if (!calendar) {
    throw new Error('Expected the contribution calendar defer block after loading the snapshot');
  }

  await calendar.render(DeferBlockState.Complete);
  return fixture;
}

describe(GithubActivity, () => {
  beforeEach(() => {
    fetchSnapshot = spyOnGlobal('fetch');
    TestBed.configureTestingModule({ imports: [GithubActivity], animationsEnabled: false, deferBlockBehavior: DeferBlockBehavior.Manual });
  });

  it('loads one snapshot after rendering and exposes the reported total', async () => {
    fetchSnapshot.mockResolvedValue(Response.json(exampleSnapshot()));
    const fixture = createActivity();
    const component = fixture.componentInstance;

    expect(fetchSnapshot).not.toHaveBeenCalled();

    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.snapshot()?.total).toBe(1234);

    await fixture.whenStable();

    expect(fetchSnapshot).toHaveBeenCalledExactlyOnceWith(GITHUB_ACTIVITY_URL, expect.objectContaining({ cache: 'no-cache' }));
  });

  it('displays and dismisses the Material tooltip for the hovered day', async () => {
    const fixture = await renderCalendar();

    const loader = TestbedHarnessEnvironment.loader(fixture);
    const tooltip = await loader.getHarness(MatTooltipHarness.with({ selector: 'button[data-level="4"]' }));
    await tooltip.show();

    await expect(tooltip.getTooltipText()).resolves.toBe('Jan 1, 2025 · Contributions: 1,234');

    await tooltip.hide();

    await expect(tooltip.isOpen()).resolves.toBe(false);
  });

  it('opens the Material tooltip when the user activates a day', async () => {
    const fixture = await renderCalendar();

    const day = queryElement(fixture, 'button[data-level="4"]', HTMLButtonElement);
    const tooltip = await TestbedHarnessEnvironment.loader(fixture).getHarness(
      MatTooltipHarness.with({ selector: 'button[data-level="4"]' }),
    );
    day.click();

    await expect(tooltip.getTooltipText()).resolves.toBe('Jan 1, 2025 · Contributions: 1,234');
  });

  it('moves keyboard focus to the previous day without adding extra tab stops', async () => {
    const fixture = await renderCalendar();

    const host = hostElement(fixture);
    const last = queryElement(fixture, 'button[tabindex="0"]', HTMLButtonElement);
    const arrow = new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true });
    last.focus();
    last.dispatchEvent(arrow);
    await fixture.whenStable();

    expect(arrow.defaultPrevented).toBe(true);
    expect(host.ownerDocument.activeElement?.getAttribute('aria-label')).toBe('Dec 30, 2025 · Contributions: 0');
    expect(host.querySelectorAll('button[tabindex="0"]')).toHaveLength(1);
  });

  it('keeps focus on the last day at the calendar edge and allows Tab to leave', async () => {
    const fixture = await renderCalendar();

    const last = queryElement(fixture, 'button[tabindex="0"]', HTMLButtonElement);
    const arrow = new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true });
    const tab = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    last.focus();
    last.dispatchEvent(arrow);
    last.dispatchEvent(tab);

    expect(last.ownerDocument.activeElement).toBe(last);
    expect(arrow.defaultPrevented).toBe(true);
    expect(tab.defaultPrevented).toBe(false);
  });

  it('exposes no activity data when the snapshot request fails', async () => {
    fetchSnapshot.mockResolvedValue(Response.json(exampleSnapshot(), { status: 503 }));
    const fixture = createActivity();
    const component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.snapshot).toHaveSignalValue(null);
  });
});
