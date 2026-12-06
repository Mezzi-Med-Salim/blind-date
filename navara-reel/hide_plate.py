"""Hide the licence plate in a (stabilized) clip by tracking it and pixelating it.

usage: python3 hide_plate.py <in.mp4> <out.mp4> <ranges.json> [--debug]
ranges.json: [{"t0": 0.0, "t1": 2.7, "box0": [x, y, w, h], "box1": [x, y, w, h]}, ...]
box0 seeds the tracker at t0; the box size goes linearly from box0's to box1's.
Alternatively {"keys": [[t, cx, cy, w, h], ...]} interpolates a hand-placed box (plate entering the frame).
The tracker follows the plate centre with normalized cross-correlation (numpy only).
Frames outside every range are copied unchanged.
"""
import json, subprocess, sys
import numpy as np

src, dst, rj = sys.argv[1:4]
debug = "--debug" in sys.argv
ranges = json.load(open(rj))

def probe(key):
    return subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                                    f"stream={key}", "-of", "csv=p=0", src]).decode().strip()
W, H = map(int, probe("width,height").split(","))
num, den = map(int, probe("r_frame_rate").split("/"))
fps = num / den

dec = subprocess.Popen(["ffmpeg", "-loglevel", "error", "-i", src, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                       stdout=subprocess.PIPE)
enc = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
                        "-s", f"{W}x{H}", "-r", f"{num}/{den}", "-i", "-", "-c:v", "libx264", "-crf", "14",
                        "-pix_fmt", "yuv420p", dst], stdin=subprocess.PIPE)

def gray(f): return f.astype(np.float32).mean(axis=2)

def ncc_search(g, tpl, cx, cy, rad):
    th, tw = tpl.shape
    t = tpl - tpl.mean(); tn = np.sqrt((t * t).sum()) + 1e-6
    best, bx, by = -2, cx, cy
    for dy in range(-rad, rad + 1, 2):
        for dx in range(-rad, rad + 1, 2):
            x0, y0 = int(cx + dx - tw / 2), int(cy + dy - th / 2)
            if x0 < 0 or y0 < 0 or x0 + tw > W or y0 + th > H: continue
            p = g[y0:y0 + th, x0:x0 + tw]; p = p - p.mean()
            s = (p * t).sum() / (np.sqrt((p * p).sum()) * tn + 1e-6)
            if s > best: best, bx, by = s, cx + dx, cy + dy
    return bx, by, best

def pixelate(f, x, y, w, h, block=16):
    x0, y0 = max(0, int(x)), max(0, int(y))
    x1, y1 = min(W, int(x + w)), min(H, int(y + h))
    if x1 <= x0 or y1 <= y0: return
    r = f[y0:y1, x0:x1].astype(np.float32)
    hh, ww = r.shape[:2]
    for by in range(0, hh, block):
        for bx in range(0, ww, block):
            r[by:by + block, bx:bx + block] = r[by:by + block, bx:bx + block].mean(axis=(0, 1))
    f[y0:y1, x0:x1] = (r * 0.45).astype(np.uint8)          # darker blocks: unreadable, still looks like a plate

state = {}
i = 0
while True:
    raw = dec.stdout.read(W * H * 3)
    if len(raw) < W * H * 3: break
    f = np.frombuffer(raw, np.uint8).reshape(H, W, 3).copy()
    t = i / fps
    for k, r in enumerate(ranges):
        if "keys" in r:
            ks = r["keys"]
            if not (ks[0][0] - 0.05 <= t <= ks[-1][0] + 0.05): continue
            j = max(0, min(len(ks) - 2, sum(1 for kk in ks if kk[0] <= t) - 1))
            (ta, *va), (tb, *vb) = ks[j], ks[j + 1]
            a = min(1, max(0, (t - ta) / (tb - ta)))
            cx, cy, w, h = [u + a * (v - u) for u, v in zip(va, vb)]
            pw, ph = w * 1.35, h * 1.8
            if debug: f[int(max(0, cy - ph / 2)):int(cy + ph / 2), int(max(0, cx - pw / 2)):int(cx + pw / 2), 0] = 255
            else: pixelate(f, cx - pw / 2, cy - ph / 2, pw, ph)
            continue
        if not (r["t0"] - 0.05 <= t <= r["t1"] + 0.05): continue
        a = min(1, max(0, (t - r["t0"]) / (r["t1"] - r["t0"])))
        w = r["box0"][2] + a * (r["box1"][2] - r["box0"][2])
        h = r["box0"][3] + a * (r["box1"][3] - r["box0"][3])
        g = gray(f)
        if k not in state:
            x, y = r["box0"][:2]; cx, cy = x + r["box0"][2] / 2, y + r["box0"][3] / 2
            state[k] = [cx, cy, None]
        cx, cy, tpl = state[k]
        if tpl is not None:
            cx, cy, score = ncc_search(g, tpl, cx, cy, 24)
        tw, th = int(r["box0"][2] * 0.8), int(r["box0"][3] * 0.8)
        x0, y0 = int(cx - tw / 2), int(cy - th / 2)
        if 0 <= x0 and 0 <= y0 and x0 + tw <= W and y0 + th <= H:
            new = g[y0:y0 + th, x0:x0 + tw]
            state[k][2] = new if tpl is None or tpl.shape != new.shape else 0.6 * tpl + 0.4 * new
        state[k][0], state[k][1] = cx, cy
        pw, ph = w * 1.35, h * 1.8                               # generous margin
        if debug:
            f[int(max(0, cy - ph / 2)):int(cy + ph / 2), int(max(0, cx - pw / 2)):int(cx + pw / 2), 0] = 255
        else:
            pixelate(f, cx - pw / 2, cy - ph / 2, pw, ph)
    enc.stdin.write(f.tobytes())
    i += 1
enc.stdin.close(); enc.wait(); dec.wait()
print("frames:", i)
