"""Build the 30 s 9:16 Navara D40 reel for AUTO PAINT.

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
    run(["-ss", str(ss), "-t", str(dur), "-i", f"{IN}/{src}", "-vf", vf,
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

segs = []
def seg(name): segs.append(name); return name

# 0.00-2.67  intro title
photo("1.jpg", 4*B, seg("s01.mp4"), z0=1.15, z1=1.05,
      extra="eq=brightness=-0.22," + text("NISSAN", 700, 150, 0.1, pop=True) + ","
            + text("NAVARA D40", 870, 130, 0.45, color=RED, pop=True) + ","
            + text("by AUTO PAINT", 1060, 56, 1.0, font=FONT2))
# 2.67-5.33  booth walk-around clip
vertical("v4s.mp4", 0.0, 4*B, seg("s02.mp4"), grade=GRADE_BOOTH, extra=label("DANS LA CABINE"))
# 5.33-8.00  booth clip, slowed + interpolated
run(["-i", f"{IN}/cabines.mp4", "-vf",
     f"minterpolate=fps=80:mi_mode=mci,setpts=PTS*2.6667,fps={FPS},"
     f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},{GRADE_BOOTH}",
     "-t", str(4*B), "-an", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "16", f"{WORK}/{seg('s03.mp4')}"])
# 8.00-9.33  hood close-up (clip) / 9.33-10.67 wheel close-up (cuts on the beat)
vertical("v4s.mp4", 3.4, 2*B, seg("s04.mp4"), grade=GRADE_BOOTH)
photo("3.jpg", 2*B, seg("s05.mp4"), crop=(540, 580, 394, 700), z0=1.0, z1=1.12)
# 10.67-13.33  full truck in booth
photo("3.jpg", 4*B, seg("s06.mp4"), z0=1.12, z1=1.0, extra=label("PEINTURE TERMINÉE"))
# 13.33-16.00  build-up: fast zoom, fade to black, tease text
photo("2.jpg", 4*B, seg("s07.mp4"), z0=1.0, z1=1.4,
      extra=f"fade=t=out:st={4*B-0.9}:d=0.75," + text("LE RÉSULTAT...", 880, 110, 0.6))
# ---- APRÈS: 21 beats of details, every clip zooms in or out, punch on each beat ----
# 16.00-18.67  DROP: white flash, truck rolling out under the AUTO PAINT sign
detail("v5c.mp4", 0.0, 4, seg("s08.mp4"), 1.3, 1.0, flash=True, extra=label("RÉSULTAT FINAL", 0.0, y=1500))  # keep the real shop sign visible
# 18.67-20.00  red calipers: zoom in, then zoom out
detail("v5c.mp4", 19.6, 1, seg("s09.mp4"), 1.0, 1.35)
detail("v5c.mp4", 20.6, 1, seg("s10.mp4"), 1.35, 1.0, glitch=True)
# 20.00-21.33  low front 3/4
detail("v5c.mp4", 6.0, 2, seg("s11.mp4"), 1.0, 1.25)
# 21.33-22.67  orbit
detail("v3c.mp4", 9.0, 2, seg("s12.mp4"), 1.25, 1.0, glitch=True, extra=label("NAVARA D40", 0.0))
# 22.67-24.00  grille + lights, two quick zoom-ins
detail("v5c.mp4", 4.0, 1, seg("s13.mp4"), 1.0, 1.45)
detail("v5c.mp4", 50.5, 1, seg("s14.mp4"), 1.0, 1.35)
# 24.00-25.33  snorkel / side
detail("v5c.mp4", 14.0, 2, seg("s15.mp4"), 1.3, 1.0)
# 25.33-26.67  tail light, rear
detail("v5c.mp4", 37.0, 1, seg("s16.mp4"), 1.0, 1.4)
detail("v5c.mp4", 33.0, 1, seg("s17.mp4"), 1.35, 1.0, glitch=True)
# 26.67-28.00  front 3/4, lights on
detail("v5c.mp4", 48.5, 2, seg("s18.mp4"), 1.0, 1.3)
# 28.00-30.00  end card
detail("v3c.mp4", 0.5, 3, seg("s19.mp4"), 1.0, 1.15, flash=True,
         extra="eq=brightness=-0.25,drawbox=x=0:y=1450:w=iw:h=190:color=black@0.9:t=fill,"
               "drawbox=x=0:y=1458:w=iw:h=174:color=" + RED + ":t=fill,"
               + text("AUTO PAINT", 1480, 130, 0.0, pop=True)
               + "," + text("NISSAN NAVARA D40", 1675, 60, 0.3, font=FONT2)
               + ",fade=t=out:st=1.5:d=0.5")

with open(f"{WORK}/list.txt", "w") as f:
    f.writelines(f"file '{s}'\n" for s in segs)
run(["-f", "concat", "-safe", "0", "-i", f"{WORK}/list.txt", "-i", BEAT,
     "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-crf", "18", "-preset", "slow",
     "-pix_fmt", "yuv420p", "-r", str(FPS), "-c:a", "aac", "-b:a", "192k",
     "-t", "30", "-movflags", "+faststart", OUT])
print("done:", OUT)
