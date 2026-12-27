/**
 * The score. Four layers of one piece play in step, and each scene sets how
 * loud each layer is, so the music follows the story at any scrolling speed.
 * Nothing is downloaded until someone turns the music on.
 */
import deep from './assets/music/deep.mp3?url';
import warm from './assets/music/warm.mp3?url';
import light from './assets/music/light.mp3?url';
import song from './assets/music/song.mp3?url';
import swell from './assets/music/swell.mp3?url';

/** Length of the loop: 64 beats at 66 a minute. Files carry half a second more at each end. */
const LOOP = (64 * 60) / 66, INSIDE = 0.25;
const LEVEL = 0.8;

/** Low strings, warm strings, harp and bells, melody. */
const MIX: Record<string, [number, number, number, number]> = {
  start: [0.5, 0.4, 0.5, 0], before: [0.75, 0, 0, 0], singularity: [0.85, 0, 0.12, 0], planck: [0.8, 0.12, 0.25, 0],
  inflation: [0.95, 0.6, 0.5, 0], ripples: [0.7, 0.55, 0.65, 0], 'hot-big-bang': [0.95, 0.85, 0.5, 0], mass: [0.7, 0.5, 0.8, 0],
  protons: [0.6, 0.5, 0.85, 0], 'matter-wins': [0.6, 0.6, 0.7, 0.4], neutrinos: [0.5, 0.5, 0.9, 0.5], nuclei: [0.6, 0.7, 0.7, 0.6],
  sound: [0.85, 0.7, 0.5, 0.4], 'first-light': [0.7, 0.9, 0.6, 0.7], 'fog-clears': [0.7, 1, 0.8, 0.95], 'even-glow': [0.5, 0.8, 0.7, 0.3],
  'dark-ages': [0.85, 0.15, 0, 0], 'hidden-hydrogen': [0.75, 0.2, 0.4, 0], 'first-stars': [0.6, 0.5, 0.85, 0.3], 'light-one': [0.6, 0.7, 1, 0.6],
  'not-yet-seen': [0.6, 0.8, 0.8, 0.8], galaxies: [0.8, 0.9, 0.8, 0.9], reionization: [0.8, 1, 0.7, 1], 'cosmic-web': [0.95, 1, 0.7, 1],
  acceleration: [0.95, 0.9, 0.6, 0.8], sun: [0.7, 0.9, 0.8, 0.9], earth: [0.6, 1, 0.9, 1], today: [0.85, 1, 0.9, 1], unknowns: [0.7, 0.6, 0.75, 0.3], end: [0.7, 0.9, 0.8, 0.7],
};

async function bytes(url: string): Promise<ArrayBuffer> {
  if (!url.startsWith('data:')) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`music ${r.status}`);
    return r.arrayBuffer();
  }
  // The one-file build carries the audio inside the page.
  const raw = atob(url.slice(url.indexOf(',') + 1)), b = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i);
  return b.buffer;
}

export class Music {
  on = false;
  private ctx?: AudioContext;
  private master?: GainNode;
  private gains: GainNode[] = [];
  private hit?: AudioBuffer;
  private loading?: Promise<void>;
  private scene = 'start';
  private quiet?: ReturnType<typeof setTimeout>;

  constructor(private changed: (state: 'on' | 'off' | 'loading' | 'failed') => void) {
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend(); else if (this.on) void this.ctx.resume();
    });
  }

  private async load(ctx: AudioContext) {
    const files = await Promise.all([deep, warm, light, song, swell].map(async (u) => ctx.decodeAudioData(await bytes(u))));
    this.hit = files.pop();
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);
    const at = ctx.currentTime + 0.1;
    this.gains = files.map((buffer, i) => {
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = buffer; s.loop = true; s.loopStart = INSIDE; s.loopEnd = INSIDE + LOOP;
      g.gain.value = (MIX[this.scene] ?? MIX.start)[i];
      s.connect(g).connect(this.master!);
      s.start(at, INSIDE);
      return g;
    });
  }

  /** Must be called from a click, or browsers keep the page silent. */
  async start() {
    if (this.on) return;
    this.on = true;
    clearTimeout(this.quiet);
    try {
      if (!this.ctx) {
        // A lower rate halves the memory the music needs on phones.
        try { this.ctx = new AudioContext({ sampleRate: 32000 }); } catch { this.ctx = new AudioContext(); }
      }
      const ctx = this.ctx;
      void ctx.resume();
      if (!this.loading) { this.changed('loading'); this.loading = this.load(ctx); }
      await this.loading;
      if (!this.on) return;
      this.fade(LEVEL, 1.1);
      this.changed('on');
    } catch (e) {
      console.warn('Music could not start', e);
      this.on = false; this.loading = undefined;
      this.changed('failed');
    }
  }

  stop(seconds = 0.5) {
    if (!this.on) return;
    this.on = false;
    this.fade(0, seconds);
    this.quiet = setTimeout(() => { if (!this.on) void this.ctx?.suspend(); }, seconds * 6000);
    this.changed('off');
  }

  private fade(to: number, tau: number) {
    if (!this.master || !this.ctx) return;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(to, this.ctx.currentTime, tau);
  }

  /** Moves the mix toward the given section. */
  follow(section: string) {
    if (section === this.scene) return;
    this.scene = section;
    const m = MIX[section] ?? MIX.start;
    if (this.ctx) this.gains.forEach((g, i) => { g.gain.cancelScheduledValues(this.ctx!.currentTime); g.gain.setTargetAtTime(m[i], this.ctx!.currentTime, 1.8); });
  }

  /** One soft swell, for the Big Bang. */
  boom() {
    if (!this.on || !this.ctx || !this.hit || !this.master) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = this.hit; g.gain.value = 1.15;
    s.connect(g).connect(this.master); s.start();
  }
}
