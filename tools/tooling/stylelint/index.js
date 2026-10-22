import noDisableComments from './no-disable-comments.js';
import noM3Mixins from './no-m3-mixins.js';

export default {
  customSyntax: 'postcss-scss',
  ignoreDisables: true,
  extends: ['stylelint-config-standard'],
  plugins: ['stylelint-scss', noM3Mixins, noDisableComments],
  rules: {
    'at-rule-no-unknown': null,
    // css-tree knows the native CSS @mixin/@function grammar and rejects SCSS preludes.
    'at-rule-prelude-no-invalid': [true, { ignoreAtRules: ['media', 'mixin', 'function'] }],
    'scss/at-rule-no-unknown': true,
    'import-notation': null,
    'color-function-notation': null,
    'alpha-value-notation': 'number',
    'color-no-hex': true,
    'color-named': 'never',
    'property-no-vendor-prefix': true,
    'selector-class-pattern': null,
    'custom-property-pattern': ['^([a-zA-Z][a-zA-Z0-9]*)(-[a-zA-Z0-9]+)*$', { message: 'Expected custom property name to be kebab-case' }],
    'no-descending-specificity': null,
    'declaration-block-no-redundant-longhand-properties': null,
    'selector-type-no-unknown': [true, { ignoreTypes: ['router-outlet', '/^app-/'] }],
    'selector-pseudo-class-no-unknown': [true, { ignorePseudoClasses: ['host', 'host-context'] }],
    'property-disallowed-list': ['font-style', 'font-weight', 'font-size', 'line-height', 'letter-spacing'],
    'custom/no-m3-mixins': [true],
    'custom/no-disable-comments': [true],
    'nesting-selector-no-missing-scoping-root': null,
    'selector-pseudo-element-disallowed-list': ['ng-deep'],
    // A data-testid is a contract with end-to-end tests; styling by it makes renaming the locator break layout.
    'selector-disallowed-list': [['/\\[data-testid/'], { message: 'data-testid is a test locator, not a style selector. Use a class.' }],
  },
};
