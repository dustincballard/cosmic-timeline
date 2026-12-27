/**
 * Flat LambdaCDM background, using Planck 2018 + BAO parameters
 * (Planck 2018 results VI, table 2, last column). Every number in the readout
 * comes from here, so the clock, temperature and energy mix always agree.
 *
 * Simplification: neutrinos are treated as massless.
 */
export const PARAMS = { h: 0.6766, Om: 0.3111, T0: 2.7255, Neff: 3.046, ns: 0.9665, Ob: 0.04897, sigma8: 0.8102 };

const { h, Om, T0, Neff } = PARAMS;
const OGAMMA = (2.4728e-5 * (T0 / 2.7255) ** 4) / h ** 2;
export const Or = OGAMMA * (1 + Neff * (7 / 8) * (4 / 11) ** (4 / 3));
export const OL = 1 - Om - Or;
const HUBBLE_YEARS = 3.0856776e19 / (h * 100) / 3.15576e7;

export const E = (a: number) => Math.sqrt(Or / a ** 4 + Om / a ** 3 + OL);

// Table of ln(a) against ln(t), integrated once with the midpoint rule.
const N = 6000;
const LNA0 = Math.log(1e-12);
const step = -LNA0 / N;
const lnT = new Float64Array(N + 1);
{
  // Deep in the radiation era t = 1 / 2H, which starts the integral exactly.
  let t = 0.5 / E(1e-12);
  lnT[0] = Math.log(t * HUBBLE_YEARS);
  for (let i = 1; i <= N; i++) {
    t += step / E(Math.exp(LNA0 + (i - 0.5) * step));
    lnT[i] = Math.log(t * HUBBLE_YEARS);
  }
}

export const AGE = Math.exp(lnT[N]);

/** Scale factor (1 today) at a given age in years. */
export function scaleAt(years: number): number {
  const x = Math.log(years);
  if (x <= lnT[0]) return Math.exp(LNA0 + (x - lnT[0]) / 2);
  if (x >= lnT[N]) return 1;
  let lo = 0, hi = N;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (lnT[m] > x) hi = m; else lo = m;
  }
  return Math.exp(LNA0 + (lo + (x - lnT[lo]) / (lnT[hi] - lnT[lo])) * step);
}

/** Age in years at a given redshift. */
export function ageAt(z: number): number {
  const i = (-Math.log(1 + z) - LNA0) / step;
  const lo = Math.min(N - 1, Math.floor(i));
  return Math.exp(lnT[lo] + (i - lo) * (lnT[lo + 1] - lnT[lo]));
}

/** Shares of total energy density. */
export function mixAt(a: number) {
  const r = Or / a ** 4, m = Om / a ** 3, s = r + m + OL;
  return { radiation: r / s, matter: m / s, dark: OL / s };
}

/** Linear growth of structure, normalised to 1 today. */
function growthRaw(a: number) {
  const n = 400;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * a;
    sum += (a / n) / (x * E(x)) ** 3;
  }
  return E(a) * sum;
}
const G1 = growthRaw(1);
export const growthAt = (a: number) => growthRaw(a) / G1;

/**
 * Colour of a black body as linear sRGB, scaled so the brightest channel is 1.
 * Planck's law through the CIE 1931 observer (Wyman et al. 2013 fits).
 */
export function blackbody(T: number): [number, number, number] {
  let X = 0, Y = 0, Z = 0;
  const g = (x: number, m: number, a: number, b: number) => Math.exp(-0.5 * ((x - m) * (x < m ? a : b)) ** 2);
  for (let l = 380; l <= 780; l += 5) {
    const B = 1 / (l ** 5 * (Math.exp(1.4387769e7 / (l * T)) - 1));
    X += B * (0.362 * g(l, 442, 0.0624, 0.0374) + 1.056 * g(l, 599.8, 0.0264, 0.0323) - 0.065 * g(l, 501.1, 0.049, 0.0382));
    Y += B * (0.821 * g(l, 568.8, 0.0213, 0.0247) + 0.286 * g(l, 530.9, 0.0613, 0.0322));
    Z += B * (1.217 * g(l, 437, 0.0845, 0.0278) + 0.681 * g(l, 459, 0.0385, 0.0725));
  }
  const c = [
    3.2406 * X - 1.5372 * Y - 0.4986 * Z,
    -0.9689 * X + 1.8758 * Y + 0.0415 * Z,
    0.0557 * X - 0.204 * Y + 1.057 * Z,
  ].map((v) => Math.max(0, v));
  const m = Math.max(...c);
  return [c[0] / m, c[1] / m, c[2] / m];
}

/* ---------- The first minutes ----------
 * Before about a quarter of an hour, more kinds of particle shared the heat, so the simple
 * scaling above drifts. This uses t = 2.42 g^-1/2 (T / MeV)^-2 seconds, with g the
 * effective number of particle types (rounded Standard Model values).
 */
export const YEAR = 3.15576e7;
const KELVIN_PER_MEV = 1.160452e10;
/** [log10 of T in MeV, g] */
const DOF: [number, number][] = [[-2, 3.36], [-1.3, 3.4], [-0.8, 4.6], [-0.4, 9], [0, 10.6], [1, 10.76], [1.8, 13.5], [2.05, 19], [2.2, 34], [2.35, 51], [2.6, 62], [3, 74], [3.7, 86], [4.5, 92], [4.9, 100], [5.2, 105], [5.6, 106.75]];
export function dof(TMeV: number) {
  const x = Math.log10(TMeV);
  if (x <= DOF[0][0]) return DOF[0][1];
  for (let i = 1; i < DOF.length; i++) if (x < DOF[i][0]) {
    const [a, u] = DOF[i - 1], [b, v] = DOF[i];
    return u + ((x - a) / (b - a)) * (v - u);
  }
  return 106.75;
}
/** Inflation is taken to have ended by this age. Earlier values are not known. */
export const KNOWN_FROM = 1e-32;

/** Temperature in kelvin and scale factor at an age in seconds. */
export function thermalAt(seconds: number): { T: number; a: number } {
  if (seconds > 1000) {
    const a = scaleAt(seconds / YEAR);
    return { T: PARAMS.T0 / a, a };
  }
  let T = 1;
  for (let i = 0; i < 30; i++) T = Math.sqrt(T * Math.sqrt(2.42 / (Math.sqrt(dof(T)) * seconds)));
  // Entropy is conserved, so a * T * g^(1/3) stays fixed.
  const a = (PARAMS.T0 / (T * KELVIN_PER_MEV)) * (3.91 / Math.max(3.91, dof(T))) ** (1 / 3);
  return { T: T * KELVIN_PER_MEV, a };
}

/**
 * Size of the universe over time (1 today), with and without dark energy.
 * Both start from the same early universe.
 */
export function expansionCurve(dark: boolean, until = 25e9, n = 120): [number, number][] {
  const H = 1 / HUBBLE_YEARS, out: [number, number][] = [];
  let a = 1e-3, t = ageAt(999);
  const dt = until / n / 40;
  for (let i = 0; i <= n; i++) {
    out.push([t, a]);
    for (let k = 0; k < 40; k++) {
      const v = (x: number) => H * x * Math.sqrt(Or / x ** 4 + Om / x ** 3 + (dark ? OL : 0));
      const s = Math.min(dt, a / v(a) / 20);
      // Small steps while young, plain midpoint after.
      let left = dt;
      if (s < dt) { while (left > 0) { const h = Math.min(left, a / v(a) / 20); a += h * v(a + (h / 2) * v(a)); left -= h; } }
      else a += dt * v(a + (dt / 2) * v(a));
      t += dt;
    }
  }
  return out;
}
