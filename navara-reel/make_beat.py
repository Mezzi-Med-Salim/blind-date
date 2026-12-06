"""Original hip-hop beat (90 BPM, ~30 s) for the Navara D40 before/after reel.
Everything is synthesized here: no samples, no copyright.
Structure: intro (keys) -> 'avant' (light drums) -> stop + riser -> DROP at 18.67 s ('après') -> outro fade.
"""
import numpy as np, wave, sys

SR = 44100
BPM = 90
BEAT = 60 / BPM            # 0.667 s
BAR = 4 * BEAT             # 2.667 s
BARS = 15
DUR = 40.0
STOP, DROP = 6, 7           # bar of the stop/riser, first bar of the drop
N = int(SR * BARS * BAR)
rng = np.random.default_rng(7)

mix = np.zeros(N)

def t_(d): return np.arange(int(SR * d)) / SR

def add(sig, start, gain=1.0):
    i = int(start * SR)
    if i >= N: return
    j = min(N, i + len(sig))
    mix[i:j] += gain * sig[: j - i]

def fft_filter(x, lo=None, hi=None):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    m = np.ones_like(f)
    if lo: m *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4)
    if hi: m *= 1 / (1 + (f / hi) ** 4)
    return np.fft.irfft(X * m, len(x))

# ---------- drums ----------
def kick():
    t = t_(0.45)
    f = 45 + 110 * np.exp(-t * 28)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t * 7)
    click = rng.standard_normal(len(t)) * np.exp(-t * 400) * 0.3
    return np.tanh(2.2 * (s + click)) * 0.9

def snare():
    t = t_(0.3)
    n = fft_filter(rng.standard_normal(len(t)), lo=1500, hi=9000) * np.exp(-t * 16)
    tone = np.sin(2 * np.pi * 185 * t) * np.exp(-t * 25)
    return np.tanh(1.5 * (0.8 * n + 0.6 * tone)) * 0.75

def hat(open_=False):
    t = t_(0.25 if open_ else 0.06)
    n = fft_filter(rng.standard_normal(len(t)), lo=7000)
    return n * np.exp(-t * (12 if open_ else 70)) * 0.35

K, S, H, OH = kick(), snare(), hat(), hat(True)

# ---------- 808 + keys ----------
# A minor progression: Am - F - Dm - E  (one chord per bar)
ROOTS = [55.00, 43.65, 36.71, 41.20]           # A1, F1, D1, E1
CHORDS = [[220.0, 261.63, 329.63],             # Am
          [174.61, 220.0, 261.63],             # F
          [146.83, 174.61, 220.0],             # Dm
          [164.81, 207.65, 246.94]]            # E

def sub808(f, d):
    t = t_(d)
    ph = 2 * np.pi * np.cumsum(f * (1 + 0.5 * np.exp(-t * 30))) / SR
    s = np.sin(ph) * np.minimum(1, t * 200) * np.exp(-t * 1.2)
    return np.tanh(1.8 * s) * 0.6

def keys(chord, d):
    t = t_(d)
    s = np.zeros(len(t))
    for f in chord:
        for det in (0.997, 1.003):
            s += np.sin(2 * np.pi * f * det * t) + 0.3 * np.sin(4 * np.pi * f * det * t)
    s *= np.exp(-t * 1.4) * np.minimum(1, t * 60)
    trem = 1 + 0.15 * np.sin(2 * np.pi * 5 * t)
    return s * trem * 0.06

def riser(d):
    t = t_(d)
    n = rng.standard_normal(len(t))
    out = np.zeros(len(t)); seg = 2048
    for k in range(0, len(t), seg):           # sweep a highpass upward
        frac = k / len(t)
        out[k:k + seg] = fft_filter(n[k:k + seg], lo=300 + 6000 * frac)
    return out * (t / d) ** 2 * 0.35

for b in range(BARS):
    t0 = b * BAR
    c = b % 4
    keys_gain = 0.6 if b < 2 else 1.0
    if b != STOP:
        add(keys(CHORDS[c], BAR), t0, keys_gain)
        add(keys([x * 2 for x in CHORDS[c][1:]], BEAT * 1.5), t0 + 2.5 * BEAT, 0.5)

    if 2 <= b < STOP:                                  # 'avant' section: light groove
        add(K, t0); add(K, t0 + 2.5 * BEAT, 0.8)
        add(S, t0 + BEAT, 0.6); add(S, t0 + 3 * BEAT, 0.6)
        for i in range(8): add(H, t0 + i * BEAT / 2, 0.6)
    elif b == STOP:                                     # stop + riser before the reveal
        add(K, t0); add(S, t0 + BEAT)
        add(riser(BAR - BEAT), t0 + BEAT)
    elif b >= DROP:                                     # 'après' DROP: full beat + 808
        add(sub808(ROOTS[c], BAR * 0.95), t0)
        add(K, t0); add(K, t0 + 1.75 * BEAT, 0.7); add(K, t0 + 2.5 * BEAT, 0.9)
        add(S, t0 + BEAT); add(S, t0 + 3 * BEAT)
        for i in range(16):
            g = 0.8 if i % 2 == 0 else 0.45
            if b % 2 == 1 and i in (13, 14, 15):     # hat roll
                for r in range(3): add(H, t0 + i * BEAT / 4 + r * BEAT / 12, 0.5)
            else:
                add(H, t0 + i * BEAT / 4, g)
        add(OH, t0 + 3.5 * BEAT, 0.5)

# master: trim, soft clip, fades, normalize
mix = mix[: int(DUR * SR)]
mix = np.tanh(mix * 1.3)
fi, fo = int(0.05 * SR), int(2.0 * SR)
mix[:fi] *= np.linspace(0, 1, fi)
mix[-fo:] *= np.linspace(1, 0, fo)
mix /= np.max(np.abs(mix)) / 0.89
st = np.stack([mix, np.roll(mix, 220) * 0.98], axis=1)   # tiny stereo width

out = sys.argv[1] if len(sys.argv) > 1 else "beat.wav"
with wave.open(out, "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((st * 32767).astype("<i2").tobytes())
print(f"wrote {out}: {DUR}s, drop at {DROP * BAR:.2f}s")
