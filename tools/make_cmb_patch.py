"""Bake a tileable CMB temperature patch from the Planck 2018 power spectrum.

A Gaussian random sky with the real statistics, not a photo of the real sky.
Output: 8-bit grayscale, mid-gray = mean temperature, full range = +/- 3.2 sigma.
"""
import camb, numpy as np
from PIL import Image
N, DEG = 1024, 50.0
p = camb.set_params(H0=67.66, ombh2=0.02242, omch2=0.11933, tau=0.0561, As=2.105e-9, ns=0.9665, lmax=6000)
cl = camb.get_results(p).get_cmb_power_spectra(p, CMB_unit="muK", raw_cl=True)["total"][:, 0]
rng = np.random.default_rng(1965)
L = np.radians(DEG)
f = np.fft.fftfreq(N, L / N) * 2 * np.pi
ell = np.hypot(*np.meshgrid(f, f))
ell_c = np.arange(cl.size)
C = np.interp(ell, ell_c, cl, right=0)
C[ell < 2] = 0
C *= np.exp(-(ell * np.radians(8 / 60) / 2.355) ** 2)  # 8 arcminute beam
m = np.fft.ifft2(np.fft.fft2(rng.standard_normal((N, N))) * np.sqrt(C) * N / L).real
s = m.std()
print(f"rms {s:.1f} microkelvin = {s/2.7255e6:.2e} of the mean")
Image.fromarray(np.uint8(np.clip(m / (3.2 * s) * 0.5 + 0.5, 0, 1) * 255)).save("src/assets/cmb-patch.webp", quality=82, method=6)
