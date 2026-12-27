import os
from concurrent.futures import ProcessPoolExecutor
from http.server import ThreadingHTTPServer

import land
import serve

if __name__ == "__main__":
    land.world()
    serve.pool = ProcessPoolExecutor(2)
    ThreadingHTTPServer.request_queue_size = 256
    print("up", flush=True)
    ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("PORT", "8345"))), serve.H).serve_forever()
