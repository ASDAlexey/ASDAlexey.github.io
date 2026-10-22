import 'vitest-auto-spy/rxjs';

import { registerDirectiveMatchers, registerSignalMatchers } from 'vitest-auto-spy/angular/matchers';
import { setupAutoSpy } from 'vitest-auto-spy/setup';

setupAutoSpy({ preset: 'strict', onStrayTimers: 'throw', restoreMocks: true, strayListeners: true, restoreGlobals: true });
registerSignalMatchers();
registerDirectiveMatchers();
