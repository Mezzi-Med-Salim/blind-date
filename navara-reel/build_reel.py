"""Build the 40 s 9:16 Navara D40 reel for AUTO PAINT (calm cut: long shots, no zoom on video).

usage: python3 build_reel.py <input_dir> <work_dir> <beat.mp3> <out.mp4>
input_dir must contain: 1.jpg 2.jpg 3.jpg (paint booth photos),
cabine.mp4 (short booth clip), final.mp4 (finished truck, landscape),
v3.mp4 (finished truck, vertical orbit), v4.mp4 (booth walk-around, vertical),
v5.mp4 (finished truck at the shop + outside details, vertical).
Video sources are used after stabilize + hide_plate.py: v3c/v5c (plate hidden), v4s/cabines (stabilized).
"""
import subprocess, sys, os

IN, WORK, BEAT, OUT = sys.argv[1:5]
os.makedirs(WORK, exist_ok=True)
W, H, FPS = 1080, 1920, 30
B = 60 / 90                     # one beat at 90 BPM
FONT = "/usr/share/fonts/opentype/inter/Inter-Black.otf"
FONT2 = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"
RED = "0xE10600"        # AUTO PAINT brand: red / black / white
# One look for the whole reel. Booth footage is first neutralised (it is blue and
# over-bright under the booth lights) so before and after match.
LOOK = "eq=contrast=1.1:saturation=1.1:gamma=0.97,unsharp=5:5:0.5"
GRADE_OUT = LOOK
GRADE_BOOTH = "colorchannelmixer=rr=1.10:gg=0.97:bb=0.88,curves=all='0/0 0.75/0.70 1/0.92'," + LOOK

def run(args):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args], check=True)

def text(txt, y, size, start=0.0, color="white", font=FONT, fade=0.25, end=None, pop=False):
    """drawtext with fade-in (and optional size pop) starting at `start` seconds into the clip."""
    a = f"if(lt(t,{start}),0,min(1,(t-{start})/{fade}))"
    if end is not None:
        a = f"if(gt(t,{end}),max(0,1-(t-{end})/0.2),{a})"
    fs = f"{size}*(1+0.25*max(0,1-(t-{start})/0.2))" if pop else str(size)
    txt = txt.replace(":", r"\:").replace("'", r"\'")
    return (f"drawtext=fontfile={font}:text='{txt}':fontsize='{fs}':fontcolor={color}"
            f":x=(w-text_w)/2:y={y}:alpha='{a}':shadowcolor=black@0.7:shadowx=4:shadowy=4")

def label(txt, start=0.15, y=170):
    """Brand label near the top: red band, white text, black edge."""
    on = f"enable='gte(t,{start})'"
    return (f"drawbox=x=0:y={y-6}:w=iw:h=142:color=black@0.85:t=fill:{on},"
            f"drawbox=x=0:y={y}:w=iw:h=130:color={RED}@0.95:t=fill:{on},"
            + text(txt, y + 30, 72, start, pop=True))

def photo(src, dur, out, crop=None, z0=1.0, z1=1.08, extra=""):
    """Ken Burns on a still. crop = (x, y, w, h) in source pixels, 9:16-ish."""
    n = round(dur * FPS)
    pre = f"crop={crop[2]}:{crop[3]}:{crop[0]}:{crop[1]}," if crop else ""
    vf = (f"{pre}scale={W*2}:{H*2}:force_original_aspect_ratio=increase,crop={W*2}:{H*2},"
          f"zoompan=z='{z0}+({z1}-{z0})*on/{n}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
          f":d={n}:s={W}x{H}:fps={FPS},{GRADE_BOOTH}" + (f",{extra}" if extra else ""))
    run(["-loop", "1", "-i", f"{IN}/{src}", "-vf", vf, "-frames:v", str(n),
         "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "16", f"{WORK}/{out}"])

def landscape(ss, dur, out, zoom=False, extra=""):
    """Landscape clip on a blurred 9:16 background. zoom=True fills more of the frame."""
    fg_h = 1000 if zoom else 604
    fg = (f"scale=-2:{fg_h},crop={W}:{fg_h}" if zoom else f"scale={W}:-2")
    fc = (f"[0:v]split[a][b];"
          f"[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},gblur=sigma=40,eq=brightness=-0.18[bg];"
          f"[b]{fg},{GRADE_OUT}[fg];"
          f"[bg][fg]overlay=(W-w)/2:(H-h)/2,fps={FPS}" + (f",{extra}" if extra else "") + "[v]")
    run(["-ss", str(ss), "-t", str(dur), "-i", f"{IN}/final.mp4", "-filter_complex", fc,
         "-map", "[v]", "-an", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "16", f"{WORK}/{out}"])

def vertical(src, ss, dur, out, extra="", grade=GRADE_OUT):
    """Native 9:16 clip: just upscale, grade."""
    vf = (f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps={FPS},{grade}"
          + (f",{extra}" if extra else ""))
    run(["-ss", str(ss), "-i", f"{IN}/{src}", "-vf", vf, "-frames:v", str(round(dur * FPS)),
         "-an", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "16", f"{WORK}/{out}"])

def detail(src, ss, beats, out, z0=1.0, z1=1.25, flash=False, glitch=False, extra=""):
    """Vertical clip with a smooth zoom in/out (z0 -> z1), a zoom 'punch' on every beat,
    a camera shake on the first frames, and optional white flash / RGB glitch on the cut."""
    z0, z1 = 1 + (z0 - 1) * 0.6, 1 + (z1 - 1) * 0.6      # gentler zoom
    glitch = False                                        # effects toned down on request
    dur = beats * B
    n = round(dur * FPS)
    bf = round(B * FPS)                                   # frames per beat (20)
    z = f"({z0}+({z1}-{z0})*on/{n})*(1+0.015*exp(-mod(on,{bf})/3))"
    shake = "0"
    fx = []
    if flash: fx.append("fade=t=in:st=0:d=0.15:color=white")
    if glitch: fx.append("rgbashift=rh=-18:bh=18:enable='lt(t,0.2)'")
    if extra: fx.append(extra)
    vf = (f"fps={FPS},scale={W*2}:{H*2}:force_original_aspect_ratio=increase,crop={W*2}:{H*2},"
          f"zoompan=z='{z}':x='iw/2-(iw/zoom/2)+{shake}':y='ih/2-(ih/zoom/2)':d=1:s={W}x{H}:fps={FPS},"
          f"{GRADE_OUT}" + "".join("," + f for f in fx))
    run(["-ss", str(ss), "-i", f"{IN}/{src}", "-vf", vf, "-frames:v", str(n),
         "-an", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "16", f"{WORK}/{out}"])

def photo_fit(src, dur, out, extra=""):
    """Whole photo (no tight crop) on a blurred copy of itself, with a very slow push-in."""
    n = round(dur * FPS)
    fc = (f"[0:v]split[a][b];"
          f"[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},gblur=sigma=40,eq=brightness=-0.2[bg];"
          f"[b]scale={W*3}:-2,zoompan=z='1+0.04*on/{n}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
          f":d={n}:s={W}x{round(W*4/3)}:fps={FPS}[fg];"
          f"[bg][fg]overlay=0:(H-h)/2,{GRADE_BOOTH}" + (f",{extra}" if extra else "") + "[v]")
    run(["-loop", "1", "-i", f"{IN}/{src}", "-filter_complex", fc, "-map", "[v]", "-frames:v", str(n),
         "-r", str(FPS), "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "16", f"{WORK}/{out}"])

segs = []
def seg(name): segs.append(name); return name
BAR = 4 * B

# ---------------- AVANT: in the paint booth (0 - 18.67 s) ----------------
# 0.00-5.33  title over the booth walk-around (second half)
vertical("v4s.mp4", 5.0, 2*BAR, seg("s01.mp4"), grade=GRADE_BOOTH,
         extra="eq=brightness=-0.2," + text("NISSAN", 700, 150, 0.2, pop=True) + ","
               + text("NAVARA D40", 870, 130, 0.7, color=RED, pop=True) + ","
               + text("by AUTO PAINT", 1060, 56, 1.4, font=FONT2) + ",fade=t=in:st=0:d=0.5")
# 5.33-10.67  walk-around from the start
vertical("v4s.mp4", 0.0, 2*BAR, seg("s02.mp4"), grade=GRADE_BOOTH, extra=label("DANS LA CABINE"))
# 10.67-13.33  short booth clip, slowed down smoothly
run(["-i", f"{IN}/cabines.mp4", "-vf",
     f"minterpolate=fps=80:mi_mode=mci,setpts=PTS*2.6667,fps={FPS},"
     f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},{GRADE_BOOTH}",
     "-frames:v", str(round(BAR * FPS)), "-an", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "16",
     f"{WORK}/{seg('s03.mp4')}"])
# 13.33-16.00  whole truck in the booth
photo_fit("3.jpg", BAR, seg("s04.mp4"), extra=label("PEINTURE TERMINÉE"))
# 16.00-18.67  tease, fade to black
photo_fit("2.jpg", BAR, seg("s05.mp4"),
          extra=f"fade=t=out:st={BAR-0.9}:d=0.75," + text("LE RÉSULTAT...", 1600, 100, 0.5))

# ---------------- APRÈS: drop at 18.67 s, long shots ----------------
# 18.67-22.67  truck rolls out under the AUTO PAINT sign
vertical("v5c.mp4", 0.0, 6*B, seg("s06.mp4"),
         extra="fade=t=in:st=0:d=0.25:color=white," + label("RÉSULTAT FINAL", 0.3, y=1500))
# 22.67-25.33  wheel with the red calipers
vertical("v5c.mp4", 18.5, BAR, seg("s07.mp4"))
# 25.33-29.33  orbit around the front
vertical("v3c.mp4", 7.5, 6*B, seg("s08.mp4"), extra=label("NAVARA D40", 0.3))
# 29.33-32.00  side + snorkel outside
vertical("v5c.mp4", 26.0, BAR, seg("s09.mp4"))
# 32.00-34.67  rear
vertical("v5c.mp4", 33.0, BAR, seg("s10.mp4"))
# 34.67-37.33  front corner to the lights
vertical("v5c.mp4", 47.6, BAR, seg("s11.mp4"))
# 37.33-40.00  end card
vertical("v3c.mp4", 0.5, BAR, seg("s12.mp4"),
         extra="eq=brightness=-0.25,drawbox=x=0:y=1450:w=iw:h=190:color=black@0.9:t=fill,"
               "drawbox=x=0:y=1458:w=iw:h=174:color=" + RED + ":t=fill,"
               + text("AUTO PAINT", 1480, 130, 0.2, pop=True)
               + "," + text("NISSAN NAVARA D40", 1675, 60, 0.6, font=FONT2)
               + f",fade=t=out:st={BAR-0.8}:d=0.8")

with open(f"{WORK}/list.txt", "w") as f:
    f.writelines(f"file '{s}'\n" for s in segs)
run(["-f", "concat", "-safe", "0", "-i", f"{WORK}/list.txt", "-i", BEAT,
     "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-crf", "18", "-preset", "slow",
     "-pix_fmt", "yuv420p", "-r", str(FPS), "-c:a", "aac", "-b:a", "192k",
     "-t", "40", "-movflags", "+faststart", OUT])
print("done:", OUT)
