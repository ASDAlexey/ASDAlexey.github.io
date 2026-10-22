import { commands } from './commands.js';
import { parseArgs } from './options.js';
import { isHelpRequest, usage } from './usage.js';

export async function runCli(args = process.argv.slice(2)) {
  const commandName = args[0];
  const commandArgs = args.slice(1);
  const separator = commandArgs.indexOf('--');
  const ownArgs = separator === -1 ? commandArgs : commandArgs.slice(0, separator);
  const passthrough = separator === -1 ? [] : commandArgs.slice(separator + 1);
  const command = commands[commandName];

  if (isHelpRequest([commandName])) {
    console.info(usage());
    return 0;
  }

  if (!command) {
    console.error(usage());
    return 2;
  }

  // A help flag after `--` belongs to the wrapped tool, so only the command's own arguments are checked.
  if (isHelpRequest(ownArgs)) {
    console.info(usage(commandName));
    return 0;
  }

  return Number(await command({ ...parseArgs(ownArgs), passthrough })) || 0;
}
