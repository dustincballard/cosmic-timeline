import { expect, test } from 'vitest';
import { AGE, ageAt, blackbody, growthAt, expansionCurve, mixAt, Om, Or, scaleAt, thermalAt } from './helpers';
import { makeField } from '../src/structure';

// Published: Planck 2018 VI, table 2 (TT,TE,EE+lowE+lensing+BAO).
test('age of the universe matches Planck 2018', () => expect(Math.abs(AGE / 1e9 - 13.787)).toBeLessThan(0.02));
test('recombination falls at about 372,000 years', () => expect(Math.abs(ageAt(1089.8) - 372e3)).toBeLessThan(1500));
test('MoM-z14 (z = 14.44) falls at about 280 million years', () => expect(Math.abs(ageAt(14.44) / 1e6 - 280)).toBeLessThan(5));
test('matter and radiation are equal near z = 3400', () => expect(Math.abs(Om / Or - 1 - 3400)).toBeLessThan(30));
test('scale and age are inverses', () => {
  for (const z of [0.5, 5, 20, 1089.8, 1e5]) expect(1 / scaleAt(ageAt(z)) - 1).toBeCloseTo(z, z > 100 ? 0 : 3);
});
test('energy shares add to one', () => {
  const m = mixAt(1 / 1090.8);
  expect(m.radiation + m.matter + m.dark).toBeCloseTo(1, 10);
  expect(m.radiation).toBeGreaterThan(0.23); expect(m.radiation).toBeLessThan(0.26);
});
test('growth is 1 today and follows a / 0.78 early on', () => {
  expect(growthAt(1)).toBeCloseTo(1, 6);
  expect(growthAt(0.02) / 0.02).toBeGreaterThan(1.2); expect(growthAt(0.02) / 0.02).toBeLessThan(1.35);
});
test('black body colours run from red to blue', () => {
  const [r1, , b1] = blackbody(2973), [r2, , b2] = blackbody(1e5);
  expect(r1).toBe(1); expect(b1).toBeLessThan(0.3); expect(b2).toBe(1); expect(r2).toBeLessThan(0.5);
});
test('displacement field is the inverse gradient of density', () => {
  const n = 32, f = makeField(3, n), D = (x: number, y: number, z: number, c: number) =>
    f.data[4 * (((x + n) % n) + n * (((y + n) % n) + n * ((z + n) % n))) + c];
  let sxy = 0, sxx = 0, syy = 0;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const div = (D(x + 1, y, z, 0) - D(x - 1, y, z, 0) + D(x, y + 1, z, 1) - D(x, y - 1, z, 1) + D(x, y, z + 1, 2) - D(x, y, z - 1, 2)) * n / 2;
    const d = D(x, y, z, 3); sxy += -div * d; sxx += d * d; syy += div * div;
  }
  expect(sxy / Math.sqrt(sxx * syy)).toBeGreaterThan(0.85);
});

test('early temperatures match standard milestones', () => {
  const at = (t: number) => thermalAt(t).T;
  expect(at(1) / 1e10).toBeGreaterThan(0.85); expect(at(1) / 1e10).toBeLessThan(1.15); // about 1 MeV near 1 s
  expect(at(2.2e-5) / 1.82e12).toBeGreaterThan(0.75); expect(at(2.2e-5) / 1.82e12).toBeLessThan(1.25); // 156.5 MeV
  expect(at(0.92e-11) / 1.85e15).toBeGreaterThan(0.9); expect(at(0.92e-11) / 1.85e15).toBeLessThan(1.1); // 159.5 GeV
});
test('early and late histories join smoothly', () => expect(thermalAt(999).T / thermalAt(1001).T).toBeCloseTo(1, 1));
test('temperature always falls with time', () => {
  let last = Infinity;
  for (let x = -32; x < 17.6; x += 0.05) { const { T } = thermalAt(10 ** x); expect(T).toBeLessThan(last); last = T; }
});
test('expansion curve reaches 1 today, and less without dark energy', () => {
  const at = (d: boolean) => expansionCurve(d, 27.574e9, 100)[50];
  expect(at(true)[1]).toBeCloseTo(1, 1); // Matter only: a = (1.5 sqrt(Om) H0 t)^(2/3) = 0.860 at the same age.
  expect(at(false)[1]).toBeCloseTo(0.86, 2);
});
