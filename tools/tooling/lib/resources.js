import { readFileSync } from 'node:fs';
import { availableParallelism, totalmem } from 'node:os';

// How many parallel workers a CLI may start inside a CI container: `availableParallelism()` reports the
// host's cores, not the container's share, and an oversized pool gets the job OOM-killed with no log.
// cgroup limits come first, then the Kubernetes executor's environment, then the machine values.

const CGROUP_V2_CPU_MAX = '/sys/fs/cgroup/cpu.max';
const CGROUP_V1_CPU_QUOTA = '/sys/fs/cgroup/cpu/cpu.cfs_quota_us';
const CGROUP_V1_CPU_PERIOD = '/sys/fs/cgroup/cpu/cpu.cfs_period_us';
const CGROUP_V2_MEMORY_MAX = '/sys/fs/cgroup/memory.max';
const CGROUP_V1_MEMORY_MAX = '/sys/fs/cgroup/memory/memory.limit_in_bytes';

const BYTES_IN_MB = 1024 ** 2;

// Kubernetes quantity suffixes, as they appear in KUBERNETES_MEMORY_LIMIT ("6Gi").
const MEMORY_UNIT_MULTIPLIERS = new Map([
  ['Ki', 1024],
  ['Mi', 1024 ** 2],
  ['Gi', 1024 ** 3],
  ['Ti', 1024 ** 4],
  ['K', 1e3],
  ['M', 1e6],
  ['G', 1e9],
  ['T', 1e12],
]);

function readCgroupValue(path) {
  try {
    return readFileSync(path, 'utf8').trim();
  } catch {
    // not a cgroup host (macOS, Windows) or the file is not readable — fall back to env/os values
    return null;
  }
}

function readCgroupCpuLimit() {
  // cgroup v2: "<quota> <period>", where quota is "max" when the container is unrestricted
  const cpuMax = readCgroupValue(CGROUP_V2_CPU_MAX);

  if (cpuMax) {
    const [quota, period] = cpuMax.split(/\s+/);
    if (quota && period && quota !== 'max') return Math.max(1, Math.floor(Number(quota) / Number(period)));
  }

  // cgroup v1: quota and period live in separate files, quota is -1 when unrestricted
  const quota = Number(readCgroupValue(CGROUP_V1_CPU_QUOTA));
  const period = Number(readCgroupValue(CGROUP_V1_CPU_PERIOD));

  if (quota > 0 && period > 0) return Math.max(1, Math.floor(quota / period));
  return null;
}

// CPU quantities are plain numbers ("3", "2.5") or millicores ("1500m").
function parseCpuQuantity(value) {
  const match = /^(\d+(?:\.\d+)?)(m?)$/.exec((value ?? '').trim());
  if (!match) return null;

  const amount = Number(match[1]) / (match[2] === 'm' ? 1000 : 1);
  return amount > 0 ? Math.max(1, Math.floor(amount)) : null;
}

function parseMemoryQuantity(value) {
  const match = /^(\d+(?:\.\d+)?)\s*(Ki|Mi|Gi|Ti|K|M|G|T)?$/.exec((value ?? '').trim());
  if (!match) return null;

  const multiplier = match[2] ? MEMORY_UNIT_MULTIPLIERS.get(match[2]) : 1;
  return multiplier ? Number(match[1]) * multiplier : null;
}

export function detectCpuCount() {
  return (
    readCgroupCpuLimit() ??
    parseCpuQuantity(process.env['KUBERNETES_CPU_LIMIT']) ??
    parseCpuQuantity(process.env['KUBERNETES_CPU_REQUEST']) ??
    availableParallelism()
  );
}

export function detectMemoryLimit() {
  const memoryMax = readCgroupValue(CGROUP_V2_MEMORY_MAX);
  if (memoryMax && memoryMax !== 'max') return Number(memoryMax);

  // cgroup v1 reports an enormous sentinel value instead of "max" when unrestricted
  const v1Limit = Number(readCgroupValue(CGROUP_V1_MEMORY_MAX));
  if (v1Limit > 0 && v1Limit < totalmem()) return v1Limit;

  return parseMemoryQuantity(process.env['KUBERNETES_MEMORY_LIMIT']) ?? totalmem();
}

// Measured peak RSS of `prettier --experimental-cli` is ~650 MB per worker over a ~450 MB base; rounded up,
// since a worker's cost depends on the largest file it draws.
const PRETTIER_WORKER_MB = 768;
const PRETTIER_BASE_MB = 512;

// Prettier's own default is `cpus().length - 1`; same shape here, but from the container's budget.
export function parallelWorkers(perWorkerMb = PRETTIER_WORKER_MB, baseMb = PRETTIER_BASE_MB) {
  const byCpu = Math.max(1, detectCpuCount() - 1);
  const byMemory = Math.floor((detectMemoryLimit() / BYTES_IN_MB - baseMb) / perWorkerMb);

  return Math.max(1, Math.min(byCpu, byMemory));
}

// Vitest workers: ~1.2 GB each under an Angular suite, all cores in CI, three quarters locally so the
// machine stays usable.
const TEST_WORKER_GB = 1.2;
const LOCAL_CPU_SHARE = 0.75;
const TEST_MAIN_PROCESS_MB = 2048;
const NON_HEAP_PER_PROCESS_MB = 192;
const MIN_WORKER_HEAP_MB = 512;

export function testWorkers(isCI) {
  const cpuCount = detectCpuCount();
  const byCpu = isCI ? cpuCount : Math.round(cpuCount * LOCAL_CPU_SHARE);
  const byMemory = Math.floor(detectMemoryLimit() / 1024 ** 3 / TEST_WORKER_GB);

  return Math.max(1, Math.min(byCpu, byMemory));
}

export function testWorkerHeapMb(workers) {
  const budgetMb = Math.floor(detectMemoryLimit() / BYTES_IN_MB) - TEST_MAIN_PROCESS_MB - (workers + 1) * NON_HEAP_PER_PROCESS_MB;

  return Math.max(MIN_WORKER_HEAP_MB, Math.floor(budgetMb / workers));
}
