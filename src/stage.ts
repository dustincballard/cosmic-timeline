/**
 * Everything drawn on the canvas. The stage holds no story state of its own:
 * render() draws whatever State it is given, so scrolling backwards, jumping
 * and deep links all work the same way as scrolling forwards.
 */
import * as THREE from 'three';
import { blackbody, growthAt, thermalAt, YEAR } from './cosmology';
import { along, ERAS } from './eras';
import { noiseTexture } from './noise';
import { Post } from './post';
import { GRID, makeField, WEB_BOX, type Peak } from './structure';
import * as S from './shaders';
import patchUrl from './assets/cmb-patch.webp?inline';

/** Story state. Layer weights run from 0 (off) to 1 (on). */
export const initial = {
  logt: -52,      // log10 of age in years
  bell: 1,        // the map
  tip: 0,         // camera path to the narrow end
  out: 0,         // camera path back out of the wide end
  fabric: 0,      // space itself: foam and ripples
  foam: 1,        // how violently it churns
  zoom: 0,        // doublings during inflation
  patch: -9,      // log2 of the on-screen radius of our visible universe
  rush: 0,        // streaks during inflation
  seed: 0,        // light of the first point
  flash: 0,
  seeds: 0,       // the ripples as a landscape
  rise: 0,
  plasma: 0,
  expo: 0.2,      // exposure of the plasma
  sound: 0,
  soundR: 0,      // radius reached by the sound waves
  matter: 0,      // quarks, protons, nuclei, atoms
  dolly: 0,       // camera moves in among the particles
  scale: 1,       // size at which particles are drawn
  race: 0,        // massless streaks
  higgs: 0,
  had: 0,         // quarks bound in threes
  solid: 0,
  anti: 0,        // weight of antimatter pairs
  ann: 0,         // share of pairs that have met
  ghost: 0,       // neutrino streaks
  elec: 0,
  fuse: 0,
  bind: 0,
  rays: 0,
  sky: 0,         // even glow
  map: 0,         // CMB contrast view
  gas: 0,
  lens: 0,
  lit: 0,
  drift: 0,
  shell: 1,
  gals: 0,        // young galaxies
  galT: 0,
  haze: 0,        // neutral gas between galaxies
  ion: 0,         // share of space that is clear
  web: 0,
  fly: 0,
  stretch: 1,
  field: 0,       // distant stars
  solar: 0,
  disc: 0,
  clear: 0,
  earth: 0,
  turn: 0,
  milky: 0,
  orbit: 0,
};
export type State = typeof initial;

const HALF = 5;
const bellX = (u: number) => (u - 0.5) * 2 * HALF;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Bell radius. Drawn for shape: real growth spans far too many powers of ten. */
const bellR = (u: number) => 0.015 + 0.44 * smooth(-0.005, 0.05, u) + 0.72 * smooth(0, 0.42, u) + 0.12 * smooth(0.3, 0.7, u) + 0.85 * smooth(0.6, 1.08, u) ** 1.5;

/** Growth near the first stars is exaggerated so threads show. Stated in the interface. */
const BOOST = 2;
/** Overdensity at which a clump collapses in linear theory. */
const COLLAPSE = 1.686;
const PLANETS = [0.62, 0.86, 1.14, 1.5, 2.45, 3.25, 4.0, 4.65];
const PLANET_R = [0.022, 0.034, 0.036, 0.027, 0.12, 0.1, 0.062, 0.06];

export class Stage {
  renderer: THREE.WebGLRenderer;
  private post: Post;
  private vol: THREE.WebGLRenderTarget;
  private scenes: Record<string, THREE.Scene> = {};
  private flat = new THREE.Camera();
  private bellCam = new THREE.PerspectiveCamera(32, 1, 0.05, 80);
  private bitCam = new THREE.PerspectiveCamera(50, 1, 0.1, 60);
  private gasCam = new THREE.PerspectiveCamera(58, 1, 0.004, 4);
  private galCam = new THREE.PerspectiveCamera(40, 1, 0.05, 60);
  private u: Record<string, THREE.IUniform> = {};
  private webU: Record<string, THREE.IUniform> = {};
  private mats: Record<string, THREE.RawShaderMaterial> = {};
  private peaks: Peak[];
  private young: THREE.Group[] = [];
  private milky!: THREE.Group;
  private volScale: number;
  /** Stars lit by hand: 0 to 1, animated by the interface. */
  manual = Array.from({ length: S.MAX_STARS }, () => ({ v: 0, flash: 0 }));
  /** Sound waves started by hand. */
  clicks: THREE.Vector4[] = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0));
  contrast = 0;
  showAll = 0;
  lens = new THREE.Vector2(0.3, 0);
  /** Gentle camera shift that follows the pointer. */
  sway = new THREE.Vector2();
  time = 0;
  aspect = 1;
  textX = -2;
  textY = -2;
  lit = 0;

  constructor(canvas: HTMLCanvasElement, private small: boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // post.ts encodes for the screen
    this.post = new Post(this.renderer, small ? 0 : 4);
    this.volScale = small ? 0.34 : 0.5;
    this.vol = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    const u = (v: unknown): THREE.IUniform => ({ value: v });
    const patch = new THREE.TextureLoader().load(patchUrl);
    patch.wrapS = patch.wrapT = THREE.RepeatWrapping;
    patch.minFilter = THREE.LinearMipmapLinearFilter;

    const near = makeField(7, GRID, undefined, true), web = makeField(23, GRID, WEB_BOX);
    this.peaks = this.pickPeaks(near.peaks);
    const vecs = () => Array.from({ length: S.MAX_STARS }, () => new THREE.Vector4(0, 0, 0, 0));
    this.u = {
      uTime: u(0), uPx: u(1), uAspect: u(1), uNoise: u(noiseTexture()), uPatchTex: u(patch), uVol: u(this.vol.texture),
      uOffX: u(0), uOffY: u(0), uFoam: u(1), uZoom: u(0), uPatch: u(0), uSeed: u(0), uRush: u(0), uRise: u(0), uHero: u(new THREE.Vector4(1.15, 0.2, 0.3, 2)), uEye: u(V(0, 0, 0)), uHeroRot: u(new THREE.Matrix3()), uGView: u(new THREE.Matrix4()), uGProj: u(new THREE.Matrix4()),
      uTint: u(new THREE.Vector3()), uExp: u(1), uTurb: u(1), uSound: u(0), uSoundR: u(0), uClicks: u(this.clicks),
      uBright: u(0), uMap: u(0), uContrast: u(0), uTextX: u(-2), uTextY: u(-2),
      uSpread: u(16), uHad: u(0), uFuse: u(0), uBind: u(0), uAnn: u(0), uHiggs: u(0), uScale: u(1), uSolid: u(0),
      uField: u(this.volume(near.data, THREE.RGBAFormat)), uOrder: u(this.volume(near.order, THREE.RedFormat)), uD: u(0), uCam: u(V(0, 0, 0)),
      uLens: u(this.lens), uLensR: u(0.42), uLensOn: u(0), uAll: u(0), uGas: u(0), uLit: u(0), uWeb: u(0), uStretch: u(1),
      uStars: u(vecs()), uGlow: u(vecs()), uShell: u(1), uIon: u(0), uInvView: u(new THREE.Matrix4()), uInvProj: u(new THREE.Matrix4()),
      uDisc: u(0), uClear: u(0), uPlanets: u(PLANETS), uPl: u(Array.from({ length: 8 }, () => new THREE.Vector4())), uTurn: u(0),
      uRings: u(ERAS.map((e) => e.u)), uNow: u(1), uNowCol: u(V(0, 0, 0)),
    };
    for (const k of ['Fabric', 'Plasma', 'Sky', 'Matter', 'Elec', 'Anti', 'Rays', 'Race', 'Ghost', 'Gas', 'Haze', 'Web', 'Field', 'Solar', 'Earth', 'Milky', 'Young', 'Bell', 'Seeds']) this.u['a' + k] = u(0);
    this.webU = { uField: u(this.volume(web.data, THREE.RGBAFormat)), uD: u(0), uCam: u(V(0.5, 0.5, 0.5)), uWeb: u(1), uGas: u(1), uStretch: u(1) };

    for (const n of ['fabric', 'plasma', 'sky', 'haze', 'copy', 'nebula', 'seeds', 'hero', 'field', 'earth', 'bits', 'space', 'web', 'gals', 'milky', 'solar', 'bell']) this.scenes[n] = new THREE.Scene();
    const opaque = { blending: THREE.NoBlending } as const;
    this.full('fabric', S.fabricFrag, 'aFabric');
    this.full('plasma', S.plasmaFrag, 'aPlasma', opaque);
    this.full('sky', S.skyFrag, 'aSky');
    this.full('haze', S.hazeFrag, 'aHaze', opaque);
    this.full('copy', S.copyFrag, 'aHaze');
    this.full('nebula', S.nebulaFrag, 'aSolar', opaque);
    this.full('field', S.starfieldFrag, 'aField');
    this.full('earth', S.earthFrag, 'aEarth', { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.full('hero', S.youngFrag, 'aYoung', opaque);
    this.buildSeeds();
    this.buildMatter();
    this.buildGas(small ? 58 : 92);
    this.buildGalaxies();
    this.buildSolar();
    this.buildBell();
  }

  private volume(data: Float32Array, format: THREE.PixelFormat) {
    const h = new Uint16Array(data.length);
    for (let i = 0; i < h.length; i++) h[i] = THREE.DataUtils.toHalfFloat(data[i]);
    const t = new THREE.Data3DTexture(h, GRID, GRID, GRID);
    t.format = format as THREE.AnyPixelFormat; t.type = THREE.HalfFloatType;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    return t;
  }

  private mat(vert: string, frag: string, alpha: string, extra: Partial<THREE.ShaderMaterialParameters> = {}, own: Record<string, THREE.IUniform> = {}) {
    return new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: this.head(vert), fragmentShader: frag,
      uniforms: { ...this.u, uAlpha: this.u[alpha], ...own },
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, ...extra,
    });
  }
  /** Declares the three.js built-ins a raw shader uses. */
  private head(v: string) {
    const d: [string, string][] = [['projectionMatrix', 'uniform mat4'], ['modelViewMatrix', 'uniform mat4'], ['viewMatrix', 'uniform mat4'], ['normalMatrix', 'uniform mat3'], ['normal', 'in vec3']];
    let out = 'precision highp float;\n';
    for (const [n, t] of d) if (new RegExp(`\\b${n}\\b`).test(v)) out += `${t} ${n};\n`;
    if (!/in vec2 position/.test(v) && /\bposition\b/.test(v)) out += 'in vec3 position;\n';
    return out + v;
  }
  private add(scene: string, o: THREE.Object3D, order = 0) {
    o.frustumCulled = false; o.renderOrder = order;
    const g = (o as THREE.Mesh).geometry;
    if (g) g.boundingSphere = new THREE.Sphere();
    this.scenes[scene].add(o);
    return o;
  }
  private full(scene: string, frag: string, alpha: string, extra: Partial<THREE.ShaderMaterialParameters> = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.add(scene, new THREE.Mesh(g, this.mat(S.fullVert, frag, alpha, extra)));
  }
  private points(attrs: Record<string, [Float32Array, number]>, n: number, m: THREE.Material) {
    const g = new THREE.BufferGeometry();
    for (const k in attrs) g.setAttribute(k, new THREE.BufferAttribute(...attrs[k]));
    g.setDrawRange(0, n);
    return new THREE.Points(g, m);
  }
  private quads(n: number) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.instanceCount = n;
    return g;
  }

  private buildSeeds() {
    const n = this.small ? 150 : 260, w = 26, p: number[] = [], idx: number[] = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      p.push((i / n - 0.5) * w, (j / n - 1) * w * 0.85 + 4);
      if (i < n && j < n) { const k = j * (n + 1) + i; idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 2));
    g.setIndex(idx);
    this.add('seeds', new THREE.Mesh(g, this.mat(S.seedVert, S.seedFrag, 'aSeeds', { side: THREE.DoubleSide, depthTest: true, depthWrite: true, blendDst: THREE.OneMinusSrcAlphaFactor })));
  }

  private buildMatter() {
    const G = this.small ? 20 : 34, over = { blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: true } as const;
    const kinds: [string, number, number, string][] = [['quark', 0, G * 48, 'aMatter'], ['nucleon', 1, G * 16, 'aMatter'], ['electron', 2, G * 14, 'aElec'], ['anti', 3, G * 26, 'aAnti']];
    kinds.forEach(([name, kind, n, alpha], i) => {
      const ids = Float32Array.from({ length: n }, (_, k) => k);
      const m = this.mat(S.matterVert, S.matterFrag, alpha, { ...over, depthWrite: kind !== 1 }, { uKind: { value: kind } });
      this.mats[name] = m;
      // Glass shells are drawn after what they hold.
      this.add('bits', this.points({ aId: [ids, 1] }, n, m), [2, 4, 1, 3][i]);
    });
    const rays = (count: number, alpha: string, order: number, own: Record<string, number>) => {
      const segs = 10, r = this.quads(segs * count), a = new Float32Array(segs * count * 2);
      r.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 1, -1, 1, 1, 0, 1]), 2));
      for (let i = 0; i < segs * count; i++) { a[2 * i] = Math.floor(i / segs); a[2 * i + 1] = i % segs; }
      r.setAttribute('aSeg', new THREE.InstancedBufferAttribute(a, 2));
      const u: Record<string, THREE.IUniform> = {};
      for (const k in own) u[k] = { value: own[k] };
      const m = this.mat(S.rayVert, S.rayFrag, alpha, { side: THREE.DoubleSide }, u);
      this.add('bits', new THREE.Mesh(r, m), order);
      return m;
    };
    this.mats.rays = rays(this.small ? 90 : 150, 'aRays', 5, { uFree: 0, uSpeed: 1, uWidth: 1, uStyle: 0, uSlow: 1 });
    this.mats.race = rays(this.small ? 160 : 280, 'aRace', 6, { uFree: 1, uSpeed: 1.6, uWidth: 1.15, uStyle: 2, uSlow: 1.5 });
    rays(this.small ? 110 : 190, 'aGhost', 7, { uFree: 1, uSpeed: 1.9, uWidth: 0.6, uStyle: 1, uSlow: 2.6 });
  }

  private buildGas(n: number) {
    const q = new Float32Array(n ** 3 * 3);
    let s = 1, i = 0;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 1.3;
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      q[i++] = (x + 0.5 + rnd()) / n; q[i++] = (y + 0.5 + rnd()) / n; q[i++] = (z + 0.5 + rnd()) / n;
    }
    this.add('space', this.points({ aQ: [q, 3] }, n ** 3, this.mat(S.gasVert, S.gasFrag, 'aGas')));
    this.add('web', this.points({ aQ: [q, 3] }, n ** 3, this.mat(S.gasVert, S.gasFrag, 'aWeb', {}, this.webU)));
    this.add('space', new THREE.Mesh(this.quads(S.MAX_STARS), this.mat(S.starVert, S.starFrag, 'aGas')), 1);
  }

  private galaxy(scene: string, alpha: string, n: number, irr: number, seed: number) {
    const g = new THREE.Group(), own = { uIrr: { value: irr }, uSeedG: { value: seed } };
    const over = { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide } as const;
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat(S.discGalVert, S.discGalFrag, alpha, over, own));
    let s = 7 + seed * 13;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(6.2832 * rnd());
    const a = new Float32Array(n * 4), b = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const bulge = rnd() < 0.16, bar = !bulge && rnd() < 0.12;
      let r: number, t: number, z: number;
      if (bulge) { r = Math.abs(gauss()) * 0.075; t = rnd() * 6.2832; z = gauss() * 0.045; }
      else if (bar) { const l = (rnd() * 2 - 1) * 0.24, w = gauss() * 0.03; r = Math.hypot(l, w); t = Math.atan2(w, l) + 0.55; z = gauss() * 0.02; }
      else {
        r = Math.min(1, 0.08 - Math.log(1 - rnd() * 0.985) * 0.235);
        // Must match the arm phase in the disc shader: angle = 3.4 ln r, two main arms.
        const on = rnd() < 0.68;
        t = 3.4 * Math.log(Math.max(r, 0.02)) + (on ? Math.floor(rnd() * 2) * Math.PI + gauss() * 0.3 : rnd() * 6.2832);
        z = gauss() * 0.011;
      }
      a.set([r, t, z, smooth(1, 0.75, r)], i * 4); b[i] = rnd();
    }
    const pts = this.points({ aG: [a, 4], aS: [b, 1] }, n, this.mat(S.starsGalVert, S.gasFrag, alpha, {}, own));
    for (const o of [disc, pts]) { o.frustumCulled = false; o.geometry.boundingSphere = new THREE.Sphere(); }
    disc.renderOrder = seed * 2; pts.renderOrder = seed * 2 + 1;
    g.add(disc, pts);
    this.scenes[scene].add(g);
    return g;
  }
  private buildGalaxies() {
    const n = this.small ? 2600 : 6500;
    const at: [number, number, number, number][] = [[1.15, 0.2, 0.3, 2], [4.2, 2.0, -5, 0.9], [-1.4, -2.3, -5, 0.8], [3.7, -1.9, -4, 0.7], [-1.9, 2.0, -7, 0.9], [1.0, 2.9, -8, 1.0]];
    at.forEach(([x, y, z, k], i) => {
      const g = this.galaxy('gals', 'aYoung', n, 1, i + 1);
      g.position.set(x, y, z); g.scale.setScalar(k); g.rotation.set(0.5 + i, i * 1.3, i * 0.8);
      if (!i) g.children[0].visible = false; // drawn as a volume instead
      this.young.push(g);
    });
    this.milky = this.galaxy('milky', 'aMilky', this.small ? 32000 : 110000, 0, 0);
  }

  private buildSolar() {
    const n = this.small ? 14000 : 46000, a = new Float32Array(n * 4), b = new Float32Array(n);
    let s = 91;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(6.2832 * rnd());
    for (let i = 0; i < n; i++) { a.set([0.35 + 4.9 * rnd() ** 0.8, rnd() * 6.2832, gauss() * 0.03, 0], i * 4); b[i] = rnd(); }
    const over = { blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide } as const;
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat(S.discGalVert, S.gasDiscFrag, 'aSolar', over));
    disc.scale.set(5.2, 1, 5.2);
    this.add('solar', disc, 0);
    this.add('solar', this.points({ aG: [a, 4], aS: [b, 1] }, n, this.mat(S.dustVert, S.gasFrag, 'aSolar')), 1);
    this.mats.sun = this.mat(S.sunVert, S.sunFrag, 'aSolar', over, { uR: { value: 0.2 }, uOn: { value: 1 } });
    this.add('solar', new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mats.sun), 2);
    this.add('solar', new THREE.Mesh(this.quads(8), this.mat(S.planetVert, S.planetFrag, 'aSolar', { blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor })), 3);
  }

  private buildBell() {
    const A = 420, B = 160, pos: number[] = [], nor: number[] = [], aS: number[] = [], idx: number[] = [];
    for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) {
      const u = (i / A) ** 1.35, t = (j / B) * Math.PI * 2, r = bellR(u), e = 1e-3;
      const slope = (bellR(u + e) - bellR(u - e)) / (2 * e) / (2 * HALF), l = Math.hypot(1, slope);
      pos.push(bellX(u), r * Math.cos(t), r * Math.sin(t));
      nor.push(-slope / l, Math.cos(t) / l, Math.sin(t) / l);
      aS.push(u, j / B);
      if (i < A && j < B) { const k = i * (B + 1) + j; idx.push(k, k + 1, k + B + 1, k + 1, k + B + 2, k + B + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 2));
    g.setIndex(idx);
    this.add('bell', new THREE.Mesh(g, this.mat(S.bellVert, S.bellFrag, 'aBell', { side: THREE.DoubleSide })), 0);

    const cmb = ERAS.find((e) => e.id === 'first-light')!.u;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 96), this.mat(S.discVert, S.discFrag, 'aBell', { side: THREE.DoubleSide, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    disc.scale.setScalar(bellR(cmb) * 0.995);
    disc.rotation.y = Math.PI / 2;
    disc.position.x = bellX(cmb);
    this.add('bell', disc, 1);

    // Galaxies keep their comoving places, so clusters form streams through time.
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(6.2832 * rnd());
    const nodes = Array.from({ length: 150 }, () => ({ r: Math.sqrt(rnd()) * 0.93, t: rnd() * 6.2832, w: rnd() ** 3 }));
    const N = 13000, a = new Float32Array(N * 4), b = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const star = i < 4400;
      const u = star ? 0.335 + 0.2 * rnd() ** 1.7 : 0.4 + 0.6 * rnd() ** 0.9;
      let c = nodes[Math.floor(rnd() * 150)];
      for (let k = 0; k < 3 && rnd() > c.w * 2; k++) c = nodes[Math.floor(rnd() * 150)];
      const sp = star ? 0.13 : 0.15 - 0.09 * u;
      let y = c.r * Math.cos(c.t) + gauss() * sp, z = c.r * Math.sin(c.t) + gauss() * sp;
      const l = Math.hypot(y, z);
      if (l > 0.97) { y *= 0.95 / l; z *= 0.95 / l; }
      const R = bellR(u);
      a.set([bellX(u), y * R, z * R, star ? 0.018 + 0.03 * rnd() ** 4 : 0.022 + 0.17 * rnd() ** 9 * (0.4 + u) + 0.03 * u * rnd()], i * 4);
      b.set([u, rnd(), rnd(), star ? 0 : 1], i * 4);
    }
    this.add('bell', this.points({ aA: [a, 4], aB: [b, 4] }, N, this.mat(S.galVert, S.galFrag, 'aBell')), 2);
  }

  resize(w: number, h: number, dpr: number) {
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    const W = this.renderer.domElement.width, H = this.renderer.domElement.height;
    this.post.resize(W, H);
    this.vol.setSize(Math.ceil(W * this.volScale), Math.ceil(H * this.volScale));
    this.aspect = w / h;
    for (const c of [this.bellCam, this.bitCam, this.gasCam, this.galCam]) { c.aspect = this.aspect; c.updateProjectionMatrix(); }
    this.u.uAspect.value = this.aspect;
    this.u.uSpread.value = Math.max(6, 9 * this.aspect);
  }

  get tall() { return this.aspect < 0.85; }

  private aimBell(tip: number, out: number, map: boolean) {
    const tall = this.tall, s = Math.sin(this.time * 0.08) * 0.8 + this.sway.x * 0.9;
    // On tall screens the bell stands up, with the present at the top.
    const far = tall ? (9.8 / Math.tan(THREE.MathUtils.degToRad(16))) * (map ? 0.84 : 0.72) : Math.max(13.2, 21.5 / this.aspect);
    const start = tall ? V(-2.6, 3.5, far) : V(8.6 + s, 3.4 + this.sway.y * 0.5, far);
    const aim = tall ? V(map ? -0.35 : -1.9, 0.1, 0) : V(0.05, 0.3, 0);
    let up = 1;
    this.bellCam.position.copy(start);
    if (map) { /* stay outside */ }
    else if (tip > 0) {
      // Forward in the story means moving to the narrow end, where time starts.
      new THREE.CatmullRomCurve3([start, V(-1.5, 1.5, 7.5), V(-6.6, 0.45, 2.6), V(-5.9, 0.02, 0.34)], false, 'centripetal').getPoint(tip, this.bellCam.position);
      aim.lerp(V(-5, 0, 0), smooth(0, 0.55, tip));
      up = smooth(0, 0.35, tip);
    } else if (out < 1) {
      new THREE.CatmullRomCurve3([V(3.4, 0, 0), V(7.4, 0.2, 0.6), V(11.5, 1.8, 6.5), start], false, 'centripetal').getPoint(out, this.bellCam.position);
      aim.lerp(V(-3, 0, 0), 1 - smooth(0.35, 1, out));
      up = 1 - smooth(0.45, 1, out);
    } else up = 0;
    if (!tall) up = 1;
    this.bellCam.up.set(1 - up, up + 1e-4, 0).normalize();
    // On phones, move the open map left to leave room for its labels.
    if (tall && map) this.bellCam.setViewOffset(100, 100, 15, 0, 100, 100); else this.bellCam.clearViewOffset();
    this.bellCam.lookAt(aim);
    this.bellCam.updateMatrixWorld();
  }

  /** Screen position (0 to 1) of an era's ring on the map. */
  project(uPos: number, top: boolean): [number, number] {
    const r = bellR(uPos), v = V(bellX(uPos), top ? r : -r, 0).project(this.bellCam);
    return [v.x / 2 + 0.5, 0.5 - v.y / 2];
  }
  /** Screen position of the Sun in the Milky Way: 8.2 of about 13.4 kiloparsecs from the center. */
  sunPlace(): [number, number] {
    const v = V(0.61 * Math.cos(1.3), 0, 0.61 * Math.sin(1.3)).applyMatrix4(this.milky.matrixWorld).project(this.galCam);
    return [v.x / 2 + 0.5, 0.5 - v.y / 2];
  }

  /** The densest clumps that this scene's camera will actually pass. */
  private pickPeaks(all: Peak[]) {
    this.origin = all[0].q;
    const D = growthAt(1 / 21) * BOOST, c = this.camAt(0.6), w = (v: number) => v - Math.floor(v + 0.5);
    const out: Peak[] = [];
    for (const p of all) {
      const [x, y, z] = [0, 1, 2].map((i) => w(p.q[i] + p.psi[i] * D - c[i]));
      const sx = x / -z - 0.05, sy = y / -z;
      if (z < -0.09 && z > -0.44 && sx > -0.45 && sx < 0.8 && Math.abs(sy) < 0.5
        && out.every((o) => Math.hypot(...[0, 1, 2].map((i) => w(o.q[i] + o.psi[i] * D - p.q[i] - p.psi[i] * D))) > 0.06)) out.push(p);
      if (out.length === S.MAX_STARS) break;
    }
    return out;
  }
  private origin: number[] = [0, 0, 0];
  private camAt(drift: number) {
    const o = this.origin;
    return [o[0] - 0.05 + drift * 0.03, o[1] + 0.02 - drift * 0.02, o[2] + 0.34 - drift * 0.13];
  }
  private knot: THREE.Vector3[] = [];

  /** Nearest dark knot to a point in normalized device coordinates. */
  nearestKnot(x: number, y: number, max = 0.4): { i: number; x: number; y: number } | null {
    let best: { i: number; x: number; y: number } | null = null, d0 = max;
    const st = this.u.uStars.value as THREE.Vector4[], v = V(0, 0, 0);
    this.peaks.forEach((_, i) => {
      const p = this.knot[i];
      if (st[i].w > 0 || !p || p.length() > 0.42) return;
      v.copy(p).applyMatrix4(this.gasCam.matrixWorldInverse);
      if (v.z > -0.06) return;
      v.applyMatrix4(this.gasCam.projectionMatrix);
      if (Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.9) return;
      const d = Math.hypot((v.x - x) * this.aspect, v.y - y);
      if (d < d0) { d0 = d; best = { i, x: v.x, y: v.y }; }
    });
    return best;
  }

  private nextClick = 0;
  /** Starts a sound wave in the plasma at a point on screen. */
  ping(x: number, y: number) {
    const c = this.clicks[this.nextClick++ % 4], d = V(x * this.aspect * 0.62, y * 0.62, -1).normalize().multiplyScalar(2.4);
    c.set(d.x, d.y, d.z, 0.02);
    return c;
  }

  private draw(scene: string, cam: THREE.Camera, to: THREE.WebGLRenderTarget = this.post.hdr) {
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.scenes[scene], cam);
  }
  /** Draws a costly full-screen layer at reduced size, then lays it over the picture. */
  private drawVolume(scene: string, veil: boolean) {
    this.renderer.setRenderTarget(this.vol);
    this.renderer.clear();
    this.draw(scene, this.flat, this.vol);
    const m = (this.scenes.copy.children[0] as THREE.Mesh).material as THREE.RawShaderMaterial;
    m.blendDst = veil ? THREE.SrcAlphaFactor : THREE.OneFactor;
    this.draw('copy', this.flat);
  }

  /** Backdrop color for the panel while the scene is bright. */
  ground() {
    const t = this.u.uTint.value as THREE.Vector3, e = (v: number) => Math.round(255 * Math.min(1, v * 0.92) ** (1 / 2.2));
    return `${e(t.x)} ${e(t.y)} ${e(t.z)}`;
  }

  /** Returns the brightness behind the text, for choosing ink. */
  render(s: State, mapMix: number): number {
    const u = this.u, seconds = 10 ** s.logt * YEAR, { T, a } = thermalAt(Math.max(1e-33, seconds));
    const bell = Math.max(s.bell, mapMix), on = 1 - smooth(0, 0.7, bell);
    const tint = blackbody(clamp(T, 700, 4e4));
    // Exposure is adjusted for the screen; the hue is the real one.
    const bright = 0.92 * smooth(640, 2700, T) ** 1.6;
    const set = (k: string, v: number) => { u[k].value = v; };
    (u.uTint.value as THREE.Vector3).set(...tint);
    set('uTime', this.time); set('uPx', this.renderer.domElement.height);
    const offX = this.tall ? 0 : 0.36 * this.aspect * 0.8, offY = this.tall ? 0.36 : 0.04;
    set('uOffX', offX); set('uOffY', offY);
    set('uFoam', s.foam); set('uZoom', s.zoom); set('uPatch', 2 ** s.patch); set('uSeed', s.seed); set('uRush', s.rush);
    set('uExp', s.expo * (s.expo > 0.5 ? smooth(640, 2700, T) : 1)); set('uTurb', 1); set('uSound', s.sound); set('uSoundR', s.soundR);
    set('uBright', bright); set('uMap', s.map); set('uContrast', this.contrast); set('uTextX', this.textX); set('uTextY', this.textY);
    set('uHad', s.had); set('uFuse', s.fuse); set('uBind', s.bind); set('uAnn', s.ann); set('uHiggs', s.higgs); set('uScale', s.scale); set('uSolid', s.solid);
    this.mats.rays.uniforms.uFree.value = s.bind;
    this.mats.race.uniforms.uSpeed.value = 1.6;
    this.mats.nucleon.depthWrite = s.solid > 0.5;
    set('uLensOn', s.lens); set('uAll', this.showAll * s.lens); set('uGas', 1); set('uLit', s.lit); set('uLensR', this.tall ? 0.3 : 0.46);
    set('uShell', s.shell); set('uIon', s.ion); set('uDisc', s.disc); set('uClear', s.clear); set('uTurn', s.turn);
    const A: Record<string, number> = { Fabric: s.fabric, Plasma: s.plasma, Sky: s.sky, Matter: s.matter, Elec: s.elec, Anti: s.anti, Rays: s.rays, Race: s.race, Ghost: s.ghost, Gas: s.gas, Haze: s.haze, Web: s.web, Field: s.field, Solar: s.solar, Earth: s.earth, Milky: s.milky, Young: s.gals, Seeds: s.seeds };
    for (const k in A) set('a' + k, A[k] * on);
    set('aBell', smooth(0.15, 1, bell));
    set('uNow', s.logt < -50.6 ? 0.002 : along(10 ** s.logt, (e) => e.u));
    const nc = blackbody(clamp(T, 1400, 3e4));
    (u.uNowCol.value as THREE.Vector3).set(...nc).lerp(V(0.75, 0.85, 1), smooth(7.5, 8.2, s.logt));

    const r = this.renderer, vis = (k: string) => u['a' + k].value > 0.002;
    r.setRenderTarget(this.post.hdr);
    r.clear();
    if (on > 0.001) {
      if (vis('Field')) this.draw('field', this.flat);
      if (vis('Fabric')) this.draw('fabric', this.flat);
      if (vis('Seeds')) {
        set('uRise', s.rise);
        this.galCam.position.set(this.sway.x * 0.4, 2.5 - s.rise * 0.35 + this.sway.y * 0.2, 5.2 - s.rise * 1.2);
        this.galCam.lookAt((this.tall ? 0 : -0.7) + this.sway.x * 0.2, this.tall ? -1.6 : -0.15, -2.5);
        this.draw('seeds', this.galCam);
      }
      if (vis('Sky') && bright > 0.002) this.draw('sky', this.flat);
      if (vis('Plasma')) this.drawVolume('plasma', false);
      if (['Matter', 'Anti', 'Rays', 'Race', 'Ghost', 'Elec'].some(vis)) {
        this.bitCam.position.set(this.sway.x * 0.35, this.sway.y * 0.25, 6 - s.dolly * 1.5);
        this.bitCam.lookAt(0, 0, 0);
        this.draw('bits', this.bitCam);
      }
      if (vis('Gas') || vis('Haze')) {
        this.placeStars(s, a);
        if (vis('Gas')) this.draw('space', this.gasCam);
        if (vis('Haze')) {
          (u.uInvView.value as THREE.Matrix4).copy(this.gasCam.matrixWorld);
          (u.uInvProj.value as THREE.Matrix4).copy(this.gasCam.projectionMatrixInverse);
          this.drawVolume('haze', true);
        }
      }
      if (vis('Young')) {
        this.galCam.position.set((this.tall ? 1.05 : 0.1) + this.sway.x * 0.3, (this.tall ? -0.75 : 0) + this.sway.y * 0.2, 5.6 - s.galT * 1.9);
        this.galCam.lookAt(this.tall ? 1.05 : 0.1, this.tall ? -0.75 : 0, -2);
        this.young.forEach((g, i) => { g.rotation.y = i * 1.3 + this.time * 0.03 + s.galT * 0.5; });
        this.galCam.updateMatrixWorld();
        const hero = this.young[0];
        hero.updateMatrixWorld();
        (u.uHeroRot.value as THREE.Matrix3).setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(hero.rotation)).transpose();
        (u.uEye.value as THREE.Vector3).copy(this.galCam.position);
        (u.uGView.value as THREE.Matrix4).copy(this.galCam.matrixWorld);
        (u.uGProj.value as THREE.Matrix4).copy(this.galCam.projectionMatrixInverse);
        this.drawVolume('hero', true);
        this.draw('gals', this.galCam);
      }
      if (vis('Web')) {
        this.webU.uD.value = growthAt(a);
        this.webU.uStretch.value = s.stretch;
        (this.webU.uCam.value as THREE.Vector3).set(0.5 + s.fly * 0.05, 0.52, 0.8 - s.fly * 0.32);
        this.aimGas(s.fly * 0.35);
        this.draw('web', this.gasCam);
      }
      if (vis('Solar')) {
        if (s.disc < 0.62) this.drawVolume('nebula', true);
        this.drawSolar(s);
      }
      if (vis('Earth')) this.draw('earth', this.flat);
      if (vis('Milky')) {
        const d = 2.55 - s.orbit * 0.35, e = 0.62 + s.orbit * 0.4 + this.sway.y * 0.08, x = this.tall ? 0 : -0.62, y = this.tall ? -0.42 : 0;
        this.galCam.position.set(x + Math.sin(this.sway.x * 0.15) * d * 0.3, y + Math.sin(e) * d, Math.cos(e) * d);
        this.galCam.lookAt(x, y, 0);
        this.galCam.updateMatrixWorld();
        this.milky.scale.setScalar(this.tall ? 0.62 : 1.12);
        this.draw('milky', this.galCam);
      }
    }
    if (u.aBell.value > 0.001) {
      this.aimBell(mapMix > s.bell ? 0 : s.tip, mapMix > s.bell ? 1 : s.out, mapMix > s.bell);
      this.draw('bell', this.bellCam);
    }
    this.post.flash = s.flash * on;
    // Wide even glows need no extra bloom.
    this.post.glow = 1.15 - 0.75 * Math.max(s.sky * bright, s.expo > 0.5 ? s.plasma : 0) * on;
    this.post.vignette = 0.75 * (1 - Math.max(s.sky * smooth(0, 0.3, bright), s.expo > 0.5 ? s.plasma : 0) * on);
    this.post.finish(this.time);
    const L = 0.2126 * tint[0] + 0.7152 * tint[1] + 0.0722 * tint[2];
    return (Math.max(L * bright * s.sky, s.plasma * smooth(0.5, 0.9, s.expo) * L * bright * 0.8) + s.flash) * on;
  }

  private aimGas(turn: number) {
    this.gasCam.position.set(0, 0, 0);
    this.gasCam.rotation.set(Math.sin(this.time * 0.05) * 0.015 + this.sway.y * 0.05, turn - 0.1 + Math.sin(this.time * 0.037) * 0.02 - this.sway.x * 0.07, 0);
    this.gasCam.updateMatrixWorld();
  }

  private placeStars(s: State, a: number) {
    // Hold growth once the bubbles take over, so knots do not overshoot.
    const D = Math.min(growthAt(a), growthAt(1 / 17)) * BOOST, st = this.u.uStars.value as THREE.Vector4[], gl = this.u.uGlow.value as THREE.Vector4[];
    const cam = this.u.uCam.value as THREE.Vector3;
    cam.fromArray(this.camAt(s.drift));
    this.aimGas(Math.min(s.drift, 1.6) * 0.25);
    this.u.uD.value = D;
    const w = (v: number) => v - Math.floor(v + 0.5);
    this.lit = 0;
    this.peaks.forEach((p, i) => {
      const x = w(p.q[0] + p.psi[0] * D - cam.x), y = w(p.q[1] + p.psi[1] * D - cam.y), z = w(p.q[2] + p.psi[2] * D - cam.z);
      (this.knot[i] ??= V(0, 0, 0)).set(x, y, z);
      // A clump lights up when its linear overdensity passes the collapse threshold.
      const auto = Math.max(clamp(((p.delta * D) / COLLAPSE - 1) / 0.32), smooth(0.02 + i * 0.012, 0.12 + i * 0.012, s.ion) * 0.7);
      const m = this.manual[i], v = Math.max(auto, m.v) * s.lit;
      if (v > 0.01) this.lit++;
      const fade = smooth(0.5, 0.36, Math.hypot(x, y, z));
      st[i].set(x, y, z, v > 0.002 ? 0.012 + 0.05 * Math.sqrt(v) * (0.7 + 0.5 * ((i * 0.618) % 1)) : 0);
      gl[i].set(Math.min(1, v * 5) * fade, m.flash, 0, i);
    });
  }

  private drawSolar(s: State) {
    const sun = this.mats.sun.uniforms, el = 0.34 + s.disc * 0.22 + this.sway.y * 0.06, d = 10.5 - s.disc * 2.2, x = this.tall ? 0 : -1.7, y = this.tall ? -2 : -0.1;
    sun.uOn.value = smooth(0.35, 0.8, s.disc); sun.uR.value = 0.26 - 0.06 * smooth(0.5, 1, s.disc);
    const pl = this.u.uPl.value as THREE.Vector4[];
    PLANETS.forEach((r, i) => {
      const t = i * 2.1 + 0.6 + this.time * 0.14 * r ** -1.5;
      pl[i].set(r * Math.cos(t), 0, r * Math.sin(t), PLANET_R[i] * smooth(0.55, 1, s.disc));
    });
    this.galCam.position.set(x + this.sway.x * 0.5, y + Math.sin(el) * d, Math.cos(el) * d);
    this.galCam.lookAt(x, y, 0);
    this.draw('solar', this.galCam);
  }
}
