#!/usr/bin/env python3
"""Find the magenta sync flash in the raw screen capture, then crop to the page and trim to the event timeline."""

import json
import subprocess
import sys
from pathlib import Path


HERE = Path(__file__).resolve().parent
PUB = HERE / "public"
RAW = HERE / "raw"
if len(sys.argv) < 2:
    raise SystemExit("usage: prep.py <project>-<flow>")
flow = sys.argv[1]
raw = RAW / f"{flow}.mkv"
events = json.loads((RAW / f"{flow}.json").read_text())
PUB.mkdir(exist_ok=True)

probe = subprocess.run(
    ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", str(raw)],
    capture_output=True, text=True, check=True,
).stdout.strip().split(",")
W, H = int(probe[0]), int(probe[1])
FPS = 60

proc = subprocess.Popen(
    ["ffmpeg", "-v", "error", "-t", "8", "-i", str(raw), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
    stdout=subprocess.PIPE,
)
size = W * H * 3
first = last = None
rect = None
index = 0
while True:
    buf = proc.stdout.read(size)
    if len(buf) < size:
        break
    def magenta(x, y):
        i = (y * W + x) * 3
        return buf[i] > 240 and buf[i + 1] < 20 and buf[i + 2] > 240

    cx, cy = W // 4, H // 2
    if magenta(cx, cy):
        if first is None:
            first = index
            xs = [x for x in range(W) if magenta(x, cy)]
            ys = [y for y in range(H) if magenta(cx, y)]
            rect = (xs[0], ys[0], xs[-1] + 1, ys[-1] + 1)
        last = index
    elif first is not None:
        break
    index += 1
proc.kill()
if rect is None:
    raise SystemExit("sync marker not found: start() must run before anything else in the flow")

x0, y0, x1, y1 = rect
cw, ch = x1 - x0, y1 - y0
start = (last + 1) / FPS
end = next(e["t"] for e in events if e["type"] == "end") / 1000
print(f"marker frames {first}-{last} rect {rect} size {cw}x{ch} start {start:.3f}s length {end:.3f}s")

out = PUB / f"{flow}.mp4"
subprocess.run(
    [
        "ffmpeg", "-y", "-v", "error", "-ss", f"{start:.4f}", "-i", str(raw), "-t", f"{end:.4f}",
        "-vf", f"crop={cw}:{ch}:{x0}:{y0},format=yuv420p",
        "-c:v", "libx264", "-preset", "slow", "-crf", "10", "-r", "60", "-movflags", "+faststart",
        str(out),
    ],
    check=True,
)
device_file = RAW / f"{flow}.device"
device = device_file.read_text().strip() if device_file.exists() else "phone"
meta = {"width": cw, "height": ch, "fps": FPS, "durationMs": int(end * 1000), "device": device, "events": events}
(PUB / f"{flow}.json").write_text(json.dumps(meta, indent=2))
print("wrote", out, out.stat().st_size)

zooms = [e["t"] for e in events if (e["type"] == "tap" and e.get("zoom")) or e.get("focus")]
seconds = end
print(f"camera: {len(zooms)} push-ins over {seconds:.0f}s")
if not zooms:
    print("WARNING camera: no push-ins; add zoom: true to the key tap and a focus to the result mark()")
elif len(zooms) > max(2, seconds / 6):
    print(f"WARNING camera: too many push-ins (more than one per 6s makes the video shaky); keep zoom only on the 3-6 most important moments")
