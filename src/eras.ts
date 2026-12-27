import { ageAt } from './cosmology';

export type Evidence = 'Observed' | 'Well tested' | 'Theoretical' | 'Unknown';

export interface Era {
  id: string;
  name: string;
  /** Representative age in years. Early values are orders of magnitude. */
  years: number;
  when: string;
  evidence: Evidence;
  /** Position along the bell, 0 to 1. Paced by scene, not by time. */
  u: number;
  /** Section to open, for eras that exist in this build. */
  section?: string;
}

const s = 1 / 3.15576e7; // one second in years

export const ERAS: Era[] = [
  { id: 'planck', name: 'The beginning', years: 1e-43 * s, when: 'before 10⁻⁴³ seconds', evidence: 'Unknown', u: 0.004, section: 'before' },
  { id: 'inflation', name: 'Inflation', years: 1e-34 * s, when: 'about 10⁻³⁶ to 10⁻³² seconds', evidence: 'Theoretical', u: 0.03, section: 'inflation' },
  { id: 'hot', name: 'Hot Big Bang', years: 1e-30 * s, when: 'after inflation ends', evidence: 'Theoretical', u: 0.056, section: 'hot-big-bang' },
  { id: 'mass', name: 'Particles gain mass', years: 1e-11 * s, when: 'about 10⁻¹¹ seconds', evidence: 'Well tested', u: 0.082, section: 'mass' },
  { id: 'protons', name: 'Protons and neutrons', years: 2.5e-5 * s, when: 'about 10⁻⁵ seconds', evidence: 'Well tested', u: 0.108, section: 'protons' },
  { id: 'neutrinos', name: 'Neutrinos break free', years: s, when: 'about 1 second', evidence: 'Well tested', u: 0.134, section: 'neutrinos' },
  { id: 'nuclei', name: 'First nuclei', years: 200 * s, when: '10 seconds to 20 minutes', evidence: 'Well tested', u: 0.16, section: 'nuclei' },
  { id: 'matter', name: 'Matter takes over', years: 51e3, when: 'about 51,000 years', evidence: 'Well tested', u: 0.19, section: 'sound' },
  { id: 'first-light', name: 'First light', years: ageAt(1089.8), when: 'about 372,000 years', evidence: 'Observed', u: 0.225, section: 'first-light' },
  { id: 'dark-ages', name: 'Dark ages', years: 2e7, when: 'until about 100 to 200 million years', evidence: 'Theoretical', u: 0.29, section: 'dark-ages' },
  { id: 'first-stars', name: 'First stars', years: 1.5e8, when: 'about 100 to 200 million years', evidence: 'Theoretical', u: 0.36, section: 'first-stars' },
  { id: 'galaxies', name: 'First galaxies', years: ageAt(14.44), when: 'by 280 million years', evidence: 'Observed', u: 0.43, section: 'galaxies' },
  { id: 'reionization', name: 'Space turns clear', years: ageAt(7.82), when: 'complete by about 1.1 billion years', evidence: 'Observed', u: 0.51, section: 'reionization' },
  { id: 'cosmic-web', name: 'Peak star birth', years: ageAt(1.9), when: 'about 3.5 billion years', evidence: 'Observed', u: 0.62, section: 'cosmic-web' },
  { id: 'acceleration', name: 'Expansion speeds up', years: ageAt(0.642), when: 'from about 7.6 billion years', evidence: 'Observed', u: 0.74, section: 'acceleration' },
  { id: 'sun', name: 'Sun and Earth', years: 9.22e9, when: 'about 9.2 billion years', evidence: 'Observed', u: 0.86, section: 'sun' },
  { id: 'today', name: 'Today', years: ageAt(0), when: '13.787 billion years', evidence: 'Observed', u: 1, section: 'today' },
];

/** Interpolates one era coordinate against log time. */
export function along(years: number, value: (e: Era) => number): number {
  const x = Math.log10(years);
  let i = 0;
  while (i < ERAS.length - 2 && Math.log10(ERAS[i + 1].years) < x) i++;
  const a = Math.log10(ERAS[i].years), b = Math.log10(ERAS[i + 1].years);
  const f = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return value(ERAS[i]) + f * (value(ERAS[i + 1]) - value(ERAS[i]));
}
