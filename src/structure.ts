/**
 * How gravity gathers matter, in a form that can be scrubbed both ways.
 *
 * Particles follow the Zel'dovich approximation: x = q + D(t) * psi(q).
 * psi is one fixed random field drawn from the real matter power spectrum, and
 * D is the growth factor, so any moment can be drawn without running a
 * simulation up to it.
 */
import { PARAMS } from './cosmology';

export const GRID = 64;
/** Comoving box sides in megaparsecs: around the first stars, and around the cosmic web. */
export const BOX = 3;
export const WEB_BOX = 160;

export interface Peak { q: [number, number, number]; psi: [number, number, number]; delta: number }
export interface Field {
  data: Float32Array;
  peaks: Peak[];
  rms: number;
  /** Order in which gas is ionized, 0 first to 1 last: dense regions lead. */
  order: Float32Array;
}

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Eisenstein & Hu (1998) transfer function without baryon wiggles. k in 1/Mpc. */
export function transfer(k: number) {
  const { h, Om, Ob, T0 } = PARAMS;
  const om = Om * h * h, ob = Ob * h * h, th = T0 / 2.7;
  const s = (44.5 * Math.log(9.83 / om)) / Math.sqrt(1 + 10 * ob ** 0.75);
  const al = 1 - 0.328 * Math.log(431 * om) * (ob / om) + 0.38 * Math.log(22.3 * om) * (ob / om) ** 2;
  const gam = Om * h * (al + (1 - al) / (1 + (0.43 * k * s) ** 4));
  const q = ((k / h) * th * th) / gam;
  const L = Math.log(2 * Math.E + 1.8 * q);
  return L / (L + (14.2 + 731 / (1 + 62.5 * q)) * q * q);
}

const shape = (k: number) => k ** PARAMS.ns * transfer(k) ** 2;

/** Amplitude that gives the measured sigma-8 today. */
export function amplitude() {
  const R = 8 / PARAMS.h;
  let s = 0;
  const n = 2000, l0 = Math.log(1e-4), l1 = Math.log(50);
  for (let i = 0; i < n; i++) {
    const k = Math.exp(l0 + ((i + 0.5) / n) * (l1 - l0)), x = k * R;
    const w = (3 * (Math.sin(x) - x * Math.cos(x))) / x ** 3;
    s += (shape(k) * w * w * k ** 3 * ((l1 - l0) / n)) / (2 * Math.PI ** 2);
  }
  return PARAMS.sigma8 ** 2 / s;
}

function fft1(re: Float64Array, im: Float64Array, inv: boolean) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inv ? 2 : -2) * Math.PI) / len;
    for (let k = 0; k < len / 2; k++) {
      const c = Math.cos(ang * k), s = Math.sin(ang * k);
      for (let i = k; i < n; i += len) {
        const j = i + len / 2;
        const xr = re[j] * c - im[j] * s, xi = re[j] * s + im[j] * c;
        re[j] = re[i] - xr; im[j] = im[i] - xi;
        re[i] += xr; im[i] += xi;
      }
    }
  }
}

function fft3(re: Float64Array, im: Float64Array, n: number, inv: boolean) {
  const a = new Float64Array(n), b = new Float64Array(n);
  for (const st of [1, n, n * n]) {
    const [s1, s2] = st === 1 ? [n, n * n] : st === n ? [1, n * n] : [1, n];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const o = i * s1 + j * s2;
      for (let k = 0; k < n; k++) { a[k] = re[o + k * st]; b[k] = im[o + k * st]; }
      fft1(a, b, inv);
      for (let k = 0; k < n; k++) { re[o + k * st] = a[k]; im[o + k * st] = b[k]; }
    }
  }
  if (inv) { const v = 1 / n ** 3; for (let i = 0; i < re.length; i++) { re[i] *= v; im[i] *= v; } }
}

/**
 * Smoothing, in grid cells, applied before displacing particles. This is the
 * usual "truncated" Zel'dovich trick: it keeps threads thin instead of letting
 * particles overshoot and blur them.
 */
const SMOOTH = 1;

export function makeField(seed = 7, n = GRID, BOX_ = BOX, wantOrder = false): Field {
  const M = n ** 3, r = rng(seed);
  const re = new Float64Array(M), im = new Float64Array(M);
  for (let i = 0; i < M; i++) re[i] = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  fft3(re, im, n, false);
  const A = amplitude(), dk = (2 * Math.PI) / BOX_, half = n / 2;
  // Two real fields per complex transform: (delta, psi x) and (psi y, psi z).
  const ar = new Float64Array(M), ai = new Float64Array(M), br = new Float64Array(M), bi = new Float64Array(M);
  const f = (i: number) => (i <= half ? i : i - n);
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = x + n * (y + n * z);
    const kx = f(x), ky = f(y), kz = f(z), k2 = kx * kx + ky * ky + kz * kz;
    // Nyquist planes are dropped so every field stays real.
    if (!k2 || x === half || y === half || z === half) continue;
    const k = Math.sqrt(k2) * dk;
    const g = Math.sqrt((A * shape(k) * M) / BOX_ ** 3) * Math.exp(-0.5 * k2 * ((2 * Math.PI * SMOOTH) / n) ** 2);
    const dr = re[i] * g, di = im[i] * g;
    const c = 1 / (k2 * dk * BOX_); // displacement in box units: psi = i k delta / k^2
    const px = kx * c, py = ky * c, pz = kz * c;
    // a = delta + i * psix, b = psiy + i * psiz, with psi = i * p * delta
    ar[i] = dr - px * dr; ai[i] = di - px * di;
    br[i] = -py * di - pz * dr; bi[i] = py * dr - pz * di;
  }
  fft3(ar, ai, n, true);
  fft3(br, bi, n, true);
  const data = new Float32Array(M * 4);
  let ss = 0;
  for (let i = 0; i < M; i++) {
    data[4 * i] = ai[i]; data[4 * i + 1] = br[i]; data[4 * i + 2] = bi[i]; data[4 * i + 3] = ar[i];
    ss += ar[i] ** 2;
  }
  const at = (x: number, y: number, z: number) => ar[((x + n) % n) + n * (((y + n) % n) + n * ((z + n) % n))];
  const peaks: Peak[] = [];
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = at(x, y, z);
    if (v < Math.sqrt(ss / M)) continue;
    let top = true;
    for (let a = -1; a < 2 && top; a++) for (let b = -1; b < 2 && top; b++) for (let c = -1; c < 2; c++)
      if ((a || b || c) && at(x + a, y + b, z + c) >= v) { top = false; break; }
    if (!top) continue;
    const i = x + n * (y + n * z);
    peaks.push({ q: [(x + 0.5) / n, (y + 0.5) / n, (z + 0.5) / n], psi: [ai[i], br[i], bi[i]], delta: v });
  }
  peaks.sort((a, b) => b.delta - a.delta);
  const order = new Float32Array(wantOrder ? M : 0);
  if (wantOrder) {
    // Rank a smoothed copy of the density, so the ionized share of space is simply the threshold.
    const sr = Float64Array.from(ar), si = new Float64Array(M);
    fft3(sr, si, n, false);
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = x + n * (y + n * z), k2 = f(x) ** 2 + f(y) ** 2 + f(z) ** 2;
      const w = Math.exp(-0.5 * k2 * ((2 * Math.PI * 2.6) / n) ** 2);
      sr[i] *= w; si[i] *= w;
    }
    fft3(sr, si, n, true);
    const idx = Uint32Array.from({ length: M }, (_, i) => i).sort((a, b) => sr[b] - sr[a]);
    idx.forEach((v, i) => { order[v] = i / M; });
  }
  return { data, peaks, rms: Math.sqrt(ss / M), order };
}
