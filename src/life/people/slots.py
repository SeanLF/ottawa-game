import fcntl
import queue
import threading


def slot(splat):
    won, taken = queue.Queue(), threading.Lock()

    def wait(name):
        f = open(splat / "bank" / name, "w")
        fcntl.flock(f, fcntl.LOCK_EX)
        if taken.acquire(blocking=False):
            won.put(f)
        else:
            f.close()

    for name in ("browser.lock", "browser-2.lock"):
        threading.Thread(target=wait, args=(name,), daemon=True).start()
    return won.get()
