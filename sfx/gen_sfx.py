import array
import math
import random
import wave
from pathlib import Path

SFX_DIR = Path(__file__).resolve().parent
SR = 48000


def write_wav(path: Path, samples: list[float]) -> None:
    peak = max((abs(s) for s in samples), default=1.0)
    scale = 0.92 / peak if peak > 0.92 else 1.0
    pcm = array.array("h")
    for s in samples:
        v = int(max(-0.98, min(0.98, s * scale)) * 32767)
        pcm.append(v)
        pcm.append(v)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def make_whoosh(dur: float = 0.55) -> list[float]:
    n = int(SR * dur)
    rng = random.Random(101)
    out = [0.0] * n
    acc = 0.0
    for i in range(n):
        t = i / SR
        u = t / dur
        env = math.sin(math.pi * u) ** 1.7
        acc = acc * 0.91 + rng.uniform(-1.0, 1.0) * 0.09
        sub = 0.35 * math.sin(2.0 * math.pi * (110.0 - 50.0 * u) * t)
        out[i] = (acc * 2.8 + sub) * env * 0.65
    return out


def make_ping(dur: float = 0.42) -> list[float]:
    n = int(SR * dur)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        env = math.exp(-t * 11.0) * (1.0 - math.exp(-t * 240.0))
        sig = (
            0.65 * math.sin(2.0 * math.pi * 1046.5 * t)
            + 0.35 * math.sin(2.0 * math.pi * 1567.98 * t)
        )
        out[i] = sig * env * 0.72
    return out


def make_alert_red(dur: float = 0.90) -> list[float]:
    n = int(SR * dur)
    out = [0.0] * n
    phase = 0.0
    for i in range(n):
        t = i / SR
        freq = 125.0 * math.exp(-t * 4.8) + 38.0
        phase += 2.0 * math.pi * freq / SR
        env = math.exp(-t * 3.6) * (1.0 - math.exp(-t * 180.0))
        thud = math.sin(phase) * env
        warn = 0.25 * math.sin(2.0 * math.pi * 440.0 * t) * math.exp(-t * 8.0)
        out[i] = (thud + warn) * 0.80
    return out


def make_pop(dur: float = 0.22) -> list[float]:
    n = int(SR * dur)
    out = [0.0] * n
    phase = 0.0
    for i in range(n):
        t = i / SR
        freq = 280.0 + 420.0 * math.exp(-t * 28.0)
        phase += 2.0 * math.pi * freq / SR
        env = math.exp(-t * 22.0) * (1.0 - math.exp(-t * 400.0))
        out[i] = math.sin(phase) * env * 0.7
    return out


def make_reroute_chime(dur: float = 0.55) -> list[float]:
    n = int(SR * dur)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        # Two-note GPS navigation chime (D5 -> G5)
        s1 = math.sin(2.0 * math.pi * 587.33 * t) * math.exp(-t * 14.0) if t < 0.22 else 0.0
        t2 = t - 0.14
        s2 = math.sin(2.0 * math.pi * 783.99 * t2) * math.exp(-t2 * 10.0) if t2 >= 0.0 else 0.0
        out[i] = (s1 * 0.6 + s2 * 0.7) * 0.72
    return out


def make_ambient_bed(dur: float = 65.0) -> list[float]:
    n = int(SR * dur)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        pad = (
            0.48 * math.sin(2.0 * math.pi * 65.41 * t)
            + 0.28 * math.sin(2.0 * math.pi * 98.00 * t + 0.5)
            + 0.18 * math.sin(2.0 * math.pi * 130.81 * t + 1.2)
            + 0.10 * math.sin(2.0 * math.pi * 196.00 * t + 0.8)
        )
        pulse = 0.85 + 0.15 * math.sin(2.0 * math.pi * 0.25 * t)
        fade_in = min(1.0, t / 1.2)
        fade_out = min(1.0, max(0.0, (dur - t) / 1.8))
        out[i] = pad * pulse * fade_in * fade_out * 0.45
    return out


def main() -> None:
    write_wav(SFX_DIR / "whoosh.wav", make_whoosh())
    write_wav(SFX_DIR / "ping.wav", make_ping())
    write_wav(SFX_DIR / "alert_red.wav", make_alert_red())
    write_wav(SFX_DIR / "pop.wav", make_pop())
    write_wav(SFX_DIR / "reroute_chime.wav", make_reroute_chime())
    write_wav(SFX_DIR / "ambient_bed.wav", make_ambient_bed())
    print("Generated 6 SFX WAV files in", SFX_DIR)


if __name__ == "__main__":
    main()
