import { describe, expect, it } from 'vitest';
import { renderShallow } from 'vitest-auto-spy/angular';

import { Icon } from './icon';

describe(Icon, () => {
  it('defaults the size to 20 px', () => {
    const { component } = renderShallow(Icon, { inputs: { name: 'github' } });

    expect(component.name).toHaveSignalValue('github');
    expect(component.size).toHaveSignalValue(20);
  });
});
