import stylelint from 'stylelint';

export const ruleName = 'custom/no-disable-comments';
export const messages = stylelint.utils.ruleMessages(ruleName, {
  rejected: 'stylelint-disable comments are not allowed: fix the code instead.',
});

// Paired with `ignoreDisables: true`, which already makes such a comment inert; this rule makes it visible.
export default stylelint.createPlugin(ruleName, () => (root, result) => {
  root.walkComments((comment) => {
    if (/^\s*stylelint-disable/.test(comment.text)) {
      stylelint.utils.report({ message: messages.rejected, node: comment, result, ruleName });
    }
  });
});
