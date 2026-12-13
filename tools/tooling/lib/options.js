export function parseArgs(args) {
  const positionals = [];
  const options = {};

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];

    if (!argument.startsWith('--')) {
      positionals.push(argument);
      continue;
    }

    const equalsIndex = argument.indexOf('=');
    const key = argument.slice(2, equalsIndex === -1 ? undefined : equalsIndex);
    let value = true;

    if (equalsIndex !== -1) {
      value = argument.slice(equalsIndex + 1);
    } else if (key !== 'fix' && args[index + 1] && !args[index + 1].startsWith('--')) {
      value = args[index + 1];
      index += 1;
    }

    if (key in options) {
      options[key] = Array.isArray(options[key]) ? [...options[key], value] : [options[key], value];
    } else {
      options[key] = value;
    }
  }

  return { positionals, options };
}

export function optionList(options, key) {
  const value = options[key];
  if (value === undefined || value === false) return [];
  const values = Array.isArray(value) ? value : [value];
  return values.flatMap((item) => String(item).split(',')).filter(Boolean);
}

export function optionString(options, key, fallback) {
  const value = options[key];
  if (value === undefined || value === true || value === false) return fallback;
  return String(Array.isArray(value) ? value.at(-1) : value);
}

export function optionsToArgs(options) {
  return Object.entries(options).flatMap(([key, value]) => {
    const values = Array.isArray(value) ? value : [value];

    return values.flatMap((item) => (item === true ? [`--${key}`] : [`--${key}`, String(item)]));
  });
}
