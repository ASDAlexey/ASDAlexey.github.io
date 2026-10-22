// Merges coverage/shard-*/coverage-final.json into coverage/merged and gates it on the thresholds.
// Not a plain merge: a shard's remapped and uncovered-pass maps of one file differ in shape, and
// istanbul would union them and inflate the totals, so the shape that ran wins and others project onto it.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import libCoverage from 'istanbul-lib-coverage';
import libReport from 'istanbul-lib-report';
import reports from 'istanbul-reports';
import { COVERAGE_THRESHOLDS, resolveCoverageThresholds } from '../vitest/config.js';

const METRICS = ['statements', 'branches', 'functions', 'lines'];
// Some CI servers drop a cobertura report over 10 MiB without failing the job; only this log can say so.
const COBERTURA_LIMIT = 10 * 1024 * 1024;

const shapeOf = (entry) =>
  createHash('sha1')
    .update(JSON.stringify([entry.statementMap, entry.fnMap, entry.branchMap]))
    .digest('hex');

function locationKey(item) {
  const loc = item?.start && item?.end ? item : item?.loc;
  return loc?.start && loc?.end ? `${loc.start.line}|${loc.start.column}|${loc.end.line}|${loc.end.column}` : null;
}

function sumHits(entry) {
  let hits = 0;
  for (const value of Object.values(entry.s ?? {})) hits += value;
  for (const value of Object.values(entry.f ?? {})) hits += value;
  for (const counters of Object.values(entry.b ?? {})) for (const value of counters) hits += value;
  return hits;
}

function sumSameShape(entries) {
  const [first] = entries;
  const merged = {
    path: first.path,
    statementMap: first.statementMap,
    fnMap: first.fnMap,
    branchMap: first.branchMap,
    s: { ...first.s },
    f: { ...first.f },
    b: Object.fromEntries(Object.entries(first.b).map(([key, counters]) => [key, [...counters]])),
  };

  for (const entry of entries.slice(1)) {
    for (const [key, value] of Object.entries(entry.s)) merged.s[key] += value;
    for (const [key, value] of Object.entries(entry.f)) merged.f[key] += value;
    for (const [key, counters] of Object.entries(entry.b)) {
      counters.forEach((value, index) => {
        merged.b[key][index] += value;
      });
    }
  }

  return merged;
}

// Locations only the other shape knows are dropped rather than appended: appending them is exactly
// what inflates the denominators.
function projectHits(target, source) {
  const index = new Map();
  for (const [key, item] of Object.entries(source.statementMap)) index.set(`s:${locationKey(item)}`, source.s[key]);
  for (const [key, item] of Object.entries(source.fnMap)) index.set(`f:${locationKey(item)}`, source.f[key]);
  for (const [key, item] of Object.entries(source.branchMap)) index.set(`b:${locationKey(item)}`, source.b[key]);

  for (const [key, item] of Object.entries(target.statementMap)) {
    const hits = index.get(`s:${locationKey(item)}`);
    if (typeof hits === 'number') target.s[key] += hits;
  }

  for (const [key, item] of Object.entries(target.fnMap)) {
    const hits = index.get(`f:${locationKey(item)}`);
    if (typeof hits === 'number') target.f[key] += hits;
  }

  for (const [key, item] of Object.entries(target.branchMap)) {
    const counters = index.get(`b:${locationKey(item)}`);
    if (counters && counters.length === target.b[key].length) {
      counters.forEach((value, position) => {
        target.b[key][position] += value;
      });
    }
  }
}

export function mergeShardCoverage(shards) {
  const files = new Map();

  for (const shard of shards) {
    for (const [file, entry] of Object.entries(shard)) {
      const shapes = files.get(file) ?? new Map();
      const shape = shapeOf(entry);
      const group = shapes.get(shape) ?? { hits: 0, entries: [] };
      group.hits += sumHits(entry);
      group.entries.push(entry);
      shapes.set(shape, group);
      files.set(file, shapes);
    }
  }

  const map = libCoverage.createCoverageMap({});

  for (const [file, shapes] of files) {
    const groups = [...shapes.values()];
    // the shape a shard really ran wins; when nothing ran the file, the richest map keeps the full denominator
    const chosen = groups.reduce((best, group) => {
      if (group.hits !== best.hits) return group.hits > best.hits ? group : best;
      return Object.keys(group.entries[0].statementMap).length > Object.keys(best.entries[0].statementMap).length ? group : best;
    }, groups[0]);
    const entry = sumSameShape(chosen.entries);

    for (const group of groups) {
      if (group !== chosen && group.hits > 0) projectHits(entry, sumSameShape(group.entries));
    }

    map.addFileCoverage({ ...entry, path: file });
  }

  return map;
}

// A metric that is not a finite number fails the gate: `NaN < 100` is false and would pass quietly.
export function coverageGate(summary, thresholds = COVERAGE_THRESHOLDS) {
  const failures = METRICS.flatMap((metric) => {
    const { pct } = summary[metric];
    if (!Number.isFinite(pct)) return [`${metric} is ${pct}, the merged report is corrupt`];
    return pct < thresholds[metric] ? [`${metric} ${pct}% < ${thresholds[metric]}%`] : [];
  });
  const weakest = METRICS.reduce((worst, metric) => (summary[metric].pct < summary[worst].pct ? metric : worst), METRICS[0]);

  return { failures, weakest };
}

export function mergeCoverage({ dir = 'coverage' } = {}) {
  const coverageDir = resolve(dir);
  const shardFiles =
    existsSync(coverageDir) ?
      readdirSync(coverageDir)
        .filter((name) => name.startsWith('shard-'))
        .sort()
        .map((name) => join(coverageDir, name, 'coverage-final.json'))
        .filter((file) => existsSync(file))
    : [];

  if (shardFiles.length === 0) {
    console.error(`No ${dir}/shard-*/coverage-final.json found: the tests did not run, or the json coverage reporter is off.`);
    return 1;
  }

  const map = mergeShardCoverage(shardFiles.map((file) => JSON.parse(readFileSync(file, 'utf8'))));
  const mergedDir = join(coverageDir, 'merged');
  mkdirSync(mergedDir, { recursive: true });
  const context = libReport.createContext({ dir: mergedDir, coverageMap: map });
  for (const reporter of ['cobertura', 'json', 'json-summary', 'lcovonly', 'text-summary']) reports.create(reporter).execute(context);

  const coberturaSize = statSync(join(mergedDir, 'cobertura-coverage.xml')).size;
  if (coberturaSize >= COBERTURA_LIMIT * 0.9) {
    console.error(`cobertura-coverage.xml is ${(coberturaSize / 1024 / 1024).toFixed(2)} MiB; some CI servers silently drop it at 10 MiB.`);
  }

  const summary = map.getCoverageSummary().data;
  console.info(`Merged ${map.files().length} files from ${shardFiles.length} shards into ${mergedDir}`);
  for (const metric of METRICS) {
    const { pct, covered, total } = summary[metric];
    console.info(`${(metric.charAt(0).toUpperCase() + metric.slice(1)).padEnd(13)}: ${pct}% ( ${covered}/${total} )`);
  }

  const { failures, weakest } = coverageGate(summary, resolveCoverageThresholds());
  // matched by the `coverage:` regex of the CI job
  console.info(`Minimum coverage (${weakest}): ${summary[weakest].pct.toFixed(2)}%`);

  if (failures.length > 0) {
    console.error(`Coverage thresholds not met: ${failures.join(', ')}`);
    return 1;
  }
  return 0;
}
