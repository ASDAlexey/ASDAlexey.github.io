import cyrillicConstants from '../cyrillic.constants.cjs';

const { CYRILLIC_LITERAL_MESSAGE } = cyrillicConstants;

export function createCyrillicLiteralExceptionConfig(config, exception) {
  const restrictedSyntaxWithCyrillic = config
    .map((configItem) => configItem.rules?.['no-restricted-syntax'])
    .find(
      (rule) =>
        Array.isArray(rule) &&
        rule.some((restriction) => typeof restriction === 'object' && restriction.message === CYRILLIC_LITERAL_MESSAGE),
    );
  const restrictedSyntax = restrictedSyntaxWithCyrillic?.map((restriction) =>
    typeof restriction === 'object' && restriction.message === CYRILLIC_LITERAL_MESSAGE ?
      { ...restriction, selector: `${restriction.selector}${exception.selectors.map((selector) => `:not(${selector})`).join('')}` }
    : restriction,
  );

  return { files: exception.files, rules: { 'no-restricted-syntax': restrictedSyntax } };
}
