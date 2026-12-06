"""Build the 30 s 9:16 Navara D40 reel for AUTO PAINT.

usage: python3 build_reel.py <input_dir> <work_dir> <beat.mp3> <out.mp4>
input_dir must contain: 1.jpg 2.jpg 3.jpg (paint booth photos),
cabine.mp4 (short booth clip), final.mp4 (finished truck, landscape),
v3.mp4 (finished truck, vertical orbit), v4.mp4 (booth walk-around, vertical).
"""
import subprocess, sys, os

IN, WORK, BEAT, OUT = sys.argv[1:5]
os.makedirs(WORK, exist_ok=True)
W, H, FPS = 1080, 1920, 30
B = 60 / 90                     # one beat at 90 BPM
FONT = "/usr/share/fonts/opentype/inter/Inter-Black.otf"
FONT2 = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"
ORANGE = "0xFF8A00"
GRADE_BOOTH = "eq=contrast=1.12:saturation=1.15:gamma=0.95,unsharp=5:5:0.8"
GRADE_OUT = "eq=contrast=1.08:saturation=1.12,unsharp=5:5:0.6"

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

def label(txt, start=0.15):
    """Orange pill label near the top."""
    return (f"drawbox=x=0:y=170:w=iw:h=130:color=black@0.45:t=fill:enable='gte(t,{start})',"
            + text(txt, 200, 72, start, color=ORANGE, pop=True))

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

segs = []
def seg(name): segs.append(name); return name

# 0.00-2.67  intro title
photo("1.jpg", 4*B, seg("s01.mp4"), z0=1.15, z1=1.05,
      extra="eq=brightness=-0.22," + text("NISSAN", 700, 150, 0.1, pop=True) + ","
            + text("NAVARA D40", 870, 130, 0.45, color=ORANGE, pop=True) + ","
            + text("by AUTO PAINT", 1060, 56, 1.0, font=FONT2))
# 2.67-5.33  booth walk-around clip
vertical("v4.mp4", 0.0, 4*B, seg("s02.mp4"), grade=GRADE_BOOTH, extra=label("DANS LA CABINE"))
# 5.33-8.00  booth clip, slowed + interpolated
run(["-i", f"{IN}/cabine.mp4", "-vf",
     f"minterpolate=fps=80:mi_mode=mci,setpts=PTS*2.6667,fps={FPS},"
     f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},{GRADE_BOOTH}",
     "-t", str(4*B), "-an", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-crf", "16", f"{WORK}/{seg('s03.mp4')}"])
# 8.00-9.33  hood close-up (clip) / 9.33-10.67 wheel close-up (cuts on the beat)
vertical("v4.mp4", 3.4, 2*B, seg("s04.mp4"), grade=GRADE_BOOTH)
photo("3.jpg", 2*B, seg("s05.mp4"), crop=(540, 580, 394, 700), z0=1.0, z1=1.12)
# 10.67-13.33  full truck in booth
photo("3.jpg", 4*B, seg("s06.mp4"), z0=1.12, z1=1.0, extra=label("PEINTURE TERMINÉE"))
# 13.33-16.00  build-up: fast zoom, fade to black, tease text
photo("2.jpg", 4*B, seg("s07.mp4"), z0=1.0, z1=1.4,
      extra=f"fade=t=out:st={4*B-0.9}:d=0.75," + text("LE RÉSULTAT...", 880, 110, 0.6))
# 16.00-18.67  DROP: white flash + straight front (vertical clip)
vertical("v3.mp4", 0.5, 4*B, seg("s08.mp4"),
         extra="fade=t=in:st=0:d=0.25:color=white," + label("RÉSULTAT FINAL", 0.0))
# 18.67-21.33  front close-up, lights on
landscape(12.0, 4*B, seg("s09.mp4"), zoom=True)
# 21.33-26.67  orbit to 3/4 view
vertical("v3.mp4", 7.5, 8*B, seg("s10.mp4"), extra=label("NAVARA D40", 0.0))
# 26.67-28.00  side view
landscape(0.3, 2*B, seg("s11.mp4"))
# 28.00-30.00  end card
landscape(14.3, 2.0, seg("s12.mp4"), zoom=True,
          extra="eq=brightness=-0.25," + text("AUTO PAINT", 1480, 130, 0.0, color=ORANGE, pop=True)
                + "," + text("NISSAN NAVARA D40", 1640, 60, 0.3, font=FONT2)
                + ",fade=t=out:st=1.5:d=0.5")

with open(f"{WORK}/list.txt", "w") as f:
    f.writelines(f"file '{s}'\n" for s in segs)
run(["-f", "concat", "-safe", "0", "-i", f"{WORK}/list.txt", "-i", BEAT,
     "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-crf", "18", "-preset", "slow",
     "-pix_fmt", "yuv420p", "-r", str(FPS), "-c:a", "aac", "-b:a", "192k",
     "-t", "30", "-movflags", "+faststart", OUT])
print("done:", OUT)
