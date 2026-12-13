import { spawn } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import ts from 'typescript';
import { optionString } from './options.js';
import { resolvePackageFile } from './process.js';
import { detectCpuCount, detectMemoryLimit } from './resources.js';

const BUILD_OVERHEAD_MB = 1024;
const ANGULAR_MAX_BUILD_WORKERS = 4;
const TYPE_CHECK_MIN_HEAP_MB = 2048;
const TYPE_CHECK_MAX_HEAP_MB = 8192;
const MEMORY_TRACE_STEP_MB = 512;

// Every Angular build worker holds a heap the size of the main one, so the worker count is what
// keeps the build inside the container; the type check then runs beside it only when memory is left.
export function planTestRun({ env = process.env, cpus = detectCpuCount(), memoryBytes = detectMemoryLimit() } = {}) {
  const processes = Math.max(1, Number(env.SPECS_PROCESSES) || 1);
  const nodeOptions = env.NODE_OPTIONS ?? '';
  const pinnedHeapMb = Number(/--max-old-space-size[= ](\d+)/.exec(nodeOptions)?.[1]);
  const mainHeapMb = Math.max(1024, pinnedHeapMb || Number(env.SPECS_MAIN_HEAP_MB) || 2048);
  const memoryMb = Math.floor(memoryBytes / 1024 ** 2);
  const buildWorkers = Math.max(
    1,
    Math.min(ANGULAR_MAX_BUILD_WORKERS, cpus, Math.floor((Math.floor(memoryMb / processes) - BUILD_OVERHEAD_MB) / mainHeapMb) - 1),
  );
  const headroomMb = memoryMb - processes * (1 + buildWorkers) * mainHeapMb - BUILD_OVERHEAD_MB;
  const pinnedTypeCheckHeapMb = Number(env.SPECS_TYPE_CHECK_HEAP_MB);
  const typeCheckHeapMb = pinnedTypeCheckHeapMb || Math.min(TYPE_CHECK_MAX_HEAP_MB, Math.max(TYPE_CHECK_MIN_HEAP_MB, headroomMb));
  const parallelTypeCheck =
    env.NG_BUILD_TYPE_CHECK === undefined &&
    (env.SPECS_TYPE_CHECK === 'parallel' ||
      (env.SPECS_TYPE_CHECK !== 'build' && cpus >= 4 && headroomMb >= (pinnedTypeCheckHeapMb || TYPE_CHECK_MIN_HEAP_MB)));

  return {
    processes,
    mainHeapMb,
    buildWorkers,
    parallelTypeCheck,
    typeCheckHeapMb,
    env: {
      ...env,
      SPECS_MAIN_HEAP_MB: String(mainHeapMb),
      NG_BUILD_MAX_WORKERS: env.NG_BUILD_MAX_WORKERS ?? String(buildWorkers),
      ...(parallelTypeCheck ? { NG_BUILD_TYPE_CHECK: '0' } : {}),
      NODE_OPTIONS: nodeOptions.includes('--max-old-space-size') ? nodeOptions : `${nodeOptions} --max-old-space-size=${mainHeapMb}`.trim(),
    },
  };
}

function traceContainerMemory() {
  const usageFile = ['/sys/fs/cgroup/memory.current', '/sys/fs/cgroup/memory/memory.usage_in_bytes'].find((path) => existsSync(path));
  if (!usageFile) return;

  const limitMb = Math.round(detectMemoryLimit() / 1024 ** 2);
  let reportedMb = 0;
  const timer = setInterval(() => {
    const usedMb = Math.round(Number(readFileSync(usageFile, 'utf8')) / 1024 ** 2);
    if (usedMb - reportedMb < MEMORY_TRACE_STEP_MB) return;
    reportedMb = usedMb;
    console.info(`[memory] ${usedMb} MB of ${limitMb} MB`);
  }, 1000);
  timer.unref();
}

function run(args, env, label) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { stdio: label ? ['ignore', 'pipe', 'pipe'] : 'inherit', env });

    if (label) {
      for (const stream of [child.stdout, child.stderr]) {
        let pending = '';
        stream.setEncoding('utf8');
        stream.on('data', (chunk) => {
          const lines = (pending + chunk).split('\n');
          pending = lines.pop() ?? '';
          process.stdout.write(lines.map((line) => `${label} ${line}\n`).join(''));
        });
        stream.on('end', () => pending && process.stdout.write(`${label} ${pending}\n`));
      }
    }

    child.on('close', (code, signal) => resolve(signal ? 1 : (code ?? 1)));
  });
}

function runTypeCheck(tsconfig, heapMb) {
  return new Promise((resolve) => {
    const ngc = resolvePackageFile('@angular/compiler-cli', 'bundles/src/bin/ngc.js');
    const child = spawn(process.execPath, [`--max-old-space-size=${heapMb}`, ngc, '-p', tsconfig, '--noEmit'], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const chunks = [];
    for (const stream of [child.stdout, child.stderr]) {
      stream.setEncoding('utf8');
      stream.on('data', (chunk) => chunks.push(chunk));
    }
    child.on('close', (code, signal) => {
      if (signal || code !== 0) process.stdout.write(`\n[type-check] ${tsconfig} failed\n${chunks.join('').trim()}\n`);
      resolve(signal ? 1 : (code ?? 1));
    });
  });
}

// `--include` is taken before `--` too: as an unhandled own option it was dropped and the whole suite ran.
export function resolveTestArgs(options, passthrough) {
  const ownIncludes = [options.include].flat().filter((value) => typeof value === 'string');
  const firstOption = passthrough.findIndex((arg) => arg.startsWith('-'));
  const positionalEnd = firstOption === -1 ? passthrough.length : firstOption;
  const ngArgs = [
    ...ownIncludes.map((glob) => `--include=${glob}`),
    ...passthrough.map((arg, index) => (index < positionalEnd && /\.(?:spec|test)\.ts$/.test(arg) ? `--include=${arg}` : arg)),
  ];
  const includes = ngArgs.flatMap((arg, index) =>
    arg.startsWith('--include=') ? [arg.slice('--include='.length)]
    : arg === '--include' && ngArgs[index + 1] ? [ngArgs[index + 1]]
    : [],
  );

  return { includes, ngArgs };
}

/**
 * `ng test` for the app: coverage always on in CI (and on `--coverage` locally), counted over the
 * sources rather than only what the specs import, split across SPECS_PROCESSES processes, with the
 * spec type check beside the build when the container has room for it.
 */
export async function runTests(options, passthrough) {
  const angularCli = resolvePackageFile('@angular/cli', 'bin/bootstrap.js');
  const specTsconfig = optionString(options, 'tsconfig', 'tsconfig.spec.json');
  const withCoverage = Boolean(process.env.CI) || options.coverage === true;
  const { includes, ngArgs } = resolveTestArgs(options, passthrough);
  const coverageArgs =
    withCoverage ? ['--coverage', `--coverage-include=${optionString(options, 'coverage-include', 'src/app/**/*.ts')}`]
    : includes.length > 0 && !ngArgs.some((arg) => /^--(?:no-)?coverage(?:=|$)/.test(arg)) ? ['--no-coverage']
    : [];
  let tsconfig = specTsconfig;

  // a scoped run type-checks only what it runs, or a single spec pays for the whole program;
  // the file is per process, so parallel `--include` runs in one checkout do not overwrite each other
  if (includes.length > 0 && !ngArgs.some((arg) => /^--ts-?[cC]onfig/.test(arg))) {
    // TypeScript's reader, not JSON.parse: a tsconfig may carry comments.
    const base = ts.readConfigFile(specTsconfig, ts.sys.readFile).config;
    const scoped = `tsconfig.vitest.scoped.${process.pid}.json`;
    writeFileSync(scoped, `${JSON.stringify({ ...base, include: [...includes, 'src/**/*.d.ts'] }, undefined, 2)}\n`);
    process.once('exit', () => rmSync(scoped, { force: true }));
    tsconfig = scoped;
  }

  const plan = planTestRun();
  const testArgs = [
    angularCli,
    'test',
    '--watch=false',
    ...coverageArgs,
    ...(tsconfig === specTsconfig ? [] : [`--ts-config=${tsconfig}`]),
    ...ngArgs,
  ];
  console.info(
    `[build] workers=${plan.env.NG_BUILD_MAX_WORKERS} mainHeap=${plan.mainHeapMb}MB typeCheck=${plan.parallelTypeCheck ? `parallel(${plan.typeCheckHeapMb}MB)` : 'build'} tsconfig=${tsconfig} processes=${plan.processes}`,
  );
  traceContainerMemory();

  const typeCheck = plan.parallelTypeCheck ? runTypeCheck(tsconfig, plan.typeCheckHeapMb) : Promise.resolve(0);

  if (plan.processes === 1) {
    const [tests, types] = await Promise.all([run(testArgs, plan.env), typeCheck]);
    return tests || types;
  }

  const jobIndex = Number(process.env.CI_NODE_INDEX) || 1;
  const jobTotal = Number(process.env.CI_NODE_TOTAL) || 1;
  const total = jobTotal * plan.processes;
  const codes = await Promise.all(
    Array.from({ length: plan.processes }, (_, slot) => {
      const shard = (jobIndex - 1) * plan.processes + slot + 1;
      const env = {
        ...plan.env,
        SPECS_PROCESSES: '1',
        CI_NODE_INDEX: String(shard),
        CI_NODE_TOTAL: String(total),
        SPECS_JUNIT_FILE: `junit-${shard}.xml`,
      };
      return run(testArgs, env, `[${shard}/${total}]`);
    }),
  );

  return codes.find((code) => code !== 0) ?? (await typeCheck);
}
