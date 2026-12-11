import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def main() -> None:
    timeline = json.loads((ROOT / "timeline.json").read_text(encoding="utf-8"))
    dur = timeline["durationSec"]
    sfx_events = timeline["sfx"]

    cmd = [
        "ffmpeg", "-y",
        "-i", str(ROOT / "audio" / "vocals.wav"),
        "-i", str(ROOT / "sfx" / "ambient_bed.wav"),
    ]

    filter_parts = [
        f"[0:a]apad=whole_dur={dur:.2f}[v]",
        "[1:a]volume=-27dB[amb]",
    ]
    mix_labels = ["[v]", "[amb]"]

    for idx, ev in enumerate(sfx_events):
        cmd.extend(["-i", str(ROOT / ev["file"])])
        in_idx = idx + 2
        delay_ms = int(round(ev["atSec"] * 1000))
        gain = ev["gainDb"]
        lbl = f"[s{idx}]"
        filter_parts.append(f"[{in_idx}:a]adelay={delay_ms}|{delay_ms},volume={gain}dB{lbl}")
        mix_labels.append(lbl)

    mix_in = "".join(mix_labels)
    filter_parts.append(
        f"{mix_in}amix=inputs={len(mix_labels)}:duration=first:normalize=0,"
        "loudnorm=I=-17:TP=-1.5:LRA=7:print_format=summary[aout]"
    )

    cmd.extend([
        "-filter_complex", ";".join(filter_parts),
        "-map", "[aout]",
        "-ar", "48000", "-ac", "2",
        str(ROOT / "audio" / "master.wav"),
    ])

    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print(res.stderr)
        raise SystemExit(res.returncode)
    tail = "\n".join(res.stderr.strip().splitlines()[-12:])
    print(tail)
    print("Wrote audio/master.wav")


if __name__ == "__main__":
    main()
