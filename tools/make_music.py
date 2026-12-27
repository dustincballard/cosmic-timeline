"""Render the score: an original piece in four layers that loop together.

    python3 tools/make_music.py path/to/VSCO-2-CE

Played with real orchestra recordings from VSCO 2 Community Edition
(https://github.com/sgossner/VSCO-2-CE), released as public domain (CC0).
Every layer uses the same chords, so any mix of them sounds right together.
"""
import glob, os, re, subprocess, sys
import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, sosfilt

LIB, OUT = sys.argv[1], os.path.join(os.path.dirname(__file__), "../src/assets/music")
SR, BPM = 44100, 66
BEAT = 60 / BPM
CHORD = 8 * BEAT            # two bars
LOOP = 8 * CHORD            # eight chords
PAD = 0.5                   # extra music either side, so players can loop inside it
rng = np.random.default_rng(4)
NOTE = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)


def bank(folder, layer, octave=2):
    """Notes in a folder. The orchestra's file names run an octave low (octave=2)."""
    out = {}
    for f in sorted(glob.glob(f"{LIB}/{folder}/*.wav")):
        m = re.search(r"_([A-G])(#?)(-?\d)(?=[_.])", os.path.basename(f))
        if layer and layer not in f:
            continue
        x, sr = sf.read(f, always_2d=True)
        assert sr == SR
        on = np.argmax(np.abs(x).max(1) > 0.06 * np.abs(x).max())
        x = x[max(0, on - 400):]
        body = x[: SR * 4]
        out.setdefault(NOTE[m[1]] + bool(m[2]) + 12 * (int(m[3]) + octave), x / np.sqrt((body ** 2).mean()))
    return out


def tone(b, midi, seconds, attack, release):
    root = min(b, key=lambda r: (abs(r - midi), r))
    rate = 2 ** ((midi - root) / 12)
    n = int(min(seconds + release, (len(b[root]) - 2) / rate / SR) * SR)
    t = np.arange(n) * rate
    x = np.stack([np.interp(t, np.arange(len(b[root])), b[root][:, c]) for c in (0, 1)], 1)
    env = np.minimum(1, np.arange(n) / (attack * SR)) ** 1.3
    r = int(min(release, n / SR * 0.6) * SR)
    env[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return x * env[:, None]


def track():
    return np.zeros((int((LOOP + 14) * SR), 2))


def put(tr, x, at, gain, pan=0.0):
    i = int(max(0, at) * SR)
    x = x * gain * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.414
    tr[i : i + len(x)] += x[: len(tr) - i]


def hall(x, wet, seconds=3.4, lows=5200):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    ir = rng.standard_normal((n, 2)) * np.exp(-6.9 * t / seconds)[:, None] * np.minimum(1, t / 0.02)[:, None]
    ir = sosfilt(butter(2, [140, lows], "band", fs=SR, output="sos"), ir, axis=0)
    ir /= np.sqrt((ir ** 2).sum(0))
    tail = np.pad(x, ((0, n), (0, 0)))
    wash = np.stack([fftconvolve(x[:, c], ir[:, c]) for c in (0, 1)], 1)
    tail[: len(wash)] += wet * wash
    return tail


def soften(x, hz):
    return sosfilt(butter(1, hz, "low", fs=SR, output="sos"), x, axis=0)


def save(name, x, rms_db, loop=True, kbps=96):
    if loop:
        # Fold everything after the loop point back to the start, so tails carry over.
        n = int(round(LOOP * SR))
        y = np.zeros((n, 2))
        for i in range(0, len(x), n):
            y[: len(x[i : i + n])] += x[i : i + n]
        p = int(PAD * SR)
        x = np.concatenate([y[-p:], y, y[:p]])
    x = sosfilt(butter(2, 32, "high", fs=SR, output="sos"), x, axis=0)
    x *= 10 ** (rms_db / 20) / np.sqrt((x ** 2).mean())
    peak = np.abs(x).max()
    if peak > 0.89:
        x *= 0.89 / peak
    sf.write("/tmp/music.wav", x, SR)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "/tmp/music.wav", "-c:a", "libmp3lame", "-b:a", f"{kbps}k", f"{OUT}/{name}.mp3"], check=True)
    print(name, f"{len(x)/SR:.2f}s peak {np.abs(x).max():.2f} rms {20*np.log10(np.sqrt((x**2).mean())):.1f} dB")


violins = bank("Strings/Violin Section/susVib", "_v1")
violas = bank("Strings/Viola Section/susvib", "_v2")
cellos = bank("Strings/Cello Section/susvib", "_v3")
basses = bank("Strings/Solo Contrabass/SusVib", "")
horns = bank("Brass/F Horn/sus", "")
flutes = bank("Woodwinds/Flute/susvib", "")
harp = {k: v for k, v in bank("Strings/Harp", "", 1).items() if 40 <= k <= 90}
glock = bank("Percussion/Glock", "")

# Bm9, Gmaj7, D, A, Em9, G, D/F#, Asus4 to A
BASS = [35, 31, 38, 33, 28, 31, 30, 33]
CELLO = [(47, 54), (43, 50), (50, 57), (45, 52), (52, 59), (43, 50), (42, 57), (45, 52)]
UPPER = [(59, 62, 66, 73), (59, 62, 66, 71), (57, 62, 66, 69), (57, 61, 64, 69), (55, 59, 66, 71), (55, 62, 67, 71), (57, 62, 66, 74), (57, 62, 64, 69)]
HARP = [(47, 54, 59, 62, 66, 73), (43, 50, 59, 62, 66, 71), (50, 57, 62, 66, 69, 74), (45, 52, 57, 61, 64, 69), (52, 59, 62, 66, 67, 71), (43, 50, 59, 62, 67, 74), (42, 50, 57, 62, 66, 74), (45, 52, 57, 62, 64, 69)]
# (beats, midi) for each chord
TUNE = [[(4, 78), (2, 76), (2, 74)], [(6, 71), (2, 74)], [(4, 69), (2, 74), (2, 78)], [(8, 76)],
        [(4, 79), (2, 78), (2, 76)], [(4, 74), (2, 71), (2, 74)], [(4, 78), (4, 81)], [(8, 76)]]
HORN = [None, None, None, None, 59, 62, 66, 64]

deep, warm, light, song = track(), track(), track(), track()
for i in range(8):
    t = i * CHORD + 0.6
    long = CHORD + 0.5
    put(deep, soften(tone(basses, BASS[i], long, 1.3, 2.2), 900), t - 0.5, 0.95, 0.1)
    for n, (m, p) in enumerate(zip(CELLO[i], (0.35, -0.1))):
        put(deep, soften(tone(cellos, m, long, 1.1, 2.0), 2200), t - 0.45, 0.8 - 0.2 * n, p)
    for n, m in enumerate(UPPER[i]):
        if i == 7 and m == 62:  # the suspended note resolves halfway
            put(warm, soften(tone(violas, 62, CHORD / 2, 1.0, 1.4), 3600), t - 0.4, 0.55, 0.2)
            put(warm, soften(tone(violas, 61, CHORD / 2 + 0.5, 1.0, 2.0), 3600), t - 0.4 + CHORD / 2, 0.55, 0.2)
            continue
        b, cut = (violas, 3600) if n < 2 else (violins, 5200)
        put(warm, soften(tone(b, m, long, 1.0 + 0.15 * n, 2.0), cut), t - 0.45, (0.55, 0.55, 0.62, 0.5)[n], (0.3, 0.12, -0.2, -0.42)[n])
    order = [0, 1, 2, 3, 4, 5, 4, 3, 2, 3, 4, 5, 4, 3, 2, 1]
    for k, o in enumerate(order):
        vel = (0.9 if k == 0 else 0.62 if k % 4 == 0 else 0.45) * rng.uniform(0.88, 1.08)
        put(light, tone(harp, HARP[i][o], 3.2, 0.002, 2.2), t + k * BEAT / 2 + rng.normal(0, 0.008), vel, (o - 2.5) * 0.12)
    for beat, m in {0: [(0, 90)], 2: [(4, 93)], 4: [(0, 91)], 6: [(4, 90)]}.get(i, []):
        put(light, tone(glock, m, 4, 0.002, 2.5), t + beat * BEAT, 0.10, -0.3)
    at = t
    for beats, m in TUNE[i]:
        d = beats * BEAT
        if i < 4:
            put(song, soften(tone(flutes, m, d + 0.12, 0.16, 0.5), 5200), at, 0.55, -0.12)
        else:
            put(song, soften(tone(violins, m, d + 0.25, 0.30, 0.8), 5600), at - 0.12, 0.62, -0.3)
            put(song, soften(tone(violins, m - 12, d + 0.25, 0.30, 0.8), 5600), at - 0.12, 0.42, -0.15)
        at += d
    if HORN[i]:
        put(song, soften(tone(horns, HORN[i], CHORD + 0.2, 0.7, 1.6), 1900), t - 0.2, 0.42, 0.3)

save("deep", hall(deep, 0.55, 3.8, 2600), -21)
save("warm", hall(warm, 0.75), -21)
save("light", hall(light, 0.8, 3.6, 7000), -25)
save("song", hall(song, 0.85, 3.6), -22)

# One soft swell for the Big Bang.
def hit(f):
    return sf.read(f"{LIB}/Percussion/{f}", always_2d=True)[0]

swell = np.zeros((SR * 11, 2))
g = hit("gongHit_p.wav"); g = g[: SR * 9] / np.abs(g).max(); g *= np.cos(np.linspace(0, np.pi / 2, len(g)))[:, None]; put(swell, soften(g, 1800), 0, 0.35)
d = hit("BDrumNewhit_v2_rr1_Sum.wav"); put(swell, soften(d / np.abs(d).max(), 700), 0, 0.8)
for b, m, v, p in [(basses, 26, 1.1, 0.1), (cellos, 38, 0.8, 0.3), (cellos, 45, 0.7, 0.1), (horns, 57, 0.5, 0.3), (violas, 62, 0.5, 0.1), (violins, 66, 0.5, -0.2), (violins, 69, 0.45, -0.3), (violins, 74, 0.4, -0.4)]:
    x = soften(tone(b, m, 3.6, 0.12, 4.0), 3800)
    put(swell, x, 0, 0.10 * v, p)
save("swell", hall(swell, 0.9, 4.2)[: SR * 12] * np.minimum(1, np.linspace(6, 0, SR * 12))[:, None], -19, loop=False)
