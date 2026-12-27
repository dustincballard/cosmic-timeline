import { animate, createTimeline, engine, onScroll, type Timeline } from 'animejs';
import { AGE, expansionCurve, KNOWN_FROM, mixAt, thermalAt, YEAR } from './cosmology';
import { DEEP } from './deep';
import { Music } from './music';
import { along, ERAS } from './eras';
import { initial, Stage, type State } from './stage';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const state: State = { ...initial };
const story = $('story');

// One loop drives both libraries, so animation and drawing never drift apart.
engine.useDefaultMainLoop = false;

/* ---------- Story: scroll position to state ---------- */
const lg = Math.log10;
const sec = (t: number) => lg(t / YEAR);
/** [section, fraction through it, value]. Values hold before the first and after the last. */
type Key = [string, number, number];
/** A layer that fades in, holds, then fades out. */
const show = (a: [string, number], b: [string, number], c: [string, number], d: [string, number], v = 1): Key[] => [[...a, 0], [...b, v], [...c, v], [...d, 0]];

/** The clock. It only ever moves forward. */
const CLOCK: Key[] = [
  ['before', 0, -52], ['singularity', 0.5, -52], ['planck', 0.1, sec(1e-43)], ['inflation', 0.08, sec(1e-36)], ['inflation', 0.9, sec(1e-32)],
  ['ripples', 0.75, sec(1.5e-32)], ['hot-big-bang', 0.3, sec(1e-30)], ['mass', 0, sec(3e-13)], ['mass', 0.55, sec(1e-11)], ['protons', 0, sec(2e-6)], ['protons', 0.6, sec(3e-5)],
  ['matter-wins', 0.05, sec(1.2e-4)], ['matter-wins', 0.7, sec(2e-3)], ['neutrinos', 0.2, sec(0.6)], ['neutrinos', 0.8, sec(3)], ['nuclei', 0.05, sec(20)], ['nuclei', 0.75, sec(1100)],
  ['sound', 0.05, lg(3e4)], ['sound', 0.85, lg(1.1e5)], ['first-light', 0.5, lg(2.4e5)], ['fog-clears', 0.6, lg(3.719e5)], ['even-glow', 0.95, lg(3.72e5)],
  ['dark-ages', 0.7, lg(5e6)], ['hidden-hydrogen', 0, lg(2.6e7)], ['first-stars', 0, lg(9e7)], ['light-one', 0.8, lg(1.9e8)], ['not-yet-seen', 0.6, lg(2.3e8)],
  ['galaxies', 0.3, lg(2.8e8)], ['galaxies', 0.9, lg(3.4e8)], ['reionization', 0.4, lg(6.6e8)], ['reionization', 0.85, lg(1.1e9)], ['cosmic-web', 0.25, lg(2.6e9)], ['cosmic-web', 0.75, lg(4e9)],
  ['acceleration', 0.2, lg(7.4e9)], ['acceleration', 0.9, lg(9e9)], ['sun', 0.25, lg(9.2e9)], ['sun', 0.95, lg(9.3e9)], ['earth', 0.35, lg(1.03e10)], ['earth', 0.95, lg(1.2e10)], ['today', 0.15, lg(13.787e9)],
];

const TRACKS: Partial<Record<keyof State, Key[]>> = {
  logt: CLOCK,
  bell: [['start', 0.75, 1], ['start', 1, 0], ['unknowns', 0.68, 0], ['end', 0, 1]],
  tip: [['start', 0.06, 0], ['start', 1, 1], ['before', 0.3, 1], ['before', 0.31, 0]],
  out: [['before', 0.3, 1], ['before', 0.31, 0], ['unknowns', 0.68, 0], ['end', 0, 1]],
  // Space itself
  fabric: [['before', 0.02, 0], ['before', 0.5, 0.05], ['singularity', 0.6, 0.08], ['planck', 0.12, 0.8], ['inflation', 0.1, 1], ['ripples', 0.02, 1], ['ripples', 0.3, 0]],
  seeds: show(['inflation', 0.97], ['ripples', 0.22], ['hot-big-bang', 0.02], ['hot-big-bang', 0.12]),
  rise: [['ripples', 0.0, 0], ['ripples', 0.7, 1]],
  foam: [['planck', 0.75, 1], ['inflation', 0.35, 0]],
  zoom: [['inflation', 0.06, 0], ['inflation', 0.92, 86], ['hot-big-bang', 0, 86.6]],
  patch: [['before', 0.9, -10], ['singularity', 0.15, -7.5], ['planck', 0.5, -5], ['inflation', 0.06, -4.2], ['inflation', 0.42, 3]],
  rush: show(['inflation', 0.08], ['inflation', 0.3], ['inflation', 0.82], ['inflation', 0.97]),
  seed: [['before', 0.6, 0], ['singularity', 0.12, 1], ['singularity', 0.7, 1.7], ['planck', 0.2, 1], ['inflation', 0.05, 0.8], ['inflation', 0.3, 0]],
  flash: [['ripples', 0.86, 0], ['hot-big-bang', 0.07, 1.25], ['hot-big-bang', 0.3, 0]],
  // Hot gas
  plasma: [['hot-big-bang', 0, 0], ['hot-big-bang', 0.07, 1], ['fog-clears', 0.12, 1], ['fog-clears', 0.68, 0]],
  expo: [['hot-big-bang', 0.1, 0.85], ['hot-big-bang', 0.6, 0.42], ['mass', 0.1, 0.17], ['protons', 0.1, 0.26], ['protons', 0.8, 0.2], ['matter-wins', 0.2, 0.1], ['neutrinos', 0.3, 0.06], ['nuclei', 0.6, 0.11], ['sound', 0.12, 0.2], ['sound', 0.9, 0.24], ['first-light', 0.2, 0.95]],
  sound: show(['nuclei', 0.92], ['sound', 0.12], ['sound', 0.88], ['first-light', 0.12]),
  soundR: [['sound', 0, 0.1], ['sound', 0.95, 2.1]],
  // Particles
  race: show(['hot-big-bang', 0.14], ['hot-big-bang', 0.4], ['mass', 0.35], ['mass', 0.75]),
  higgs: [['mass', 0.3, 0], ['mass', 0.75, 1]],
  dolly: [['mass', 0.6, 0], ['protons', 0.2, 1], ['protons', 0.95, 1], ['matter-wins', 0.5, 0]],
  matter: [['mass', 0.3, 0], ['mass', 0.6, 1], ['nuclei', 0.88, 1], ['sound', 0.08, 0], ['first-light', 0.05, 0], ['first-light', 0.35, 1], ['fog-clears', 0.85, 1], ['even-glow', 0.05, 0]],
  scale: [['nuclei', 0.9, 1], ['sound', 0.5, 0.5]],
  had: [['protons', 0.22, 0], ['protons', 0.72, 1]],
  solid: [['protons', 0.85, 0], ['matter-wins', 0.12, 1]],
  anti: show(['protons', 0.85], ['matter-wins', 0.1], ['matter-wins', 0.9], ['neutrinos', 0.05]),
  ann: [['matter-wins', 0.12, 0], ['matter-wins', 0.85, 1.02]],
  ghost: show(['neutrinos', 0.12], ['neutrinos', 0.35], ['neutrinos', 0.85], ['nuclei', 0.12]),
  elec: [['neutrinos', 0, 0], ['neutrinos', 0.3, 0.8], ['nuclei', 0.88, 0.8], ['sound', 0.08, 0], ['first-light', 0.05, 0], ['first-light', 0.35, 1], ['fog-clears', 0.85, 1], ['even-glow', 0.05, 0]],
  fuse: [['nuclei', 0.2, 0], ['nuclei', 0.75, 1]],
  bind: [['first-light', 0.75, 0], ['fog-clears', 0.6, 1]],
  rays: show(['first-light', 0.05], ['first-light', 0.35], ['fog-clears', 0.85], ['even-glow', 0.05]),
  sky: [['fog-clears', 0.1, 0], ['fog-clears', 0.6, 1]],
  map: show(['fog-clears', 0.85], ['even-glow', 0.02], ['even-glow', 0.8], ['dark-ages', 0.05]),
  // Matter gathers
  gas: [['dark-ages', 0.55, 0], ['hidden-hydrogen', 0, 1], ['not-yet-seen', 0.7, 1], ['galaxies', 0.12, 0.022], ['galaxies', 0.8, 0.022], ['reionization', 0.1, 0.42], ['reionization', 0.5, 0.5], ['reionization', 0.95, 0]],
  lens: show(['dark-ages', 0.75], ['hidden-hydrogen', 0], ['hidden-hydrogen', 0.85], ['first-stars', 0.25]),
  lit: [['hidden-hydrogen', 0.8, 0], ['first-stars', 0.15, 1]],
  drift: [['dark-ages', 0.5, 0], ['not-yet-seen', 1, 1], ['reionization', 1, 1.9]],
  shell: [['not-yet-seen', 0.6, 1], ['galaxies', 0.1, 0]],
  gals: show(['not-yet-seen', 0.7], ['galaxies', 0.12], ['galaxies', 0.82], ['reionization', 0.08]),
  galT: [['not-yet-seen', 0.7, 0], ['reionization', 0.1, 1]],
  haze: [['galaxies', 0.8, 0], ['reionization', 0.14, 1], ['reionization', 0.88, 1], ['cosmic-web', 0.02, 0]],
  ion: [['reionization', 0.08, 0.02], ['reionization', 0.3, 0.12], ['reionization', 0.5, 0.5], ['reionization', 0.84, 1]],
  web: [['reionization', 0.66, 0], ['cosmic-web', 0.05, 1], ['acceleration', 0.9, 1], ['sun', 0.1, 0]],
  fly: [['reionization', 0.6, 0], ['sun', 0.1, 1]],
  stretch: [['acceleration', 0.1, 1], ['acceleration', 0.45, 1.12], ['sun', 0.08, 2.1]],
  // Home
  field: [['acceleration', 0.92, 0], ['sun', 0.15, 0.7], ['unknowns', 0.85, 0.7], ['end', 0, 0]],
  solar: show(['acceleration', 0.92], ['sun', 0.12], ['sun', 0.86], ['sun', 0.99]),
  disc: [['sun', 0.0, 0], ['sun', 0.72, 1]],
  clear: [['sun', 0.66, 0], ['sun', 0.84, 1]],
  earth: show(['sun', 0.97], ['earth', 0.16], ['earth', 0.80], ['earth', 0.97]),
  turn: [['earth', 0, 0], ['earth', 1, 1]],
  milky: [['earth', 0.94, 0], ['today', 0.14, 1], ['today', 0.95, 1], ['unknowns', 0.2, 0.4], ['unknowns', 0.85, 0]],
  orbit: [['earth', 0.9, 0], ['unknowns', 1, 1]],
};

let tl: Timeline | undefined;
let marks: { id: string; top: number }[] = [];
function buildStory() {
  tl?.revert();
  Object.assign(state, initial);
  const vh = innerHeight, end = story.offsetHeight - vh;
  const at = (id: string, f: number) => { const e = $(id); return Math.min(end, e.offsetTop + f * e.offsetHeight); };
  marks = [...story.querySelectorAll<HTMLElement>('section')].map((e) => ({ id: e.id, top: e.offsetTop }));
  tl = createTimeline({
    defaults: { ease: 'linear' },
    // A little smoothing hides the steps of a mouse wheel without taking over scrolling.
    autoplay: onScroll({ target: story, enter: 'top top', leave: 'bottom bottom', sync: calm ? true : 0.92 }),
  });
  for (const k of Object.keys(TRACKS) as (keyof State)[]) {
    const keys = TRACKS[k]!, straight = ['logt', 'drift', 'zoom', 'soundR', 'ann', 'fly', 'ion'].includes(k);
    let t = Math.max(1, at(keys[0][0], keys[0][1]));
    const frames: Record<string, unknown>[] = [{ from: keys[0][2], to: keys[0][2], duration: t }];
    for (let i = 1; i < keys.length; i++) {
      const n = Math.max(t + 1, at(keys[i][0], keys[i][1]));
      frames.push({ to: keys[i][2], duration: n - t, ease: straight ? 'linear' : 'inOutSine' });
      t = n;
    }
    if (t < end) frames.push({ to: keys[keys.length - 1][2], duration: end - t });
    tl.add(state, { [k]: frames }, 0);
  }
  tl.init?.();
  planTour();
}

/* ---------- Stage ---------- */
const touch = matchMedia('(pointer: coarse)').matches;
let stage: Stage | null = null;
try { stage = new Stage($<HTMLCanvasElement>('view'), touch); } catch (e) { console.warn('3D view unavailable', e); root.classList.add('nogl'); }

let dpr = Math.min(devicePixelRatio || 1, touch ? 1.6 : 2);
let narrow = false;
/** Where each passage comes to rest on screen. */
let rest: number[] = [];
function layout() {
  narrow = innerHeight > 560 && (innerWidth <= 820 || innerWidth / innerHeight < 0.85);
  if (stage) {
    stage.resize(innerWidth, $('view').clientHeight || innerHeight, dpr);
    stage.textX = narrow ? -2 : ((parseFloat(getComputedStyle($('before').firstElementChild!).marginLeft) + $('before').firstElementChild!.clientWidth) / innerWidth) * 2 - 1;
    stage.textY = narrow ? 0.02 : -2;
  }
  for (const t of document.querySelectorAll<HTMLElement>('.text')) t.style.setProperty('--h', t.offsetHeight + 'px');
  rest = [...document.querySelectorAll<HTMLElement>('.text')].map((t) => parseFloat(getComputedStyle(t).top));
  buildStory();
}

/* ---------- Map ---------- */
const mapState = { mix: 0 };
let mapOpen = false;
function setMap(open: boolean) {
  mapOpen = open;
  root.classList.toggle('map', open);
  $('mapBtn').textContent = open ? 'Close map' : 'Open map';
  $('mapBtn').setAttribute('aria-pressed', String(open));
  animate(mapState, { mix: open ? 1 : 0, duration: calm ? 1 : 900, ease: 'inOutQuad' });
}
$('mapBtn').onclick = () => setMap(!mapOpen);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && mapOpen) setMap(false); });

function goTo(id: string, jump = false) {
  setMap(false);
  scrollTo({ top: $(id).offsetTop + 2, behavior: jump || calm ? 'instant' : 'smooth' });
}
document.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
  if (a) { e.preventDefault(); goTo(a.hash.slice(1)); }
});

const labeled: Record<string, 'up' | 'down'> = {
  planck: 'down', 'first-light': 'up', 'dark-ages': 'down', 'first-stars': 'up', galaxies: 'down', reionization: 'up',
  'cosmic-web': 'down', acceleration: 'down', sun: 'up', today: 'up',
};
const onPhone = new Set(['planck', 'first-light', 'first-stars', 'galaxies', 'acceleration', 'today']);
const labels = ERAS.filter((e) => labeled[e.id]).map((era) => {
  const el = document.createElement(era.section ? 'button' : 'span');
  el.textContent = era.name;
  el.className = labeled[era.id];
  if (era.section) (el as HTMLButtonElement).onclick = () => goTo(era.section!, true);
  $('labels').append(el);
  return { era, el, up: labeled[era.id] === 'up' };
});
function drawLabels(on: number) {
  const box = $('labels');
  box.style.opacity = String(on);
  box.classList.toggle('off', on < 0.6);
  box.style.visibility = on < 0.02 ? 'hidden' : 'visible';
  if (on < 0.02 || !stage) return;
  for (const { era, el, up } of labels) {
    const [x, y] = stage.project(era.u, narrow ? false : up);
    const w = el.offsetWidth, h = el.offsetHeight, W = innerWidth, H = $('view').clientHeight;
    el.style.display = (narrow || innerHeight <= 700) && !onPhone.has(era.id) ? 'none' : '';
    const px = narrow ? W - w - 16 : Math.min(W - w - 12, x * W - w * (up ? 0.5 : 0.78));
    const py = narrow ? y * H - h / 2 : y * H + (up ? -h - 34 : 34);
    el.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`;
  }
}

/* ---------- Timeline rail ---------- */
type Mode = 'scene' | 'log' | 'linear';
const weight: Record<Mode, number> = { scene: 1, log: 0, linear: 0 };
const L0 = lg(ERAS[0].years), L1 = lg(AGE);
const railPos = (years: number, i?: number) => 100 * (
  weight.scene * (i ?? along(years, (e) => ERAS.indexOf(e))) / (ERAS.length - 1)
  + weight.log * Math.max(0, Math.min(1, (lg(years) - L0) / (L1 - L0)))
  + weight.linear * Math.min(1, years / AGE));
const ticks = ERAS.map((era) => {
  const el = document.createElement('button');
  el.innerHTML = '<span></span>';
  rich(el.firstElementChild!, `${era.name}, ${era.when}`);
  el.onclick = () => goTo(era.section!, true);
  $('ticks').append(el);
  return el;
});
const drawTicks = () => ticks.forEach((el, i) => { el.style.left = railPos(ERAS[i].years, i) + '%'; });
$('modes').addEventListener('change', (e) => {
  const m = (e.target as HTMLInputElement).value as Mode;
  animate(weight, { scene: +(m === 'scene'), log: +(m === 'log'), linear: +(m === 'linear'), duration: calm ? 1 : 1100, ease: 'inOutCubic', onUpdate: drawTicks, onComplete: drawTicks });
});

/* ---------- Player ---------- */
let playing = false, playY = 0, playV = 0, sceneNow = -1, section = 'start';
/** Index of the era being shown, or -1 on the opening map. */
const sceneAt = (y: number) => { let n = -1; ERAS.forEach((e, i) => { if (y + innerHeight * 0.45 >= $(e.section!).offsetTop) n = i; }); return n; };
function setPlaying(on: boolean) {
  playing = on; playY = scrollY; playV = 0; tourAt = scrollY;
  if (on) void navigator.wakeLock?.request('screen').then((l) => { lock = l; }, () => {}); else { void lock?.release(); lock = null; }
  $('play').querySelector('span')!.textContent = on ? 'Pause' : 'Play';
  $('play').querySelector('path')!.setAttribute('d', on ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5v14l11-7z');
}
$('play').onclick = () => {
  if (!playing && scrollY >= story.offsetHeight - innerHeight - 4) scrollTo({ top: 0, behavior: 'instant' });
  setMap(false);
  if (playing) music.stop(); else if (wantsMusic()) void music.start();
  setPlaying(!playing);
};
$('playHero').onclick = () => $('play').click();
let lock: WakeLockSentinel | null = null;

/* Music starts with Play. Pause stops it. The button turns it on or off at any time and is remembered. */
const music = new Music((s) => {
  const b = $('music');
  b.setAttribute('aria-pressed', String(s === 'on' || s === 'loading'));
  b.querySelector('span')!.textContent = { on: 'Music on', off: 'Music off', loading: 'Loading music', failed: 'Music unavailable' }[s];
});
const wantsMusic = () => { try { return localStorage.getItem('music') !== 'off'; } catch { return true; } };
$('music').onclick = () => {
  const on = !music.on;
  if (on) void music.start(); else music.stop();
  try { localStorage.setItem('music', on ? 'on' : 'off'); } catch { /* private browsing */ }
};

/** Play moves quickly between passages and lingers on each one long enough to read it. */
interface Stop { from: number; to: number; seconds: number; id: string }
let stops: Stop[] = [], tourAt = 0;
const LINGER: Record<string, number> = { start: 0, inflation: 15, 'even-glow': 17, 'hidden-hydrogen': 16, 'light-one': 14, sound: 15, reionization: 17, acceleration: 19, end: 0 };
function planTour() {
  const end = story.offsetHeight - innerHeight;
  stops = [...story.querySelectorAll<HTMLElement>('section')].map((s, i) => {
    const t = s.firstElementChild as HTMLElement, words = t.textContent!.trim().split(/\s+/).length;
    const from = Math.max(0, s.offsetTop - rest[i]), to = Math.min(end, s.offsetTop + s.offsetHeight - parseFloat(getComputedStyle(s).paddingBottom) - t.offsetHeight - rest[i]);
    return { id: s.id, from, to: Math.max(from + 1, to), seconds: Math.max(LINGER[s.id] ?? 7, LINGER[s.id] === 0 ? 1.5 : words / 3.5 + 1.5) };
  });
  const total = stops.reduce((n, s, i) => n + s.seconds + (i ? 2.4 : 0), 0);
  $('tourLength').textContent = `About ${Math.round(total / 60)} minutes, with music.`;
}
function tourSpeed(y: number) {
  const i = stops.findIndex((s) => y < s.to);
  if (i < 0) return innerHeight * 0.3;
  const s = stops[i];
  return y >= s.from ? (s.to - s.from) / s.seconds : (s.from - (stops[i - 1]?.to ?? 0)) / 2.4;
}
/** Hands-on moments that Play demonstrates by itself: [section, how far through it, what to do]. */
const DEMOS: [string, number, () => void][] = [
  ['sound', 0.2, () => wave(0.35, 0.15)], ['sound', 0.5, () => wave(0.62, -0.25)], ['sound', 0.78, () => wave(0.15, 0.3)],
  ['even-glow', 0.22, () => sweepContrast(1, 6500)], ['dark-ages', 0.4, () => sweepContrast(0, 1)],
  ['hidden-hydrogen', 0.55, () => setAll(true)], ['first-stars', 0.5, () => setAll(false)],
  ['light-one', 0.25, () => $('lightNext').click()], ['light-one', 0.5, () => $('lightNext').click()], ['light-one', 0.75, () => $('lightNext').click()],
  ['acceleration', 0.45, () => setDark(true)], ['acceleration', 0.85, () => setDark(false)],
];
function runDemos(y0: number, y1: number) {
  for (const [id, f, act] of DEMOS) {
    const s = stops.find((x) => x.id === id)!, y = s.from + f * (s.to - s.from);
    if (y0 < y && y1 >= y) act();
  }
}
for (const ev of ['wheel', 'touchstart']) addEventListener(ev, () => { if (playing) setPlaying(false); }, { passive: true });
addEventListener('keydown', (e) => { if (playing && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key)) setPlaying(false); });
const step = (d: number) => {
  const n = sceneAt(scrollY) + d;
  goTo(n < 0 ? 'start' : n >= ERAS.length ? 'end' : ERAS[n].section!, true);
};
$('prev').onclick = () => step(-1);
$('next').onclick = () => step(1);

/* ---------- Readout ---------- */
const num = (v: number, d = 3) => Number(v.toPrecision(d)).toLocaleString('en-US');
const sup = (n: number) => String(n).replace(/./g, (c) => (c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]));
const ten = (v: number) => `10${sup(Math.round(lg(v)))}`;
function big(v: number) {
  for (const [n, w] of [[1e15, 'million billion'], [1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million']] as const) if (v >= n) return v / n >= 1000 ? ten(v) : `${num(v / n, 2)} ${w}`;
  return num(v);
}
function age(y: number) {
  const s = y * YEAR;
  if (s < 0.01) return `${ten(s)} seconds`;
  if (s < 100) return `${num(s, 2)} seconds`;
  if (s < 7200) return `${num(s / 60, 2)} minutes`;
  if (y < 1) return `${num(s / 86400, 2)} days`;
  if (y < 1e6) return `${num(y, y < 1e5 ? 2 : 3)} years`;
  return y < 1e9 ? `${num(y / 1e6)} million years` : `${(y / 1e9).toFixed(2)} billion years`;
}
const shown: Record<string, string> = {};
/** Sets text, turning superscript characters into real superscripts so they match the typeface. */
function rich(el: Element, v: string) { el.replaceChildren(...v.split(/([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)/).filter(Boolean).map((t, i) => {
  if (!/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(t)) return document.createTextNode(t);
  const s = document.createElement('sup');
  s.textContent = t.replace(/./g, (c) => (c === '⁻' ? '−' : String('⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))));
  return s;
})); }
const put = (id: string, v: string) => { if (shown[id] !== v) { shown[id] = v; rich($(id), v); } };
const bars = [...$('mixBar').children] as HTMLElement[];
function drawReadout() {
  const n = sceneAt(scrollY), hero = n < 0, years = Math.min(AGE, 10 ** state.logt), secs = years * YEAR, known = !hero && secs >= KNOWN_FROM;
  const { T, a } = thermalAt(Math.max(KNOWN_FROM, secs)), m = mixAt(a);
  $('readout').classList.toggle('hero', hero);
  $('readout').classList.toggle('early', !known);
  put('rTime', hero ? '\u00a0' : section === 'before' ? 'Before time zero' : state.logt < -50.7 ? 'Time zero' : age(years));
  put('rTemp', known ? `${T < 10 ? T.toFixed(1) : big(T)} kelvin` : '');
  put('rScale', !known ? '' : a > 0.995 ? 'the same as today' : `${1 / a < 10 ? (1 / a).toFixed(1) : 1 / a < 1e6 ? num(1 / a) : 1 / a < 1e15 ? big(1 / a) : ten(1 / a)} times smaller`);
  const p = known ? [m.radiation, m.matter, m.dark] : [0, 0, 0];
  $('mixBar').style.visibility = known ? '' : 'hidden';
  bars.forEach((b, i) => { b.style.flexBasis = p[i] * 100 + '%'; });
  const pc = (v: number) => (v > 0.995 ? 'over 99%' : Math.round(v * 100) + '%');
  put('mixText', known ? p.map((v, i) => [v, ['light and fast particles', 'matter', 'dark energy'][i]] as const).filter(([v]) => v >= 0.005).map(([v, w]) => `${pc(v)} ${w}`).join(', ') : '');
  const pos = hero ? 0 : state.logt < L0 ? 0 : railPos(years);
  $('cursor').style.left = pos + '%';
  $('rail').style.setProperty('--at', pos + '%');
  if (n !== sceneNow) {
    sceneNow = n;
    put('scene', hero ? '17 scenes' : `${narrow ? '' : 'Scene '}${n + 1} of ${ERAS.length}: ${ERAS[n].name}`);
    ($('prev') as HTMLButtonElement).disabled = hero;
  }
  put('doublings', String(Math.round(state.zoom)));
  put('clearShare', `${Math.round(100 * Math.min(1, state.ion < 0.03 ? 0 : state.ion))}%`);
  // Titles widen as space does: narrow until first light, wide today.
  root.style.setProperty('--w', (62 + 63 * Math.max(0, Math.min(1, 1 + lg(a) / 3.04))).toFixed(1));
}

/* ---------- Hands-on moments ---------- */
const contrast = $<HTMLInputElement>('contrast');
function sweepContrast(to: number, ms: number) {
  const v = { x: +contrast.value };
  animate(v, { x: to, duration: calm ? 1 : ms, ease: 'inOutSine', onUpdate: () => { contrast.value = String(v.x); contrast.oninput!(new Event('input') as InputEvent); } });
}
contrast.oninput = () => {
  const x = 10 ** (5 * +contrast.value);
  if (stage) stage.contrast = x / 1e5;
  $('contrastOut').textContent = x < 1.5 ? '1×, as it really is' : `${num(x, 2)}×`;
};
const all = $<HTMLInputElement>('showAll');
const setAll = (v: boolean) => { if (all.checked !== v) { all.checked = v; all.onchange!(new Event('change')); } };
const setDark = (v: boolean) => { if (noDark.checked !== v) { noDark.checked = v; noDark.onchange!(new Event('change')); } };
all.onchange = () => { if (stage) animate(stage, { showAll: +all.checked, duration: calm ? 1 : 700, ease: 'outQuad' }); };

/* The expansion chart: size of the universe with and without dark energy. */
const chart = $('curve').querySelector('svg')!, noDark = $<HTMLInputElement>('noDark');
const FUTURE = 24e9, curves = [expansionCurve(true, FUTURE), expansionCurve(false, FUTURE)], chartMix = { v: 0 };
function drawChart() {
  const X = (t: number) => 8 + (t / FUTURE) * 400, Y = (a: number) => 184 - a * 86;
  const line = (m: number) => curves[0].map(([t, a], i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(a + (curves[1][i][1] - a) * m).toFixed(1)}`).join('');
  const now = X(AGE);
  chart.innerHTML = `<path d="M8 184H408" stroke="currentColor" stroke-opacity=".4"/><path d="M${now} 14V184" stroke="currentColor" stroke-opacity=".4" stroke-dasharray="3 5"/>
  <path d="${line(1 - chartMix.v)}" fill="none" stroke="currentColor" stroke-opacity=".4" stroke-width="2" stroke-dasharray="5 5"/><path d="${line(chartMix.v)}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
  <text x="${now - 6}" y="24" text-anchor="end">Today</text><text x="8" y="204">Big Bang</text><text x="408" y="204" text-anchor="end">Future</text>`;
  $('curveText').textContent = noDark.checked ? 'Size of space. Dashed: the real history.' : 'Size of space. Dashed: without dark energy.';
}
noDark.onchange = () => animate(chartMix, { v: +noDark.checked, duration: calm ? 1 : 900, ease: 'inOutCubic', onUpdate: drawChart, onComplete: drawChart });
drawChart();

function wave(x: number, y: number) {
  const c = stage?.ping(x, y);
  if (c) animate(c, { w: 6, duration: 6500, ease: 'linear', onComplete: () => { c.w = 0; } });
}
$('wave').onclick = () => wave(narrow ? 0 : 0.35, narrow ? 0.4 : 0.05);

let pointerAt = -1e9, px = 0, py = 0;
addEventListener('pointermove', (e) => { px = (e.clientX / innerWidth) * 2 - 1; py = 1 - (e.clientY / innerHeight) * 2; pointerAt = performance.now(); }, { passive: true });

function lightStar(i: number) {
  if (!stage) return;
  const s = stage.manual[i];
  animate(s, { v: 0.9, duration: calm ? 1 : 2600, ease: 'outExpo' });
  if (!calm) animate(s, { flash: [{ to: 1, duration: 120 }, { to: 0, duration: 1100 }], ease: 'outQuad' });
}
const canLight = () => state.lit > 0.6 && state.shell > 0.5 && state.bell < 0.2 && !mapOpen;
$('view').addEventListener('click', (e) => {
  const X = (e.clientX / innerWidth) * 2 - 1, Y = 1 - (e.clientY / innerHeight) * 2;
  if (state.sound > 0.5 && !mapOpen) { wave(X, Y); return; }
  if (!stage || !canLight()) return;
  const k = stage.nearestKnot(X, Y);
  if (k) lightStar(k.i);
});
$('lightNext').onclick = () => { const k = stage?.nearestKnot(narrow ? 0 : 0.35, narrow ? 0.4 : 0, 3); if (k) lightStar(k.i); };

/* ---------- Go deeper ---------- */
const sheet = $<HTMLDialogElement>('sheet');
function openDeep(id: string) {
  const d = DEEP[id], body = $('sheetBody');
  body.replaceChildren();
  const add = (tag: string, text = '', parent: HTMLElement = body) => { const e = document.createElement(tag); rich(e, text); parent.append(e); return e; };
  const c = add('button', 'Close') as HTMLButtonElement; c.className = 'close'; c.onclick = () => sheet.close();
  add('h2', d.title).id = 'sheetTitle';
  for (const b of d.blocks) {
    add('h3', b.h);
    if (b.p) add('p', b.p);
    if (b.list) { const ul = add('ul'); b.list.forEach((t) => add('li', t, ul)); }
  }
  if (d.sure) { add('h3', 'How sure are we?'); add('p', d.sure); }
  add('h3', 'What is illustrative here'); add('p', d.artistic);
  add('h3', 'Sources');
  const ul = add('ul');
  for (const [t, href] of d.sources) { const a = add('a', t, add('li', '', ul)) as HTMLAnchorElement; a.href = href; a.target = '_blank'; a.rel = 'noopener'; }
  sheet.showModal();
  sheet.scrollTop = 0;
  if (!calm) animate(sheet, { x: [60, 0], opacity: [0, 1], duration: 320, ease: 'outCubic' });
}
document.querySelectorAll<HTMLButtonElement>('[data-deep]').forEach((b) => { b.onclick = () => openDeep(b.dataset.deep!); });
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });

/* ---------- Loop ---------- */
document.querySelectorAll('.fact').forEach((f) => rich(f, f.textContent!));
const texts = [...document.querySelectorAll<HTMLElement>('.text')];
/** Fades passages before they reach the panel or the header, so text never overlaps text. */
function drawTexts() {
  const floor = innerHeight - $('panel').offsetHeight, ceil = 78;
  const rects = texts.map((t) => t.getBoundingClientRect());
  texts.forEach((t, i) => {
    const r = rects[i];
    // Text at rest is always shown in full.
    if (Math.abs(r.top - rest[i]) < 3) { t.style.opacity = '1'; t.style.visibility = ''; return; }
    const o = Math.max(0, Math.min(1, 1 - (r.bottom - Math.max(floor, rest[i] + r.height + 8) + 8) / 60, 1 - (Math.min(ceil, rest[i]) - r.top) / 45));
    t.style.opacity = o.toFixed(2);
    t.style.visibility = o ? '' : 'hidden';
  });
}
let lastFlash = 0, boomY = 0;
let last = performance.now(), slow = 0, frames = 0, current = '', litInk = false;
function frame(now: number, dt: number) {
  drawReadout();
  drawTexts();
  drawLabels(Math.max(mapState.mix > 0.5 ? mapState.mix * 2 - 1 : 0, state.tip > 0 ? Math.max(0, 1 - state.tip * 10) : Math.max(0, state.out * 6 - 5) * state.bell) * (narrow && !mapOpen ? 0 : 1));
  root.style.setProperty('--home', scrollY > innerHeight * 0.6 ? '1' : '0');
  if (stage) {
    if (!calm) stage.time += Math.min(dt, 60) / 1000;
    const idle = now - pointerAt > 4000 || touch && now - pointerAt > 2500;
    const tx = (idle ? (narrow ? 0 : 0.36) + (calm ? 0 : Math.sin(now * 0.00035) * (narrow ? 0.4 : 0.32)) : px) * stage.aspect;
    const ty = idle ? (narrow ? 0.42 : 0.05) + (calm ? 0 : Math.sin(now * 0.00052) * 0.28) : py;
    const f = calm ? 1 : 1 - Math.exp(-dt / 110);
    stage.lens.x += (tx - stage.lens.x) * f; stage.lens.y += (ty - stage.lens.y) * f;
    stage.sway.x += ((idle || touch || calm ? 0 : px) - stage.sway.x) * (1 - Math.exp(-dt / 400)); stage.sway.y += ((idle || touch || calm ? 0 : py) - stage.sway.y) * (1 - Math.exp(-dt / 400));
    if (state.flash > 0.5 && lastFlash <= 0.5 && state.sky < 0.1) { if (scrollY > boomY) music.boom(); }
    if (state.flash < 0.05) boomY = scrollY;
    lastFlash = state.flash;
    const L = stage.render(state, mapState.mix);
    const want = litInk ? L > 0.15 : L > 0.19;
    if (want !== litInk) { litInk = want; root.classList.toggle('lit', want); }
    if (litInk) root.style.setProperty('--ground', stage.ground()); else root.style.removeProperty('--ground');
    const dark = Math.max(state.gas, state.web, state.fabric, state.seeds, state.solar, state.earth, state.milky, state.gals, state.plasma * Math.max(0, Math.min(1, (0.8 - state.expo) / 0.2)), narrow ? state.bell : 0);
    root.style.setProperty('--shade', String(dark * (1 - mapState.mix) * (1 - Math.min(1, state.flash))));
    const sm = $('sunMark'), near = state.milky > 0.9 && !mapOpen && state.bell < 0.05;
    sm.style.opacity = near ? '1' : '0';
    if (near) { const [x, y] = stage.sunPlace(); sm.style.transform = `translate(${(x * innerWidth).toFixed(1)}px,${(y * $('view').clientHeight).toFixed(1)}px)`; }
    const k = canLight() && !touch && now - pointerAt < 4000 ? stage.nearestKnot(px, py) : null;
    const ring = $('knot');
    ring.style.opacity = k ? '1' : '0';
    if (k) ring.style.transform = `translate(${((k.x + 1) / 2) * innerWidth}px,${((1 - k.y) / 2) * innerHeight}px)`;
    $('view').style.cursor = k ? 'pointer' : '';
    if (state.lit > 0.1) put('starCount', `${stage.lit} lit so far`);
  }
}
function setHash() {
  let id = 'start';
  for (const m of marks) if (scrollY + innerHeight * 0.4 >= m.top) id = m.id;
  section = id; music.follow(id);
  if (id === current) return;
  current = id;
  try { history.replaceState(null, '', id === 'start' ? '#start' : '#' + id); } catch { /* sandboxed */ }
}
function loop(now: number) {
  requestAnimationFrame(loop);
  const dt = now - last; last = now;
  engine.update(now);
  if (playing) {
    const step = Math.min(dt, 100) / 1000;
    playV += (tourSpeed(playY) - playV) * (1 - Math.exp(-step / 0.45));
    playY += playV * step;
    runDemos(tourAt, playY); tourAt = playY;
    scrollTo({ top: playY, behavior: 'instant' });
    if (playY >= story.offsetHeight - innerHeight) { setPlaying(false); music.stop(4); }
  }
  frame(now, dt);
  // Lower the resolution if this device cannot keep up.
  if (dt < 250) { slow += dt; if (++frames === 45) {
    if (slow / 45 > 24 && dpr > 0.6) { dpr = Math.max(0.6, dpr * 0.8); stage?.resize(innerWidth, $('view').clientHeight, dpr); }
    slow = frames = 0;
  } }
}

let size = '';
addEventListener('resize', () => {
  // Phones resize as the address bar hides. Only a real change rebuilds the story.
  const s = `${innerWidth}x${touch ? Math.round(innerHeight / 160) : innerHeight}`;
  if (s !== size) { size = s; layout(); }
});
addEventListener('scroll', setHash, { passive: true });
addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id !== current && document.getElementById(id)?.tagName === 'SECTION') goTo(id, true); });

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
layout(); drawTicks();
document.fonts?.ready.then(layout); // text heights change once the font arrives
const first = location.hash.slice(1);
if (first && document.getElementById(first)?.tagName === 'SECTION') goTo(first, true);

if (new URLSearchParams(location.search).has('still')) {
  // Test hook: draw one frame on demand, with the live loop stopped.
  Object.assign(window, { still: (id: string, f = 0, t = 20, extra: Partial<State> = {}) => {
    const e = $(id), y = Math.min(e.offsetTop + f * e.offsetHeight, story.offsetHeight - innerHeight);
    scrollTo({ top: y, behavior: 'instant' });
    tl!.seek(y); Object.assign(state, extra);
    if (stage) stage.time = t;
    frame(performance.now(), 16); frame(performance.now(), 1e4);
    return { ...state, lit: stage?.lit, state };
  }, setMapMix: (v: number) => { mapState.mix = v; mapOpen = v > 0; root.classList.toggle('map', mapOpen); }, stage, lightStar, engine });
} else requestAnimationFrame(loop);
