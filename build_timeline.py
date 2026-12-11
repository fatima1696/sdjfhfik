import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent
WORDS_PATH = ROOT / "audio" / "words.json"
TIMELINE_PATH = ROOT / "timeline.json"
ASS_PATH = ROOT / "packaging" / "overlays.ass"

FPS = 30
TOTAL_DURATION_SEC = 42.60
TOTAL_FRAMES = math.ceil(TOTAL_DURATION_SEC * FPS)  # 1278

HIGHLIGHT_KEYWORDS = {
    "GOOGLE", "MAPS", "TRAFFIC", "JAM", "KNOW", "WATCHING", "PHONE", "PHONES",
    "QUIETLY", "WHERE", "FAST", "MOVING", "5", "MILES", "NOTHING", "COFFEE",
    "HUNDREDS", "HIGHWAY", "DROP", "65", "15", "ROAD", "RED", "CRAZY",
    "BERLIN", "ARTIST", "99", "WAGON", "EMPTY", "STREET", "REROUTING",
    "EXIST", "LOOK", "STUCK", "YOU", "ARE",
}

SHOT_DEFS = [
    {"id": 1,  "sceneId": "highway_jam",         "startSec": 0.00,  "endSec": 3.20,  "label": "Aerial Highway Traffic Jam"},
    {"id": 2,  "sceneId": "phone_hud_hook",      "startSec": 3.20,  "endSec": 4.45,  "label": "Dashboard Phone Nav HUD"},
    {"id": 3,  "sceneId": "phone_watching",      "startSec": 4.45,  "endSec": 6.30,  "label": "GPS Satellite Watching Phone"},
    {"id": 4,  "sceneId": "city_telemetry",      "startSec": 6.30,  "endSec": 10.67, "label": "City-Wide Phone Data Pings"},
    {"id": 5,  "sceneId": "single_car_5mph",     "startSec": 10.67, "endSec": 14.00, "label": "Single Car Crawling 5 MPH"},
    {"id": 6,  "sceneId": "coffee_pullover",     "startSec": 14.00, "endSec": 16.10, "label": "Cozy Coffee Shop Pull-Over"},
    {"id": 7,  "sceneId": "highway_speed_drop",  "startSec": 16.10, "endSec": 21.70, "label": "Hundreds Drop 65 to 15 MPH"},
    {"id": 8,  "sceneId": "road_turns_red",      "startSec": 21.70, "endSec": 24.22, "label": "Isometric Map Turns Red"},
    {"id": 9,  "sceneId": "berlin_intro",        "startSec": 24.22, "endSec": 26.72, "label": "Berlin Street & TV Tower"},
    {"id": 10, "sceneId": "wagon_99_phones",     "startSec": 26.72, "endSec": 31.52, "label": "Wagon With 99 Glowing Phones"},
    {"id": 11, "sceneId": "ghost_jam_street",    "startSec": 31.52, "endSec": 33.58, "label": "Empty Street Turns Red"},
    {"id": 12, "sceneId": "cars_rerouting",      "startSec": 33.58, "endSec": 37.20, "label": "Cars Rerouting Around Fake Jam"},
    {"id": 13, "sceneId": "driver_look_around",  "startSec": 37.20, "endSec": 39.92, "label": "Driver POV Brake Lights"},
    {"id": 14, "sceneId": "you_are_the_traffic", "startSec": 39.92, "endSec": 42.60, "label": "Pull-Back River of Phone Nodes"},
]

CALLOUTS = [
    {"startSec": 12.05, "endSec": 13.70, "text": "5 mph", "style": "StatYellow"},
    {"startSec": 19.30, "endSec": 21.45, "text": "65 → 15 mph", "style": "StatOrange"},
    {"startSec": 25.95, "endSec": 26.72, "text": "Berlin", "style": "StatYellow"},
    {"startSec": 27.55, "endSec": 29.35, "text": "99 phones", "style": "StatOrange"},
    {"startSec": 35.35, "endSec": 37.10, "text": "0 real cars", "style": "StatOrange"},
    {"startSec": 41.15, "endSec": 42.55, "text": "you are the traffic", "style": "StatYellow"},
]

SFX_EVENTS = [
    {"atSec": 3.18,  "file": "sfx/whoosh.wav",        "gainDb": -13, "trigger": "Cut to dashboard phone"},
    {"atSec": 5.30,  "file": "sfx/ping.wav",          "gainDb": -11, "trigger": "Watching your phone GPS ping"},
    {"atSec": 7.60,  "file": "sfx/ping.wav",          "gainDb": -13, "trigger": "City telemetry ping"},
    {"atSec": 12.05, "file": "sfx/pop.wav",           "gainDb": -11, "trigger": "5 MPH callout"},
    {"atSec": 16.08, "file": "sfx/whoosh.wav",        "gainDb": -13, "trigger": "Cut to highway speed drop"},
    {"atSec": 22.00, "file": "sfx/alert_red.wav",     "gainDb": -10, "trigger": "Road turns red impact"},
    {"atSec": 25.95, "file": "sfx/pop.wav",           "gainDb": -11, "trigger": "Berlin callout"},
    {"atSec": 27.55, "file": "sfx/pop.wav",           "gainDb": -10, "trigger": "99 phones callout"},
    {"atSec": 32.35, "file": "sfx/alert_red.wav",     "gainDb": -11, "trigger": "Berlin street turns red"},
    {"atSec": 34.45, "file": "sfx/reroute_chime.wav", "gainDb": -10, "trigger": "Cars start rerouting"},
    {"atSec": 39.90, "file": "sfx/whoosh.wav",        "gainDb": -12, "trigger": "Final pull-back reveal"},
]


def chunk_subtitles(words: list[dict]) -> list[dict]:
    # Reference video style: crisp 1-2 short lowercase/sentence-case words at a time!
    cues = []
    buf = []
    for i, w in enumerate(words):
        buf.append(w)
        text_len = sum(len(x["text"]) for x in buf) + len(buf) - 1
        next_gap = (words[i + 1]["startSec"] - w["endSec"]) if i + 1 < len(words) else 1.0
        if next_gap > 0.16 or len(buf) >= 2 or text_len >= 11:
            cues.append({
                "startSec": buf[0]["startSec"],
                "endSec": min(
                    buf[-1]["endSec"] + 0.06,
                    words[i + 1]["startSec"] if i + 1 < len(words) else buf[-1]["endSec"] + 0.35,
                ),
                "words": [x["text"] for x in buf],
            })
            buf = []
    if buf:
        cues.append({
            "startSec": buf[0]["startSec"],
            "endSec": buf[-1]["endSec"] + 0.35,
            "words": [x["text"] for x in buf],
        })
    return cues


def fmt_ass_time(sec: float) -> str:
    sec = max(0.0, sec)
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = sec % 60
    return f"{h}:{m:02d}:{s:05.2f}"


def style_subtitle_line(word_list: list[str]) -> str:
    # Match reference clean lowercase/natural-case white bold text with crisp ink outline
    return " ".join(w.lower() if w not in ("Google", "Maps", "Berlin") else w for w in word_list)


def write_ass(cues: list[dict]) -> None:
    ASS_PATH.parent.mkdir(parents=True, exist_ok=True)
    header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: SubMain,Montserrat ExtraBold,64,&H00FFFFFF,&H00FFFFFF,&H00141821,&H60000000,-1,0,0,0,100,100,0,0,1,4.5,0,2,70,70,760,1
Style: StatOrange,Montserrat Black,86,&H0049BEF0,&H0049BEF0,&H00141821,&H80000000,-1,0,0,0,100,100,0,0,1,7,0,8,50,50,280,1
Style: StatYellow,Montserrat Black,86,&H0049BEF0,&H0049BEF0,&H00141821,&H80000000,-1,0,0,0,100,100,0,0,1,7,0,8,50,50,280,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [header]
    for c in CALLOUTS:
        dur_ms = int((c["endSec"] - c["startSec"]) * 1000)
        fade_out_start = max(120, dur_ms - 150)
        anim = (
            rf"{{\move(540,320,540,280,0,120)"
            rf"\t(0,120,\fscx106\fscy106)\t(120,220,\fscx100\fscy100)"
            rf"\t({fade_out_start},{dur_ms},\alpha&HFF&)}}"
        )
        lines.append(
            f"Dialogue: 1,{fmt_ass_time(c['startSec'])},{fmt_ass_time(c['endSec'])},{c['style']},,0,0,0,,{anim}{c['text']}"
        )
    for cue in cues:
        styled = style_subtitle_line(cue["words"])
        lines.append(
            f"Dialogue: 0,{fmt_ass_time(cue['startSec'])},{fmt_ass_time(cue['endSec'])},SubMain,,0,0,0,,{styled}"
        )

    ASS_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> None:
    words = json.loads(WORDS_PATH.read_text(encoding="utf-8"))
    shots = []
    for s in SHOT_DEFS:
        sf = round(s["startSec"] * FPS)
        ef = round(s["endSec"] * FPS)
        shots.append({**s, "startFrame": sf, "endFrame": ef})
    shots[-1]["endFrame"] = TOTAL_FRAMES

    cues = chunk_subtitles(words)
    write_ass(cues)

    timeline = {
        "fps": FPS,
        "width": 1080,
        "height": 1920,
        "totalFrames": TOTAL_FRAMES,
        "durationSec": TOTAL_DURATION_SEC,
        "shots": shots,
        "subtitles": cues,
        "callouts": CALLOUTS,
        "sfx": SFX_EVENTS,
    }
    TIMELINE_PATH.write_text(json.dumps(timeline, indent=2), encoding="utf-8")
    print(f"Wrote timeline.json ({len(shots)} shots, {len(cues)} subtitle cues, {TOTAL_FRAMES} frames)")
    print(f"Wrote {ASS_PATH}")


if __name__ == "__main__":
    main()
