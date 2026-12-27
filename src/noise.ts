import * as THREE from 'three';

/** A small tileable 3D noise block: red is soft cloud, green is thin ridges. */
export function noiseTexture(n = 64): THREE.Data3DTexture {
  const perm = new Uint8Array(512), g = new Float32Array(256 * 3);
  let s = 5;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  for (let i = 0; i < 256; i++) {
    const z = 2 * r() - 1, t = 6.2832 * r(), q = Math.sqrt(1 - z * z);
    g.set([q * Math.cos(t), q * Math.sin(t), z], i * 3);
  }
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const noise = (x: number, y: number, z: number, per: number) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z;
    const u = fade(fx), v = fade(fy), w = fade(fz);
    let sum = 0;
    for (let c = 0; c < 8; c++) {
      const a = c & 1, b = (c >> 1) & 1, d = c >> 2;
      const h = perm[perm[perm[(X + a) % per] + ((Y + b) % per)] + ((Z + d) % per)] * 3;
      sum += (a ? u : 1 - u) * (b ? v : 1 - v) * (d ? w : 1 - w) * (g[h] * (fx - a) + g[h + 1] * (fy - b) + g[h + 2] * (fz - d));
    }
    return sum;
  };
  const data = new Uint16Array(n ** 3 * 2), half = THREE.DataUtils.toHalfFloat;
  let i = 0;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let f = 0, rd = 0, a = 0.5, per = 4;
    for (let o = 0; o < 4; o++) {
      const v = noise((x / n) * per, (y / n) * per, (z / n) * per, per);
      f += a * v; rd += a * (1 - Math.min(1, Math.abs(v) * 3.2));
      a *= 0.5; per *= 2;
    }
    data[i++] = half(f * 0.95 + 0.5);
    data[i++] = half(Math.min(1, rd * 1.05));
  }
  const t = new THREE.Data3DTexture(data, n, n, n);
  t.format = THREE.RGFormat; t.type = THREE.HalfFloatType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}
