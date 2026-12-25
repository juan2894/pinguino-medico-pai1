/**
 * Reproducible data preparation, stratified 70/30 locked test split,
 * exact Newton-Raphson MLE fitting, and calibration audit for the
 * Stanford Probability for AI (PAI1) — Pingüino Médico final project.
 *
 * Zero external dependencies (pure Node.js ESM).
 *
 * Usage:
 *   1. Download the public Framingham Heart Study teaching CSV:
 *      https://github.com/GauravPadawe/Framingham-Heart-Study
 *   2. Verify exact byte-for-byte reproducibility against bundled JSON:
 *      node scripts/fit_models.mjs ./framingham.csv
 *   3. Optionally regenerate the JSON payload:
 *      node scripts/fit_models.mjs ./framingham.csv --write ./framingham_data.out.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BUNDLED_JSON = path.resolve(__dirname, '../src/stanford-app/framingham_data.json');

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
  console.log('Usage: node scripts/fit_models.mjs <path-to-framingham.csv> [--write <output.json>]');
  process.exit(0);
}

const csvPath = path.resolve(args[0]);
const writeFlagIdx = args.indexOf('--write');
const outJsonPath = writeFlagIdx !== -1 && args[writeFlagIdx + 1] ? path.resolve(args[writeFlagIdx + 1]) : null;

const raw = fs.readFileSync(csvPath, 'utf8').trim().split(/\r\n|\r|\n/).filter(Boolean);
const headers = raw[0].split(',').map(h => h.trim());
console.log('Headers:', headers.join(', '));
console.log('Total rows (excluding header):', raw.length - 1);

const FEATURES = ['age', 'male', 'sysBP', 'totChol', 'cigsPerDay', 'glucose', 'BMI', 'prevalentHyp'];
const TARGET = 'TenYearCHD';

const idx = {};
for (const col of [...FEATURES, TARGET]) {
  idx[col] = headers.indexOf(col);
  if (idx[col] === -1) throw new Error(`Missing required column: ${col}`);
}

const rows = [];
let dropped = 0;
for (let i = 1; i < raw.length; i++) {
  const parts = raw[i].split(',');
  if (parts.length !== headers.length) {
    dropped++;
    continue;
  }
  let ok = true;
  const x = [];
  for (const f of FEATURES) {
    const v = parts[idx[f]].trim();
    if (v === '' || v === 'NA' || Number.isNaN(Number(v))) {
      ok = false;
      break;
    }
    x.push(Number(v));
  }
  const yStr = parts[idx[TARGET]].trim();
  if (!ok || yStr === '' || yStr === 'NA' || (yStr !== '0' && yStr !== '1')) {
    dropped++;
    continue;
  }
  rows.push({ x, y: Number(yStr) });
}

console.log(`Complete rows: ${rows.length}, Dropped incomplete rows: ${dropped}`);

// Deterministic PRNG (Mulberry32) for reproducible stratified 70/30 split
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rng) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const SPLIT_SEED = 20261129;
const rng = mulberry32(SPLIT_SEED);
const pos = shuffle(rows.filter(r => r.y === 1), rng);
const neg = shuffle(rows.filter(r => r.y === 0), rng);

const posTrainCount = Math.round(pos.length * 0.7);
const negTrainCount = Math.round(neg.length * 0.7);

const trainRows = shuffle([...pos.slice(0, posTrainCount), ...neg.slice(0, negTrainCount)], rng);
const testRows = shuffle([...pos.slice(posTrainCount), ...neg.slice(negTrainCount)], rng);

console.log(`Train (70%):       ${trainRows.length} (pos=${posTrainCount}, rate=${(posTrainCount / trainRows.length).toFixed(4)})`);
console.log(`Locked Test (30%): ${testRows.length} (pos=${pos.length - posTrainCount}, rate=${((pos.length - posTrainCount) / testRows.length).toFixed(4)})`);

// Standardize all 8 features strictly using training-set mean & standard deviation
const means = FEATURES.map((_, j) => trainRows.reduce((acc, r) => acc + r.x[j], 0) / trainRows.length);
const stds = FEATURES.map((_, j) => {
  const m = means[j];
  const variance = trainRows.reduce((acc, r) => acc + (r.x[j] - m) ** 2, 0) / trainRows.length;
  return Math.sqrt(variance);
});

const standardize = x => x.map((v, j) => (v - means[j]) / stds[j]);
const trainZ = trainRows.map(r => ({ z: standardize(r.x), y: r.y }));
const testZ = testRows.map(r => ({ z: standardize(r.x), y: r.y }));

// Model 1: Baseline Bernoulli MLE on train
const pBernoulli = trainRows.filter(r => r.y === 1).length / trainRows.length;

function sigmoid(t) {
  if (t >= 0) {
    const e = Math.exp(-t);
    return 1 / (1 + e);
  }
  const e = Math.exp(t);
  return e / (1 + e);
}

// Gaussian elimination with partial pivoting
function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    [M[col], M[pivot]] = [M[pivot], M[col]];
    const diag = M[col][col];
    for (let c = col; c <= n; c++) M[col][c] /= diag;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let c = col; c <= n; c++) M[r][c] -= factor * M[col][c];
    }
  }
  return M.map(row => row[n]);
}

// Model 2: Exact MLE Logistic Regression via Newton-Raphson (IRLS) strictly on trainZ
const K = FEATURES.length + 1;
let theta = new Array(K).fill(0);
theta[0] = Math.log(pBernoulli / (1 - pBernoulli));

for (let iter = 0; iter < 50; iter++) {
  const grad = new Array(K).fill(0);
  const H = Array.from({ length: K }, () => new Array(K).fill(0));
  for (const row of trainZ) {
    const feat = [1, ...row.z];
    let lin = 0;
    for (let j = 0; j < K; j++) lin += theta[j] * feat[j];
    const p = sigmoid(lin);
    const diff = row.y - p;
    const w = Math.max(p * (1 - p), 1e-12);
    for (let j = 0; j < K; j++) {
      grad[j] += diff * feat[j];
      for (let k = j; k < K; k++) {
        H[j][k] += w * feat[j] * feat[k];
      }
    }
  }
  for (let j = 0; j < K; j++) {
    for (let k = 0; k < j; k++) H[j][k] = H[k][j];
  }
  const step = solveLinear(H, grad);
  let maxStep = 0;
  for (let j = 0; j < K; j++) {
    theta[j] += step[j];
    maxStep = Math.max(maxStep, Math.abs(step[j]));
  }
  if (maxStep < 1e-12) {
    console.log(`Newton-Raphson converged in ${iter + 1} iterations (maxStep=${maxStep.toExponential(2)})`);
    break;
  }
}

function log10Score(probs, ys) {
  let total = 0;
  for (let i = 0; i < ys.length; i++) {
    const p = Math.min(Math.max(probs[i], 1e-12), 1 - 1e-12);
    total += ys[i] === 1 ? Math.log10(p) : Math.log10(1 - p);
  }
  return total;
}

function calibration(probs, ys, numBins = 10) {
  const pairs = probs.map((p, i) => ({ p, y: ys[i] })).sort((a, b) => a.p - b.p);
  const bins = [];
  let weightedGap = 0;
  let signedDiff = 0;
  for (let b = 0; b < numBins; b++) {
    const start = Math.floor((b * pairs.length) / numBins);
    const end = Math.floor(((b + 1) * pairs.length) / numBins);
    const slice = pairs.slice(start, end);
    const meanP = slice.reduce((s, d) => s + d.p, 0) / slice.length;
    const obsRate = slice.reduce((s, d) => s + d.y, 0) / slice.length;
    const gap = Math.abs(meanP - obsRate);
    weightedGap += (slice.length / pairs.length) * gap;
    signedDiff += (slice.length / pairs.length) * (meanP - obsRate);
    bins.push({ bin: b + 1, n: slice.length, meanP, obsRate, gap });
  }
  return { bins, averageGap: weightedGap, meanSignedDiff: signedDiff };
}

function predictLogistic(datasetZ, params) {
  return datasetZ.map(row => {
    let lin = params[0];
    for (let j = 0; j < FEATURES.length; j++) lin += params[j + 1] * row.z[j];
    return sigmoid(lin);
  });
}

const trainYs = trainZ.map(r => r.y);
const testYs = testZ.map(r => r.y);
const trainProbBern = trainYs.map(() => pBernoulli);
const testProbBern = testYs.map(() => pBernoulli);
const trainProbLog = predictLogistic(trainZ, theta);
const testProbLog = predictLogistic(testZ, theta);

const trainScoreBern = log10Score(trainProbBern, trainYs);
const trainScoreLog = log10Score(trainProbLog, trainYs);
const testScoreBern = log10Score(testProbBern, testYs);
const testScoreLog = log10Score(testProbLog, testYs);
const testCalLog = calibration(testProbLog, testYs, 10);

// Bernoulli average gap evaluated across the same 10 clinical risk deciles
const order = testProbLog.map((p, i) => ({ p, y: testYs[i] })).sort((a, b) => a.p - b.p);
let bernSubgroupGap = 0;
for (let b = 0; b < 10; b++) {
  const start = Math.floor((b * order.length) / 10);
  const end = Math.floor(((b + 1) * order.length) / 10);
  const slice = order.slice(start, end);
  const obsRate = slice.reduce((s, d) => s + d.y, 0) / slice.length;
  bernSubgroupGap += (slice.length / order.length) * Math.abs(pBernoulli - obsRate);
}

console.log('\n--- FITTED PARAMETERS (standardized features, 70% train MLE) ---');
console.log(`Bernoulli p     = ${pBernoulli.toFixed(6)}`);
console.log(`Logistic bias b = ${theta[0].toFixed(6)}`);
FEATURES.forEach((f, j) => {
  console.log(`  w_${f.padEnd(13)} = ${theta[j + 1].toFixed(6)}  (mean=${means[j].toFixed(3)}, std=${stds[j].toFixed(3)})`);
});

console.log('\n--- SCORES (log10 likelihood, higher is better) ---');
console.log(`TRAIN (n=${trainYs.length}):       Bernoulli=${trainScoreBern.toFixed(2)} (${(trainScoreBern / trainYs.length).toFixed(4)}/pt) | Logistic=${trainScoreLog.toFixed(2)} (${(trainScoreLog / trainYs.length).toFixed(4)}/pt) | Gain=+${(trainScoreLog - trainScoreBern).toFixed(2)}`);
console.log(`LOCKED TEST (n=${testYs.length}): Bernoulli=${testScoreBern.toFixed(2)} (${(testScoreBern / testYs.length).toFixed(4)}/pt) | Logistic=${testScoreLog.toFixed(2)} (${(testScoreLog / testYs.length).toFixed(4)}/pt) | Gain=+${(testScoreLog - testScoreBern).toFixed(2)}`);
console.log(`Calibration (10 deciles): Logistic average gap = ${(testCalLog.averageGap * 100).toFixed(2)} pp | Bernoulli subgroup gap = ${(bernSubgroupGap * 100).toFixed(2)} pp`);

const round4 = v => Math.round(v * 10000) / 10000;
const payload = {
  meta: {
    sourceName: 'Framingham Heart Study (public educational subset, NHLBI)',
    sourceUrl: 'https://github.com/GauravPadawe/Framingham-Heart-Study',
    totalRawRows: raw.length - 1,
    droppedIncompleteRows: dropped,
    completeRows: rows.length,
    trainCount: trainRows.length,
    testCount: testRows.length,
    trainPositives: posTrainCount,
    testPositives: pos.length - posTrainCount,
    splitSeed: SPLIT_SEED,
    splitMethod: 'Stratified 70% train / 30% locked test set',
  },
  features: FEATURES.map((key, j) => ({
    key,
    mean: round4(means[j]),
    std: round4(stds[j]),
  })),
  fitted: {
    bernoulliP: round4(pBernoulli),
    bias: round4(theta[0]),
    weights: theta.slice(1).map(round4),
  },
  train: trainZ.map(r => [...r.z.map(round4), r.y]),
  test: testZ.map(r => [...r.z.map(round4), r.y]),
};

const serialized = JSON.stringify(payload);

if (outJsonPath) {
  fs.writeFileSync(outJsonPath, serialized);
  console.log(`\nWrote ${outJsonPath} (${(serialized.length / 1024).toFixed(1)} KB)`);
} else if (fs.existsSync(BUNDLED_JSON)) {
  const existing = fs.readFileSync(BUNDLED_JSON, 'utf8');
  if (existing === serialized) {
    console.log('\nREPRODUCIBILITY VERIFIED: Output matches bundled src/stanford-app/framingham_data.json byte-for-byte.');
  } else {
    console.error('\nMISMATCH: Generated JSON differs from bundled src/stanford-app/framingham_data.json.');
    process.exit(1);
  }
}
