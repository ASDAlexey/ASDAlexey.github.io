export default {
  attributeGroups: ['^#', '$ANGULAR_STRUCTURAL_DIRECTIVE', '$DEFAULT', '$ANGULAR_INPUT', '$ANGULAR_TWO_WAY_BINDING', '$ANGULAR_OUTPUT'],
  attributeSort: 'ASC',
  bracketSpacing: true,
  cssDeclarationSorterOrder: 'smacss',
  importOrder: ['^@app/(.*)$', '^@core/(.*)$', '^@shared/(.*)$', '^[./]', '^[../]'],
  importOrderParserPlugins: ['typescript', 'decorators-legacy'],
  importOrderSeparation: true,
  importOrderSortSpecifiers: true,
  // A side-effect import may depend on what loaded before it, so it keeps its place.
  importOrderSideEffects: false,
  plugins: [
    'prettier-plugin-organize-attributes',
    'prettier-plugin-css-order',
    '@trivago/prettier-plugin-sort-imports',
    'prettier-plugin-sort-json',
    '@prettier/plugin-oxc',
  ],
  printWidth: 140,
  semi: true,
  singleQuote: true,
  tabWidth: 2,
  useTabs: false,
  // The typescript parser, not oxc, runs the import-sorting plugin; templates need the angular parser.
  overrides: [
    { files: '**/*.ts', options: { parser: 'typescript' } },
    { files: '**/*.html', options: { parser: 'angular' } },
  ],
  objectWrap: 'collapse',
  experimentalTernaries: true,
};
