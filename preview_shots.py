import json
import subprocess
import sys
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
TIMELINE = json.loads((ROOT / "timeline.json").read_text(encoding="utf-8"))
OUT_DIR = ROOT / "out" / "preview"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def main() -> None:
    server = subprocess.Popen(
        [sys.executable, "-m", "http.server", "4175", "--bind", "127.0.0.1"],
        cwd=str(ROOT),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    time.sleep(1.0)
    try:
        with sync_playwright() as p:
            launch_kwargs = {
                "headless": True,
                "args": ["--use-gl=angle", "--enable-webgl", "--ignore-gpu-blocklist"],
            }
            if sys.platform == "win32":
                launch_kwargs["channel"] = "chrome"
            browser = p.chromium.launch(**launch_kwargs)
            page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
            errors = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)

            page.goto("http://127.0.0.1:4175/index.html")
            page.wait_for_function("() => window.__SCENE_READY__ === true", timeout=20000)

            for idx, shot in enumerate(TIMELINE["shots"]):
                mid_frame = int(shot["startFrame"] + (shot["endFrame"] - shot["startFrame"]) * 0.55)
                if idx == 0:
                    mid_frame = 25
                page.evaluate(f"window.__RENDER_FRAME__({mid_frame})")
                page.screenshot(path=str(OUT_DIR / f"shot_{shot['id']:02d}.png"), type="png")

            if errors:
                print("Console/Page errors:", errors)
            else:
                print("Zero console/page errors! Captured all 14 shots.")
            browser.close()
    finally:
        server.terminate()
        server.wait()


if __name__ == "__main__":
    main()
