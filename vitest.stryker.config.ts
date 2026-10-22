import { createStrykerVitestConfig } from './tools/tooling/stryker/vitest-config.js';
import runnerConfig from './vitest.config';

export default createStrykerVitestConfig(runnerConfig);
