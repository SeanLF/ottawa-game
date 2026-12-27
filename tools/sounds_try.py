import html
import json
import os
import pathlib
import re
import subprocess
import sys

import numpy as np
from scipy import signal
from scipy.ndimage import minimum_filter1d, uniform_filter1d

WORKSHOP = pathlib.Path(os.environ.get("OTTAWA_WORKSHOP") or pathlib.Path.home() / "Developer/ottawa-workshop")
SPLAT = str(WORKSHOP)
BANK = SPLAT + "/bank/sounds"
OUT = SPLAT + "/bank/better-sounds"
sys.path.append(BANK)
from find import rows

R = 44100
rng = np.random.default_rng(3000)
used = {}


def path(key):
    import os

    for d in (OUT + "/raw/", BANK + "/raw/", BANK + "/firearm/"):
        if os.path.exists(d + key + ".wav"):
            return d + key + ".wav"
    raise SystemExit("missing " + key)


def wave(key, at=0.0, long=None):
    cut = ["-ss", str(at)] + (["-t", str(long)] if long else [])
    b = subprocess.run(
        ["ffmpeg", "-v", "error", *cut, "-i", path(key), "-ac", "1", "-ar", str(R), "-f", "f32le", "-"],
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


def rms(x):
    return float(np.sqrt(np.mean(x**2)) + 1e-12)


def fade(x, up=0.004, down=0.05):
    x = x.copy()
    a, b = min(len(x), int(up * R)), min(len(x), int(down * R))
    x[:a] *= np.linspace(0, 1, a)
    x[len(x) - b :] *= np.linspace(1, 0, b) ** 1.5
    return x


def put(bed, x, at, gain=1.0):
    a = int(at * R)
    n = min(len(x), len(bed) - a)
    bed[a : a + n] += x[:n] * gain


def peaks(x, gap, many):
    env = uniform_filter1d(np.abs(x), int(0.03 * R))
    found, _ = signal.find_peaks(env, distance=int(gap * R), height=np.percentile(env, 70))
    best = sorted(found, key=lambda k: -env[k])[:many]
    return sorted(best)


def cut_steps(key, gap, many, before, after, low=80, high=None):
    x = band(wave(key), low, high)
    out = []
    for k in peaks(x, gap, many):
        a = max(0, k - int(before * R))
        one = fade(x[a : k + int(after * R)], 0.008, after * 0.5)
        out.append(one / rms(one))
    return out


def walking(sidewalk, snow):
    bed = np.zeros(int(8.6 * R))
    t = 0.1
    for set_, count, pace, level in ((sidewalk, 10, 0.54, 1.0), (snow, 4, 0.62, 1.15)):
        order = []
        while len(order) < count:
            order += [i for i in rng.permutation(len(set_)) if not order or i != order[-1]]
        for n in range(count):
            one = set_[order[n]]
            speed = (0.975 if n % 2 else 1.025) * rng.uniform(0.98, 1.02)
            one = np.interp(np.arange(0, len(one) - 1, speed), np.arange(len(one)), one)
            put(
                bed, one, t + rng.uniform(-0.012, 0.012), 0.05 * level * (0.9 if n % 2 else 1.0) * rng.uniform(0.9, 1.1)
            )
            t += pace
        t += 0.45
    return bed[: int((t - 0.3) * R)]


def loop(key, at, long, seam=0.25):
    x = wave(key, at, long + seam)
    n, s = len(x) - int(seam * R), int(seam * R)
    one = x[:n].copy()
    k = np.linspace(0, np.pi / 2, s)
    one[:s] = one[:s] * np.sin(k) + x[n : n + s] * np.cos(k)
    one /= np.maximum(uniform_filter1d(np.abs(one), R // 2, mode="wrap"), 1e-6)
    return one / rms(one)


def played(one, rate):
    where = np.cumsum(rate) % len(one)
    return np.interp(where, np.arange(len(one) + 1), np.append(one, one[0]))


def engine(loops, rpm):
    refs = np.log([r for _, r in loops])
    where = np.interp(np.log(rpm), refs, np.arange(len(refs)))
    out = np.zeros_like(rpm)
    for i, (one, ref) in enumerate(loops):
        away = np.clip(np.abs(where - i), 0, 1)
        out += played(one, rpm / ref) * np.cos(away * np.pi / 2)
    return out


LONG = 12.0
T = np.arange(int(LONG * R)) / R


def drive_speed(go, stop_pull):
    knots_t = [0, go, go + 0.8, go + 2.0, go + 3.2, go + 4.2, 8.0, 8.6, 9.6, stop_pull, LONG]
    knots_v = [0, 0, 1.8, 7.0, 11.6, 13.9, 13.9, 11.5, 5.0, 0, 0]
    return np.maximum(0, uniform_filter1d(np.interp(T, knots_t, knots_v), int(0.35 * R)))


def gas_of(speed):
    pull = np.gradient(speed) * R
    gas = np.clip(0.35 + pull / 5.0, 0.05, 1)
    gas[speed < 0.15] = 0.15
    return gas


def gearbox(speed, idle, shift, tops, slip, dip):
    gear = np.zeros(len(speed), int)
    k = 0
    step = R // 100
    for a in range(0, len(speed), step):
        v = speed[a]
        if k < len(tops) - 1 and v > tops[k] * 0.98:
            k += 1
        elif k > 0 and v < tops[k - 1] * 0.62:
            k -= 1
        gear[a : a + step] = k
    rpm = np.maximum(idle, speed * shift / np.array(tops)[gear])
    slipping = (gear == 0) & (speed > 0.05) & (gas_of(speed) > 0.4)
    rpm[slipping] = np.maximum(rpm[slipping], slip)
    rpm = uniform_filter1d(rpm, int(dip * R))
    cut = np.ones(len(speed))
    for a in np.where(np.diff(gear) > 0)[0]:
        cut[a : a + int(dip * R)] = 0.25
    return rpm, uniform_filter1d(cut, int(0.08 * R))


def steady_noise(key, at, long, many):
    x = wave(key, at, long)
    _, _, z = signal.stft(x, R, nperseg=4096)
    mag = np.sqrt(np.mean(np.abs(z) ** 2, axis=1))
    frames = many // 2048 + 4
    spec = mag[:, None] * np.exp(2j * np.pi * rng.random((len(mag), frames)))
    _, y = signal.istft(spec, R, nperseg=4096)
    y = y[4096 : 4096 + many]
    return y / rms(y)


def road(speed, tire, wind):
    share = speed / 13.9
    slow = band(tire, 40, 500)
    fast = band(tire, 40, 2500)
    air = band(rng.standard_normal(len(speed)), 250, 1400, 1)
    air /= rms(air)
    gust = 1 + 0.12 * np.sin(2 * np.pi * 0.7 * T) * np.sin(2 * np.pi * 0.23 * T + 1)
    mix = np.clip(share, 0, 1)
    return (slow * (1 - mix) + fast * mix) * share**1.3 * wind[0] + air * share**2.6 * wind[1] * gust


def petrol():
    loops = [
        (loop("147242", 0.2, 3.4), 870),
        (loop("381776", 0.2, 3.0), 2100),
        (loop("370319", 0.6, 1.7), 2800),
        (loop("370319", 4.2, 0.9, 0.12), 4170),
    ]
    speed = drive_speed(1.6, 10.8)
    gas = gas_of(speed)
    rpm, cut = gearbox(speed, 870, 3400, [5.0, 9.0, 13.2, 19.0], 1700, 0.16)
    motor = (
        engine(loops, rpm)
        * (0.45 + 0.55 * uniform_filter1d(gas, R // 8))
        * cut
        * (0.55 + 0.45 * np.clip(rpm / 3200, 0, 1))
    )
    x = wave("148628", 5.0, 2.4)
    first = np.argmax(np.abs(x) > 0.05 * np.abs(x).max())
    start = fade(x[first : first + int(1.45 * R)], 0.01, 0.45)
    start /= rms(start)
    motor *= np.clip((T - 0.95) / 0.45, 0, 1)
    bed = 0.09 * motor + road(speed, steady_noise("170421", 5.6, 2.2, len(T)), (0.05, 0.018))
    put(bed, start, 0.05, 0.085)
    return fade(bed, 0.01, 0.5)


def truck():
    loops = [
        (loop("174618", 6.0, 7.0), 620),
        (loop("251547", 2.0, 6.0), 860),
        (loop("12500", 2.0, 6.0), 1340),
        (loop("406194", 10.6, 2.6), 1800),
    ]
    speed = drive_speed(2.0, 10.9)
    gas = gas_of(speed)
    rpm, cut = gearbox(speed, 620, 1850, [2.6, 4.6, 7.2, 10.4, 15.0], 1050, 0.34)
    motor = (
        engine(loops, rpm)
        * (0.55 + 0.45 * uniform_filter1d(gas, R // 6))
        * cut
        * (0.65 + 0.35 * np.clip(rpm / 1800, 0, 1))
    )
    x = wave("174618", 0.1, 2.6)
    start = fade(x, 0.02, 0.6)
    start /= rms(start)
    motor *= np.clip((T - 1.6) / 0.6, 0, 1)
    bed = 0.11 * motor + road(speed, steady_noise("170421", 5.6, 2.2, len(T)), (0.055, 0.012))
    put(bed, start, 0.0, 0.09)
    air = band(wave("393663", 0.35, 2.0), 200)
    air = fade(air / rms(air), 0.02, 0.8)
    put(bed, air, 10.75, 0.11)
    put(bed, fade(air[int(0.1 * R) : int(0.55 * R)], 0.02, 0.2), 1.75, 0.045)
    return fade(bed, 0.01, 0.4)


def electric():
    speed = drive_speed(0.8, 10.8)
    pull = uniform_filter1d(np.gradient(speed) * R, R // 6)
    load = np.clip(0.22 + np.maximum(pull, 0) / 4.0 + np.maximum(-pull, 0) / 7.0, 0, 1)
    turn = 2 * np.pi * np.cumsum(speed * 31.0 + 0.001) / R
    whine = np.zeros_like(T)
    for order, much in ((1.0, 1.0), (2.0, 0.35), (4.0, 0.22), (5.97, 0.14), (12.0, 0.05)):
        whine += much * np.sin(order * turn + rng.uniform(0, 6))
    moving = np.clip(speed / 1.2, 0, 1)
    carrier = 0.05 * moving * np.clip(1 - speed / 9, 0, 1) * np.sin(2 * np.pi * 4000 * T + 1.6 * np.sin(turn))
    bed = (0.04 * whine + carrier) * load * moving
    bed += road(speed, steady_noise("170421", 5.6, 2.2, len(T)), (0.085, 0.022))
    return fade(bed, 0.01, 0.4)


def shot(key, at):
    x = wave(key, max(0, at - 0.05), 2.0)
    top = np.abs(x).max()
    first = max(0, int(np.argmax(np.abs(x) > 0.2 * top)) - int(0.002 * R))
    x = x[first : first + int(1.6 * R)]
    return x / np.abs(x).max()


def street(walls, tail, seconds):
    ir = np.zeros(int(seconds * R))
    for n, wall in enumerate(walls):
        for bounce in range(1, 5):
            delay = 2 * wall * bounce / 343 * rng.uniform(0.96, 1.04)
            if delay >= seconds:
                break
            tick = np.zeros(int(0.012 * R))
            tick[0] = 1
            tick += band(rng.standard_normal(len(tick)), 500, 4000) * np.exp(-np.arange(len(tick)) / (0.002 * R)) * 0.35
            tick = band(tick, 120, 7000 / bounce, 1)
            put(ir, tick, delay, 0.62**bounce * (1 if n % 2 else -1))
    noise = band(rng.standard_normal(len(ir)), 150, 2600)
    t = np.arange(len(ir)) / R
    ir += noise * np.exp(-6.9 * t / tail) * np.clip((t - 0.03) / 0.09, 0, 1) * 0.035
    return ir


def layered(x, kind, look):
    weight = {"pistol": (1.0, 0.75, 150), "rifle": (1.15, 1.0, 120), "shotgun": (1.0, 1.35, 90)}[kind]
    out = np.zeros(int(2.6 * R))
    crack = band(x[: int(0.09 * R)], 1800) * np.exp(-np.arange(int(0.09 * R)) / (0.018 * R))
    put(out, crack, 0, look["crack"] * weight[0])
    body = fade(band(x, 60, 5200), 0.001, 0.4) * np.exp(-np.arange(len(x)) / (look["ring"] * R))
    put(out, body, 0, look["body"])
    low = band(x[: int(0.5 * R)], None, weight[2], 3) * np.exp(-np.arange(int(0.5 * R)) / (0.11 * R))
    low /= max(np.abs(low).max(), 1e-6)
    put(out, fade(low, 0.001, 0.15), 0, look["thump"] * weight[1])
    t = np.arange(int(0.16 * R)) / R
    punch = np.sin(2 * np.pi * np.cumsum(weight[2] * 0.45 + weight[2] * np.exp(-t / 0.025)) / R) * np.exp(-t / 0.05)
    put(out, fade(punch, 0.002, 0.04), 0, look["thump"] * weight[1] * 0.45)
    out = np.tanh(out * look["drive"]) / np.tanh(look["drive"])
    sent = signal.fftconvolve(x[: int(0.2 * R)], look["ir"])
    sent /= max(np.abs(sent).max(), 1e-6)
    put(out, sent, 0, look["echo"])
    return fade(out, 0.0005, 0.5)


def shooting(look, pistol, rifle, shotgun):
    bed = np.zeros(int(7.0 * R))
    for (key, at), kind, when in (
        (pistol[0], "pistol", 0.1),
        (pistol[1], "pistol", 0.95),
        (rifle, "rifle", 2.3),
        (shotgun, "shotgun", 4.3),
    ):
        put(bed, layered(shot(key, at), kind, look), when, {"pistol": 0.5, "rifle": 0.62, "shotgun": 0.68}[kind])
    return fade(bed, 0.003, 0.6)


def limited(x, ceiling=10 ** (-2.0 / 20)):
    need = np.minimum(1, ceiling / np.maximum(np.abs(x), 1e-9))
    hold = minimum_filter1d(need, int(0.006 * R))
    gain = np.minimum(uniform_filter1d(hold, int(0.006 * R)), need)
    slow = signal.lfilter(
        [1 - np.exp(-1 / (0.06 * R))], [1, -np.exp(-1 / (0.06 * R))], gain, zi=[np.exp(-1 / (0.06 * R))]
    )[0]
    return x * np.minimum(gain, slow)


def told(args, data=None):
    err = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", *args, "-af", "ebur128=peak=true", "-f", "null", "-"],
        input=data,
        capture_output=True,
        check=True,
    ).stderr.decode()
    summary = err[err.rindex("Summary:") :]
    return float(re.search(r"I:\s+(-?[\d.]+) LUFS", summary)[1]), float(
        re.search(r"Peak:\s+(-?[\d.]+) dBFS", summary)[1]
    )


RAW = ["-f", "f32le", "-ar", str(R), "-ac", "1", "-i", "-"]


CEIL, MOST = 10 ** (-2.0 / 20), 8.0


def ready(x):
    x = fade(band(x, 30), 0.004, 0.03)
    return np.concatenate([np.zeros(int(0.06 * R)), x, np.zeros(int(0.08 * R))])


def levelled(x, target):
    gain = 1.0
    for _ in range(9):
        y = limited(x * gain)
        loud, _ = told(RAW, y.astype(np.float32).tobytes())
        if abs(loud - target) < 0.15:
            break
        gain *= 10 ** ((target - loud) / 20)
    return y, gain


def reach(x):
    y = limited(x * CEIL / np.abs(x).max() * 10 ** (MOST / 20))
    return told(RAW, y.astype(np.float32).tobytes())[0]


def write(name, x, target):
    y, gain = levelled(x, target)
    squeezed = 20 * np.log10(max(1.0, np.abs(x * gain).max() / np.abs(y).max()))
    out = f"{OUT}/{name}.m4a"
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            *RAW,
            "-c:a",
            "aac_at",
            "-b:a",
            "160k",
            "-map_metadata",
            "-1",
            "-movflags",
            "+faststart",
            out,
        ],
        input=y.astype(np.float32).tobytes(),
        check=True,
    )
    loud, peak = told(["-i", out])
    back = np.frombuffer(
        subprocess.run(
            ["ffmpeg", "-v", "error", "-i", out, "-ac", "1", "-ar", str(R), "-f", "f32le", "-"],
            capture_output=True,
            check=True,
        ).stdout,
        np.float32,
    )
    ends = max(np.abs(back[:200]).max(), np.abs(back[-200:]).max())
    print(
        f"{name:12} {len(back) / R:5.2f} s  {loud:6.1f} LUFS  peak {peak:5.1f} dBTP  limiter took {squeezed:4.1f} dB  ends {ends:.5f}"
    )
    return {
        "file": name + ".m4a",
        "seconds": round(len(back) / R, 2),
        "lufs": round(loud, 1),
        "peak_dbtp": round(peak, 1),
        "limiter_db": round(float(squeezed), 1),
        "loudest_sample_at_start_or_end": round(float(ends), 5),
    }


def licence(url):
    if "publicdomain/zero" in url:
        return "CC0 1.0"
    kind, version = re.search(r"licenses/(by(?:-nc)?)/([\d.]+)", url).groups()
    return f"CC {kind.upper()} {version}"


def credit(key):
    if key in rows:
        _, _, i = rows[key]
        return {
            "clip": key,
            "title": html.unescape(i["title"]),
            "author": i["uploader"],
            "licence": licence(i["license"]),
            "link": f"https://freesound.org/s/{key}/",
        }
    return {
        "clip": key,
        "title": "The Free Firearm Sound Library",
        "author": "Still North Media",
        "licence": "CC0 1.0",
        "link": "https://archive.org/details/the-free-firearm-sound-effects-library-by-still-north-media",
    }


def main():
    carrig = []
    for k in ("32635", "32638", "32639", "32642", "32643", "32644", "32646"):
        x = band(wave(k), 80)
        first = max(0, int(np.argmax(np.abs(x) > 0.15 * np.abs(x).max())) - int(0.01 * R))
        one = fade(x[first : first + int(0.34 * R)], 0.006, 0.12)
        carrig.append(one / rms(one))
    sets = {
        "walking-1": (
            ["32635", "32638", "32639", "32642", "32643", "32644", "32646"],
            "382275",
            lambda: walking(carrig, cut_steps("382275", 0.55, 6, 0.1, 0.34)),
        ),
        "walking-2": (
            ["273113"],
            "187381",
            lambda: walking(
                cut_steps("273113", 0.33, 12, 0.03, 0.22, 90, 7000), cut_steps("187381", 0.5, 6, 0.1, 0.34)
            ),
        ),
        "walking-3": (
            ["272380"],
            "268884",
            lambda: walking(cut_steps("272380", 0.4, 5, 0.04, 0.26, 90, 8000), cut_steps("268884", 0.55, 6, 0.1, 0.34)),
        ),
    }
    made = []

    def kind(entries):
        waves = [ready(make()) for _, make, _ in entries]
        target = min(-18.0, *[reach(w) for w in waves])
        for (name, _, keys), w in zip(entries, waves):
            made.append((write(name, w, target), keys))

    kind([(name, make, side + [snow]) for name, (side, snow, make) in sets.items()])
    kind(
        [
            ("driving-1", petrol, ["147242", "381776", "370319", "148628", "170421"]),
            ("driving-2", electric, ["170421"]),
            ("driving-3", truck, ["174618", "251547", "12500", "406194", "393663", "170421"]),
        ]
    )
    looks = [
        {
            "crack": 0.9,
            "body": 0.8,
            "ring": 0.35,
            "thump": 0.55,
            "drive": 1.8,
            "echo": 0.34,
            "ir": street([7, 9.5], 0.9, 1.2),
        },
        {
            "crack": 0.6,
            "body": 0.8,
            "ring": 0.5,
            "thump": 0.9,
            "drive": 2.4,
            "echo": 0.42,
            "ir": street([14, 23, 41], 1.6, 2.0),
        },
        {
            "crack": 1.3,
            "body": 0.75,
            "ring": 0.2,
            "thump": 0.45,
            "drive": 1.4,
            "echo": 0.16,
            "ir": street([11, 17], 0.6, 0.8),
        },
    ]
    guns = [
        ([("A_42P", 0.94), ("A_42P", 5.0)], ("D_32P", 0.7), ("K_22P", 0.84)),
        ([("X_39P", 6.44), ("X_39P", 10.66)], ("W_29P", 0.57), ("O_21P", 0.43)),
        ([("X_39P", 1.41), ("A_42P", 0.94)], ("U_19P", 8.01), ("H_21P", 0.46)),
    ]
    kind(
        [
            (
                f"shooting-{n}",
                lambda g=g, l=l: shooting(l, *g),
                list(dict.fromkeys([g[0][0][0], g[0][1][0], g[1][0], g[2][0]])),
            )
            for n, (l, g) in enumerate(zip(looks, guns), 1)
        ]
    )
    notes = {
        "driving-2": "motor whine and inverter tone are synthesized (sines), no recording",
        "shooting-1": "street echo is a generated impulse response",
        "shooting-2": "street echo is a generated impulse response",
        "shooting-3": "street echo is a generated impulse response",
    }
    json.dump(
        [dict(info, note=notes.get(info["file"][:-4], ""), clips=[credit(k) for k in keys]) for info, keys in made],
        open(OUT + "/sources.json", "w"),
        indent=1,
        ensure_ascii=False,
    )


main()
