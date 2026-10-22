import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);

export function resolvePackageBin(packageName, binName) {
  const packageJsonPath = require.resolve(`${packageName}/package.json`);
  const packageJson = require(packageJsonPath);
  const declaredBin = typeof packageJson.bin === 'string' ? packageJson.bin : packageJson.bin?.[binName];

  if (!declaredBin) {
    throw new Error(`Package ${packageName} does not declare bin ${binName}`);
  }

  return resolve(dirname(packageJsonPath), declaredBin);
}

export function resolvePackageFile(packageName, relativePath) {
  return resolve(dirname(require.resolve(`${packageName}/package.json`)), relativePath);
}

export function runNodeSync(executable, args, options = {}) {
  const result = spawnSync(process.execPath, [executable, ...args], { cwd: process.cwd(), stdio: 'inherit', ...options });

  if (result.error) throw result.error;
  return result.status ?? 1;
}

export function runNode(executable, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [executable, ...args], { cwd: process.cwd(), stdio: 'inherit', ...options });
    child.once('error', reject);
    child.once('exit', (code, signal) => resolve(signal ? 1 : (code ?? 1)));
  });
}

export function runNodeCaptured(executable, args, options = {}) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const child = spawn(process.execPath, [executable, ...args], { cwd: process.cwd(), stdio: ['inherit', 'pipe', 'pipe'], ...options });

    child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.stderr.on('data', (chunk) => chunks.push(chunk));
    child.once('error', reject);
    // close, not exit: by then stdout/stderr have been fully drained.
    child.once('close', (code, signal) => resolve({ status: signal ? 1 : (code ?? 1), output: Buffer.concat(chunks).toString('utf8') }));
  });
}

export async function runParallel(commands) {
  const children = commands.map(({ executable, args }) =>
    spawn(process.execPath, [executable, ...args], { cwd: process.cwd(), stdio: 'inherit' }),
  );

  return new Promise((resolve, reject) => {
    let pending = children.length;
    let failed = false;

    const stopOthers = (current) => {
      for (const child of children) if (child !== current && !child.killed) child.kill();
    };

    for (const child of children) {
      child.once('error', (error) => {
        failed = true;
        stopOthers(child);
        reject(error);
      });
      child.once('exit', (code, signal) => {
        pending -= 1;
        if ((code ?? 1) !== 0 || signal) {
          failed = true;
          stopOthers(child);
        }
        if (pending === 0) resolve(failed ? 1 : 0);
      });
    }
  });
}
