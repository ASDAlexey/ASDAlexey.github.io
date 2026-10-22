import { describe, expect, it } from 'vitest';
import { createAutoMock } from 'vitest-auto-spy';
import { type ShallowRender, renderShallow } from 'vitest-auto-spy/angular';
import { provideDocumentDouble } from 'vitest-auto-spy/angular/doubles';
import { advanceTimers, setupFakeTimers } from 'vitest-auto-spy/setup';

import { AskAi } from './ask-ai';
import { ASK_AI_PROMPT, COPIED_RESET_MS } from './ask-ai.constant';

const renderWithClipboard = (clipboard: Clipboard): ShallowRender<AskAi> =>
  renderShallow(AskAi, { providers: [provideDocumentDouble({ defaultView: { navigator: { clipboard } } })] });

describe(AskAi, () => {
  setupFakeTimers();

  it('drops the pending reset once the component is destroyed', async () => {
    const clipboard = createAutoMock<Clipboard>();
    const { fixture, component } = renderWithClipboard(clipboard);

    clipboard.writeText.resolveWith(undefined);
    component.copyPrompt();
    await advanceTimers();
    fixture.destroy();
    await advanceTimers(COPIED_RESET_MS);

    expect(component.copied).toHaveSignalValue(true);
  });

  it('copies the prompt and resets the confirmation after a delay, restarted by a second copy', async () => {
    const clipboard = createAutoMock<Clipboard>();
    const { component } = renderWithClipboard(clipboard);

    clipboard.writeText.resolveWith(undefined);
    component.copyPrompt();
    await advanceTimers(COPIED_RESET_MS - 1);

    expect(clipboard.writeText).toHaveBeenCalledExactlyOnceWith(ASK_AI_PROMPT);
    expect(component.copied).toHaveSignalValue(true);

    component.copyPrompt();
    await advanceTimers(COPIED_RESET_MS - 1);

    expect(component.copied).toHaveSignalValue(true);

    await advanceTimers(1);

    expect(component.copied).toHaveSignalValue(false);
  });

  it('stays unconfirmed when the browser refuses the write or answers only after the component is destroyed', async () => {
    const clipboard = createAutoMock<Clipboard>();
    const { fixture, component } = renderWithClipboard(clipboard);

    clipboard.writeText.rejectWith(new Error('denied'));
    component.copyPrompt();
    await advanceTimers();

    expect(component.copied).toHaveSignalValue(false);

    clipboard.writeText.resolveWith(undefined);
    component.copyPrompt();
    fixture.destroy();
    await advanceTimers();

    expect(component.copied).toHaveSignalValue(false);
  });

  it('does nothing without a window to reach the clipboard through', () => {
    const { component } = renderShallow(AskAi, { providers: [provideDocumentDouble({ defaultView: null })] });

    component.copyPrompt();

    expect(component.copied).toHaveSignalValue(false);
  });
});
