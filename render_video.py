import argparse
import base64
import functools
import json
import subprocess
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
RENDER_W = 720
RENDER_H = 1280


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--fmt", choices=["png", "jpeg"], default="jpeg")
    parser.add_argument("--start-frame", type=int, default=0)
    parser.add_argument("--end-frame", type=int, default=-1)
    parser.add_argument("--chunk-out", default="", help="Write video-only chunk MP4 for matrix assembly")
    parser.add_argument("--out", default="out/google_maps_traffic_9x16.mp4")
    args = parser.parse_args()

    timeline = json.loads((ROOT / "timeline.json").read_text(encoding="utf-8"))
    total_frames = timeline["totalFrames"]
    start_f = max(0, args.start_frame)
    end_f = total_frames if args.end_frame < 0 else min(total_frames, args.end_frame)
    count = max(0, end_f - start_f)
    if count == 0:
        raise SystemExit(f"Empty frame range [{start_f}, {end_f})")

    is_chunk = bool(args.chunk_out)
    out_path = ROOT / (args.chunk_out if is_chunk else args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    handler = functools.partial(QuietHandler, directory=str(ROOT))
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    vcodec_in = "png" if args.fmt == "png" else "mjpeg"
    mime = "image/png" if args.fmt == "png" else "image/jpeg"

    if is_chunk:
        ffmpeg_cmd = [
            "ffmpeg", "-y",
            "-f", "image2pipe", "-vcodec", vcodec_in, "-framerate", "30", "-i", "-",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "15", "-pix_fmt", "yuv420p",
            str(out_path),
        ]
    else:
        fonts_dir = ROOT / "packaging" / "fonts"
        ass_filter = (
            "ass=packaging/overlays.ass:fontsdir=packaging/fonts"
            if fonts_dir.exists()
            else "ass=packaging/overlays.ass"
        )
        vf = f"scale=1080:1920:flags=lanczos,{ass_filter}"
        ffmpeg_cmd = [
            "ffmpeg", "-y",
            "-f", "image2pipe", "-vcodec", vcodec_in, "-framerate", "30", "-i", "-",
            "-i", str(ROOT / "audio" / "master.wav"),
            "-vf", vf,
            "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-shortest",
            str(out_path),
        ]

    ffmpeg_log = out_path.with_suffix(".ffmpeg.log")
    log_fh = ffmpeg_log.open("wb")
    ffmpeg_proc = subprocess.Popen(
        ffmpeg_cmd,
        cwd=str(ROOT),
        stdin=subprocess.PIPE,
        stdout=subprocess.DEVNULL,
        stderr=log_fh,
    )

    try:
        with sync_playwright() as p:
            launch_kwargs = {
                "headless": True,
                "args": [
                    "--use-gl=angle",
                    "--enable-webgl",
                    "--ignore-gpu-blocklist",
                ],
            }
            if sys.platform == "win32":
                launch_kwargs["channel"] = "chrome"
            browser = p.chromium.launch(**launch_kwargs)
            page = browser.new_page(
                viewport={"width": RENDER_W, "height": RENDER_H},
                device_scale_factor=1,
            )
            page.on("pageerror", lambda err: print("PAGE ERROR:", err, flush=True))
            page.on("console", lambda msg: print("CONSOLE ERROR:", msg.text, flush=True) if msg.type == "error" else None)
            page.goto(f"http://127.0.0.1:{port}/index.html")
            page.wait_for_function("() => window.__SCENE_READY__ === true", timeout=60000)

            print(
                f"Rendering frames [{start_f}..{end_f - 1}] ({count} frames, {RENDER_W}x{RENDER_H}) -> {out_path}",
                flush=True,
            )
            t0 = time.perf_counter()

            js_fn = (
                "([f, mime]) => { window.__RENDER_FRAME__(f); "
                "return document.querySelector('canvas').toDataURL(mime, 0.93); }"
            )
            for idx, f in enumerate(range(start_f, end_f), start=1):
                data_url = page.evaluate(js_fn, [f, mime])
                b64 = data_url.split(",", 1)[1]
                ffmpeg_proc.stdin.write(base64.b64decode(b64))
                if idx % 50 == 0 or idx == count:
                    dt = time.perf_counter() - t0
                    fps_cur = idx / max(0.01, dt)
                    rem = (count - idx) / max(0.01, fps_cur)
                    print(f"  Frame {idx}/{count} ({fps_cur:.2f} fps, ETA {rem:.0f}s)", flush=True)

            browser.close()

        ffmpeg_proc.stdin.close()
        ffmpeg_proc.wait()
        log_fh.close()
        if ffmpeg_proc.returncode != 0:
            print("FFmpeg error:\n", ffmpeg_log.read_text(encoding="utf-8", errors="replace"))
            sys.exit(ffmpeg_proc.returncode)
        ffmpeg_log.unlink(missing_ok=True)
        print(f"Done in {time.perf_counter() - t0:.1f}s -> {out_path}", flush=True)
    finally:
        httpd.shutdown()
        httpd.server_close()


if __name__ == "__main__":
    main()
