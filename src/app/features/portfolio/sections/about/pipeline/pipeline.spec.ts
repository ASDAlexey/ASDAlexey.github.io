import { describe, expect, it } from 'vitest';
import { renderShallow } from 'vitest-auto-spy/angular';

import { Pipeline } from './pipeline';
import { PIPELINE_STAGES } from './pipeline.constant';

describe(Pipeline, () => {
  it('exposes the pipeline stages to the template', () => {
    expect(renderShallow(Pipeline).component.stages).toBe(PIPELINE_STAGES);
  });
});
