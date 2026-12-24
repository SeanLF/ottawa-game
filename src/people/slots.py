import fcntl
import time


def slot(splat):
    while True:
        for name in ("browser.lock", "browser-2.lock"):
            f = open(splat / "bank" / name, "w")
            try:
                fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
                return f
            except OSError:
                f.close()
        time.sleep(0.2)
