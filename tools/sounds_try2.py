import json
import os
import pathlib
import re
import subprocess

import numpy as np
from scipy import signal

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
SPLAT = str(WORKSHOP)
OUT = SPLAT + "/bank/better-sounds-2"
GAME = OUT + "/raw/"
NEAR = SPLAT + "/bank/better-sounds/raw/"
R = 48000
rng = np.random.default_rng(1867)

RE = ("Red Eclipse", "Red Eclipse Team", "CC BY-SA 4.0", "https://github.com/redeclipse/sounds")
SN = (
    "The Free Firearm Sound Library",
    "Still North Media",
    "CC0 1.0",
    "https://archive.org/details/the-free-firearm-sound-effects-library-by-still-north-media",
)
MT = "https://github.com/minetest/minetest_game/tree/master/mods/default"
STEPS = {
    "hard": ("Minetest Game, hard footsteps (from a recording by Erdie)", "Erdie", "CC BY 3.0", MT),
    "grass": ("Minetest Game, grass footsteps", "Mito551", "CC BY-SA 3.0", MT),
    "gravel": ("Minetest Game, gravel footsteps", "Mito551", "CC BY-SA 3.0", MT),
    "snow": ("Minetest Game, snow footsteps (from a recording by Ryding)", "Ryding", "CC0 1.0", MT),
}


def wave(path):
    b = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(R), "-f", "f32le", "-"],
        capture_output=True,
        check=True,
    ).stdout
    return np.frombuffer(b, np.float32).astype(np.float64)


def band(x, low=None, high=None, order=2):
    if low:
        x = signal.sosfilt(signal.butter(order, low, "highpass", fs=R, output="sos"), x)
    if high:
        x = signal.sosfilt(signal.butter(order, high, "lowpass", fs=R, output="sos"), x)
    return x


def fade(x, up=0.002, down=0.05):
    x = x.copy()
    a, b = min(len(x), int(up * R)), min(len(x), int(down * R))
    x[:a] *= np.linspace(0, 1, a)
    x[len(x) - b :] *= np.linspace(1, 0, b) ** 1.5
    return x


def put(bed, x, at, gain=1.0):
    a = int(at * R)
    n = max(0, min(len(x), len(bed) - a))
    bed[a : a + n] += x[:n] * gain


def unit(x):
    return x / max(np.abs(x).max(), 1e-9)


def onset(x, share=0.05):
    return x[max(0, int(np.argmax(np.abs(x) > share * np.abs(x).max())) - int(0.001 * R)) :]


def game(name):
    return unit(onset(wave(GAME + "redeclipse/" + name + ".ogg")))


def near(key, at):
    x = wave(NEAR + key + ".wav")[int(max(0, at - 0.05) * R) :][: 2 * R]
    return unit(onset(x, 0.2)[: int(1.2 * R)])


def room(walls, tail, seconds, high=2600, wet=0.035):
    ir = np.zeros(int(seconds * R))
    for n, wall in enumerate(walls):
        for bounce in range(1, 5):
            delay = 2 * wall * bounce / 343 * rng.uniform(0.96, 1.04)
            if delay >= seconds:
                break
            tick = np.zeros(int(0.012 * R))
            tick[0] = 1
            tick += band(rng.standard_normal(len(tick)), 500, 4000) * np.exp(-np.arange(len(tick)) / (0.002 * R)) * 0.35
            put(ir, band(tick, 120, 7000 / bounce, 1), delay, 0.62**bounce * (1 if n % 2 else -1))
    t = np.arange(len(ir)) / R
    return (
        ir
        + band(rng.standard_normal(len(ir)), 150, high)
        * np.exp(-6.9 * t / tail)
        * np.clip((t - 0.02) / 0.07, 0, 1)
        * wet
    )


def echoed(x, ir, share):
    out = np.zeros(len(x) + len(ir))
    put(out, x, 0)
    put(out, unit(signal.fftconvolve(x[: int(0.25 * R)], ir)), 0, share)
    return out


def thump(hz, decay):
    t = np.arange(int(0.3 * R)) / R
    body = np.sin(2 * np.pi * np.cumsum(hz * 0.5 + hz * np.exp(-t / 0.03)) / R) * np.exp(-t / decay)
    return fade(
        unit(body + 0.5 * band(rng.standard_normal(len(t)), None, hz * 2.5) * np.exp(-t / (decay * 0.7))), 0.002, 0.06
    )


def slide():
    out = np.zeros(int(0.14 * R))
    for at, hz, loud in ((0.0, 3200, 1.0), (0.055, 2100, 0.8)):
        t = np.arange(int(0.025 * R)) / R
        put(out, band(rng.standard_normal(len(t)), hz * 0.7, hz * 1.4) * np.exp(-t / 0.004), at, loud)
    return unit(out)


def squashed(x, drive):
    return np.tanh(unit(x) * drive) / np.tanh(drive)


WEIGHT = {"pistol": (150, 0.06, 0.9), "burst": (130, 0.045, 0.8)}


def all_game(kind, n, ir):
    name = "weapons-pistol-primary" if kind == "pistol" else "weapons-smg-primary"
    return echoed(game(name + ("", "2", "3")[n % 3]), ir, 0.18)


def real_crack_game_body(kind, n, ir):
    take = near(*[("A_42P", 0.94), ("A_42P", 5.0)][n % 2])
    name = "weapons-pistol-primary" if kind == "pistol" else "weapons-smg-primary"
    out = np.zeros(int(0.8 * R))
    put(out, fade(band(take[: int(0.11 * R)], 500), 0.0005, 0.07), 0, 0.85)
    put(out, fade(band(game(name + ("", "2", "3")[n % 3])[: int(0.6 * R)], None, 2500), 0.004, 0.2), 0.002, 0.8)
    put(out, slide(), 0.075, 0.12)
    return echoed(squashed(out, 1.6), ir, 0.22)


def all_free(kind, n, ir):
    hz, decay, loud = WEIGHT[kind]
    take = near(*[("X_39P", 6.44), ("X_39P", 10.66), ("X_39P", 1.41)][n % 3])
    out = np.zeros(int(0.8 * R))
    put(
        out,
        fade(band(take[: int(0.08 * R)], 1500) * np.exp(-np.arange(int(0.08 * R)) / (0.02 * R)), 0.0005, 0.03),
        0,
        0.8,
    )
    put(
        out,
        fade(band(take[: int(0.5 * R)], 100, 4500) * np.exp(-np.arange(int(0.5 * R)) / (0.12 * R)), 0.003, 0.2),
        0,
        0.9,
    )
    put(out, thump(hz * rng.uniform(0.94, 1.06), decay), 0.004, loud)
    put(out, slide(), 0.085, 0.14)
    return echoed(squashed(out, 2.6), ir, 0.3)


def shooting(recipe):
    ir = room([9, 14, 27], 1.1, 1.3)
    bed = np.zeros(int(12.0 * R))
    for n, at in enumerate((0.3, 1.9, 3.3, 4.5)):
        put(bed, recipe("pistol", n, ir), at, 0.8)
    for n in range(7):
        put(bed, recipe("burst", n, ir), 6.4 + n * 0.095 + rng.uniform(-0.004, 0.004), 0.62)
    for n, at in enumerate((9.0, 9.7)):
        put(bed, recipe("pistol", n + 1, ir), at, 0.8)
    return fade(bed, 0.002, 0.8)


def step_takes(ground, foot):
    if ground == "concrete":
        found = [game(f"player-step{foot}{n}") for n in ("", "2", "3", "4", "5")]
    else:
        count = {"hard": 3, "grass": 3, "gravel": 4, "snow": 4}[ground]
        found = [unit(onset(wave(f"{GAME}minetest/{ground}_footstep.{n}.ogg"))) for n in range(1, count + 1)]
        found = found[0 if foot == "l" else 1 :: 2] or found
    return [fade(band(x[: int(0.2 * R)], 90, 7000), 0.004, 0.09) for x in found]


PACE = {"walk": (0.55, -13), "run": (0.34, -8), "crouch": (0.72, -26)}


def walking(script, hall=()):
    bed = np.zeros(int(sum(s for _, _, s in script) * R) + R // 2)
    start, foot, k = 0.15, "l", 0
    ir = room([4, 7, 11], 1.3, 1.4, 3500, 0.06)
    for ground, pace, seconds in script:
        every, level = PACE[pace]
        t = 0.0
        while t < seconds - 0.1:
            takes = step_takes(ground, foot)
            x = unit(signal.resample(takes[k % len(takes)], int(len(takes[k % len(takes)]) * rng.uniform(0.95, 1.05))))
            if pace == "crouch":
                x = unit(band(x, None, 2200))
            gain = 10 ** ((level + rng.uniform(-1.5, 1.5)) / 20)
            one = np.zeros(int(0.4 * R))
            put(one, x, 0.0 if pace == "run" else 0.075, gain)
            if pace != "run":
                put(one, fade(band(x[: int(0.05 * R)], None, 900), 0.003, 0.03), 0.0, gain * 0.55)
            if ground in hall:
                one = echoed(one, ir, 0.22 * gain)
            put(bed, one, start + t)
            t += every * rng.uniform(0.96, 1.04)
            foot = "r" if foot == "l" else "l"
            k += 1
        start += seconds
    return fade(bed, 0.002, 0.3)


def told(x):
    err = subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-nostats",
            "-f",
            "f32le",
            "-ar",
            str(R),
            "-ac",
            "1",
            "-i",
            "-",
            "-af",
            "ebur128=peak=true",
            "-f",
            "null",
            "-",
        ],
        input=x.astype(np.float32).tobytes(),
        capture_output=True,
        check=True,
    ).stderr.decode()
    summary = err[err.rindex("Summary:") :]
    return float(re.search(r"I:\s+(-?[\d.]+) LUFS", summary)[1]), float(
        re.search(r"Peak:\s+(-?[\d.]+) dBFS", summary)[1]
    )


def levelled(x, target):
    knee, top = 0.6, 0.84
    for _ in range(6):
        x = x * 10 ** ((target - told(x)[0]) / 20)
        over = np.abs(x) > knee
        x = np.where(over, np.sign(x) * (knee + (top - knee) * np.tanh((np.abs(x) - knee) / (top - knee))), x)
    return x


def write(name, x, target):
    x = levelled(x, target)
    x = fade(np.concatenate([np.zeros(int(0.05 * R)), band(x, 30), np.zeros(int(0.1 * R))]), 0.004, 0.05)
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "f32le",
            "-ar",
            str(R),
            "-ac",
            "1",
            "-i",
            "-",
            "-c:a",
            "aac_at",
            "-b:a",
            "160k",
            "-movflags",
            "+faststart",
            f"{OUT}/{name}.m4a",
        ],
        input=x.astype(np.float32).tobytes(),
        check=True,
    )
    loud, peak = told(wave(f"{OUT}/{name}.m4a"))
    print(f"{name}: {len(x) / R:.1f} s, {loud} LUFS, peak {peak} dBFS")
    return {"file": name + ".m4a", "seconds": round(len(x) / R, 1), "lufs": loud, "peak": peak}


def main():
    made = []
    for n, (recipe, sources, note) in enumerate(
        (
            (all_game, [RE], "game-made shots as they are (pistol, submachine gun), with a made street echo"),
            (
                real_crack_game_body,
                [SN, RE],
                "recorded crack on a game-made body, made mechanism click and street echo",
            ),
            (all_free, [SN], "recorded pistol only, made thump, mechanism click and street echo; no share-alike"),
        ),
        1,
    ):
        x = shooting(recipe)
        made.append((write(f"shooting-{n}", x, -20), note, sources))
    for n, (script, hall, sources, note) in enumerate(
        (
            (
                [("hard", "walk", 3.5), ("hard", "run", 3.0), ("grass", "walk", 2.8), ("gravel", "walk", 2.8)],
                (),
                [STEPS["hard"], STEPS["grass"], STEPS["gravel"]],
                "pavement walking, running, then grass and gravel",
            ),
            (
                [
                    ("concrete", "walk", 3.5),
                    ("concrete", "run", 3.0),
                    ("concrete", "crouch", 2.5),
                    ("concrete", "walk", 3.0),
                ],
                ("concrete",),
                [RE],
                "left and right takes in a stone hall: walking, running, crouched",
            ),
            (
                [("snow", "walk", 3.5), ("snow", "run", 3.0), ("snow", "crouch", 2.5), ("hard", "walk", 3.0)],
                (),
                [STEPS["snow"], STEPS["hard"]],
                "snow: walking, running, crouched, then pavement",
            ),
        ),
        1,
    ):
        made.append((write(f"walking-{n}", walking(script, hall), -31), note, sources))
    json.dump(
        [
            dict(info, note=note, sources=[dict(zip(("title", "author", "licence", "link"), s)) for s in sources])
            for info, note, sources in made
        ],
        open(OUT + "/sources.json", "w"),
        indent=1,
    )


main()
