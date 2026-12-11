import asyncio
import json
from pathlib import Path
import edge_tts

ROOT = Path(__file__).resolve().parent.parent
SCRIPT_PATH = ROOT / "audio" / "script.txt"
OUT_MP3 = ROOT / "audio" / "vocals_raw.mp3"
OUT_WORDS = ROOT / "audio" / "words.json"

VOICE = "en-US-AndrewNeural"
RATE = "+6%"


async def main() -> None:
    text = SCRIPT_PATH.read_text(encoding="utf-8").strip()
    communicate = edge_tts.Communicate(text, VOICE, rate=RATE, boundary="WordBoundary")
    words = []
    with OUT_MP3.open("wb") as audio_file:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_file.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start_sec = chunk["offset"] / 10_000_000.0
                dur_sec = chunk["duration"] / 10_000_000.0
                words.append({
                    "text": chunk["text"],
                    "startSec": round(start_sec, 4),
                    "endSec": round(start_sec + dur_sec, 4),
                })

    OUT_WORDS.write_text(json.dumps(words, indent=2), encoding="utf-8")
    print(f"Generated {OUT_MP3} with {len(words)} word events.")
    if words:
        print(f"Last word ends at {words[-1]['endSec']:.2f}s")


if __name__ == "__main__":
    asyncio.run(main())
