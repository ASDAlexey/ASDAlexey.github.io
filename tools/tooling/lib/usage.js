export const COMMAND_USAGE = {
  'type-check-specs': '[--project <tsconfig>]',
  'check-circular-dependencies': '[--source <dir>] [--tsconfig <tsconfig>]',
  'code-quality': '[--check] [--prettier-glob <glob>]... [--stylelint-glob <glob>] [--eslint-arg <arg>]...',
  test: '[--coverage] [--coverage-include <glob>] [--tsconfig <spec tsconfig>] [--include <glob>]... [-- ng test args]',
  mutation:
    '[--config <stryker.config.mjs>] [--scope <name|all>]... [--shard <k/n>] [--mutate <file>]... [--incremental] [--force] [--absolute-paths] [-- stryker args]',
  'mutation-survivors': '[--report <mutation.json>]... [--json] [--absolute-paths]',
  'merge-coverage': '[--dir <coverage dir>]',
  prettier: '[files...] [--glob <glob>]... [--check] [-- prettier args]',
  eslint: '[files...] [eslint options] [-- eslint args]',
  stylelint: '[files...] [--glob <glob>] [--fix] [-- stylelint args]',
  jscpd: '[--config <jscpd.json>] [paths...] [-- jscpd args]',
};

const HELP_FLAGS = new Set(['-h', '--help']);

export const isHelpRequest = (args) => args.some((argument) => HELP_FLAGS.has(argument));

export function usage(commandName) {
  if (commandName in COMMAND_USAGE) {
    return `Usage: tooling ${commandName} ${COMMAND_USAGE[commandName]}`;
  }

  const lines = Object.entries(COMMAND_USAGE).map(([name, synopsis]) => `  ${name} ${synopsis}`);

  return ['Usage: tooling <command> [options] [-- passthrough]', '', 'Commands:', ...lines].join('\n');
}
