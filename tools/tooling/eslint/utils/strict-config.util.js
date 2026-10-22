import { resolve } from 'node:path';
import { minimatch } from 'minimatch';

// Representative application files: a pattern that matches one of them takes real code out of lint.
const SOURCE_PROBES = [
  'src/main.ts',
  'src/app/app.component.ts',
  'src/app/app.component.html',
  'src/app/app.component.spec.ts',
  'src/app/app.mock.ts',
  'src/app/utils/app.util.ts',
  'src/app/utils/spec-utils/render.util.ts',
  'src/vitest.setup.ts',
  'src/test-providers.ts',
];
// Specs and mocks outside src/ get the spec bar too, so an override there must not replace it either.
const RULE_PROBES = [...SOURCE_PROBES, 'app.spec.ts', 'e2e/app.spec.ts', 'tools/app.spec.ts', 'test/app.mock.ts'];
const NOT_OWN_CODE = /(^|\/)(generated[^/]*|vendor|assets)(\/|$)|\.generated\.ts$/;
const LOOSE_SEVERITIES = new Set(['off', 'warn', 0, 1]);

// A function `files` entry (e.g. from a plugin preset) is treated as an absolute-path predicate.
const globMatches = (file, glob) => (typeof glob === 'function' ? glob(resolve(file)) : minimatch(file, glob, { dot: true }));

function appliesTo(config, file) {
  const files = (config.files ?? ['**/*']).flat();
  const ignores = config.ignores ?? [];
  return files.some((glob) => globMatches(file, glob)) && !ignores.some((glob) => globMatches(file, glob));
}

export function assertNoSourceIgnores(ignores) {
  const offending = ignores.filter(
    (pattern) =>
      !NOT_OWN_CODE.test(pattern) &&
      (/^(\.\/)?src\//.test(pattern) || SOURCE_PROBES.some((probe) => minimatch(probe, pattern, { dot: true }))),
  );

  if (offending.length) {
    throw new Error(
      `createEslintConfig: ignores may only exclude generated, vendor and assets code, not application sources: ${offending.join(', ')}`,
    );
  }
}

// A consumer may add rules but never loosen the preset: a rule turned off or to warn, or a preset
// rule redeclared for files the preset already covers with it, is refused.
export function assertNoLoosening(presetConfig, overrides) {
  const problems = overrides.flatMap((override) =>
    Object.entries(override.rules ?? {}).flatMap(([rule, entry]) => {
      const severity = Array.isArray(entry) ? entry[0] : entry;

      if (LOOSE_SEVERITIES.has(severity)) {
        return [`${rule} set to ${severity}`];
      }

      const clash = RULE_PROBES.find(
        (probe) =>
          appliesTo(override, probe) && presetConfig.some((config) => config.rules?.[rule] !== undefined && appliesTo(config, probe)),
      );

      return clash ? [`${rule} replaces the preset rule for files like ${clash}`] : [];
    }),
  );

  if (problems.length) {
    throw new Error(`createEslintConfig: projectOverrides may only add rules, never loosen the preset: ${problems.join('; ')}`);
  }
}
