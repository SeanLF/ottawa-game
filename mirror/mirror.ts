/** The Mac draws the game, another screen at home shows it: node mirror.ts. A hidden browser of its own plays the read-only page; its picture goes out over WebRTC, touches and keys come back. Nothing else of this Mac can be reached. */
import { spawn } from "node:child_process";
import { openSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { createSecureServer } from "node:http2";
const { HOME_AT = "", NAME_AT = "", KEYS = "", PORT = "8322", GAME = "" } = process.env,
  BUG = Number(process.env.BUG ?? 9444),
  page = GAME || `https://${NAME_AT}:8321/?whole`,
  here = import.meta.dirname,
  store = process.env.STORE ?? here,
  own = [`https://${NAME_AT}:${PORT}`, `https://${HOME_AT}:${PORT}`];
const chrome = spawn(
  process.env.BROWSER ??
    `${homedir()}/Library/Caches/ms-playwright/chromium-1260/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`,
  [
    "--headless=new",
    `--remote-debugging-port=${BUG}`,
    "--remote-debugging-address=127.0.0.1",
    `--user-data-dir=${store}/profile-161`,
    "--no-first-run",
    "--no-default-browser-check",
    "--mute-audio",
    "--use-angle=metal",
    "--enable-gpu",
    "--ignore-gpu-blocklist",
    "--auto-accept-this-tab-capture",
    "--block-new-web-contents",
    "--autoplay-policy=no-user-gesture-required",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
    "--enable-logging=stderr",
    "--log-level=1",
    "--disable-features=WebRtcHideLocalIpsWithMdns,Translate",
    `--host-resolver-rules=MAP ${NAME_AT} ${HOME_AT}`,
    "--window-size=1180,907",
    `--force-device-scale-factor=${process.env.SHARP ?? 2}`,
    "about:blank",
  ],
  { stdio: ["ignore", "ignore", openSync(`${store}/chrome.txt`, "w")] },
);
const end = (): void => {
  chrome.kill();
  process.exit();
};
process.on("exit", () => chrome.kill());
process.on("SIGINT", end);
process.on("SIGTERM", end);
chrome.on("exit", (code, by) => {
  console.log("browser ended", code, by);
  process.exit(1);
});
const until = async <T>(get: () => Promise<T>): Promise<T> => {
  for (let k = 0; ; k += 1)
    try {
      return await get();
    } catch (e) {
      if (k > 60) throw e;
      await new Promise((d) => setTimeout(d, 250));
    }
};
const tab = await until(async () => {
  const all = (await (await fetch(`http://127.0.0.1:${BUG}/json`)).json()) as {
    type: string;
    webSocketDebuggerUrl: string;
  }[];
  const one = all.find((t) => t.type === "page");
  if (!one) throw new Error("no page");
  return one;
});
interface CdpReply {
  result?: { value?: unknown };
  windowId?: number;
  [key: string]: unknown;
}
const ws = new WebSocket(tab.webSocketDebuggerUrl),
  waits = new Map<number, (v: CdpReply) => void>();
let turn = 0;
await new Promise((d) => {
  ws.onopen = d;
});
const cdp = (method: string, params: object = {}): Promise<CdpReply> =>
  new Promise<CdpReply>((d) => {
    turn += 1;
    waits.set(turn, d);
    ws.send(JSON.stringify({ id: turn, method, params }));
  });
const num = (v: unknown, most: number): number => Math.max(0, Math.min(most, Number(v) || 0));
let size = { w: 1180, h: 820 },
  edges: number[] = [0, 0];
/** What the other screen lays over its edges, a clock above and a bar below, stays free of buttons. */
const clears = (): Promise<unknown> =>
  cdp("Runtime.evaluate", {
    expression: `document.documentElement?.style.setProperty("--far-top", "${edges[0] ?? 0}px"); document.documentElement?.style.setProperty("--far-foot", "${edges[1] ?? 0}px")`,
  });
const hand = (text: string): void => {
  if (text.length > 2000) return;
  const m = JSON.parse(text);
  if (m.t)
    void cdp("Input.dispatchTouchEvent", {
      type:
        ({ s: "touchStart", m: "touchMove", e: "touchEnd", c: "touchCancel" } as Record<string, string>)[m.t] ??
        "touchCancel",
      touchPoints: (m.p as number[][])
        .slice(0, 5)
        .map(([id, x, y]) => ({ id: num(id, 9), x: num(x, 1) * size.w, y: num(y, 1) * size.h })),
    });
  else if (m.g !== undefined) {
    const p = m.g && {
      id: String(m.g.id).slice(0, 80),
      a: (m.g.a as number[]).slice(0, 4).map((x) => Math.max(-1, Math.min(1, Number(x) || 0))),
      b: (m.g.b as number[]).slice(0, 18).map((x) => num(x, 1)),
    };
    void cdp("Runtime.evaluate", { expression: `farPad(${JSON.stringify(p)})` });
  } else if (m.b) {
    const at = { x: num(m.x, 1) * size.w, y: num(m.y, 1) * size.h },
      buttons = num(m.h, 7),
      span = (v: unknown) => Math.max(-400, Math.min(400, Number(v) || 0));
    if (m.b === "w")
      void cdp("Input.dispatchMouseEvent", { type: "mouseWheel", ...at, deltaX: span(m.dx), deltaY: span(m.dy) });
    else if (m.b === "v")
      void cdp("Input.dispatchMouseEvent", {
        type: "mouseMoved",
        ...at,
        buttons,
        button: buttons & 1 ? "left" : buttons & 2 ? "right" : "none",
      });
    else if (m.b === "p" || m.b === "r")
      void cdp("Input.dispatchMouseEvent", {
        type: m.b === "p" ? "mousePressed" : "mouseReleased",
        ...at,
        buttons,
        button: (["left", "middle", "right"] as const)[num(m.o, 2)] ?? "left",
        clickCount: Math.max(1, num(m.c, 3)),
      });
  } else if (m.z) {
    edges = m.z.slice(2, 4).map((v: unknown) => num(v, 80));
    void fits(Math.max(320, num(m.z[0], 1920)), Math.max(320, num(m.z[1], 1200)), 2).then(clears);
  } else if (m.n) {
    seen = Object.fromEntries(
      ["fps", "w", "h", "wait", "rtt", "dropped", "decoded", "mbit"].map((k) => [k, num(m.n[k], 1e9)]),
    );
    console.log(
      new Date().toISOString().slice(11, 19),
      JSON.stringify(seen),
      /^video\/\w+$/.test(m.n.codec) ? m.n.codec : "",
    );
  } else if (m.k && /^[A-Za-z0-9]{1,16}$/.test(m.k))
    void cdp("Input.dispatchKeyEvent", {
      type: m.d ? (m.x ? "keyDown" : "rawKeyDown") : "keyUp",
      code: m.k,
      key: String(m.y).slice(0, 12),
      windowsVirtualKeyCode: num(m.v, 255),
      autoRepeat: Boolean(m.r),
      ...(m.d && m.x ? { text: String(m.x).slice(0, 2) } : {}),
    });
};
ws.onmessage = ({ data }) => {
  const m = JSON.parse(String(data));
  if (m.id) {
    waits.get(m.id)?.(m.result ?? m.error);
    waits.delete(m.id);
  } else if (m.method === "Runtime.bindingCalled" && m.params.name === "fromTheScreen")
    try {
      hand(m.params.payload);
    } catch {
      /* not one of our messages: dropped */
    }
};
await cdp("Page.enable");
await cdp("Runtime.enable");
await cdp("Runtime.addBinding", { name: "fromTheScreen" });
const fits = async (w: number, h: number, dpr: number): Promise<void> => {
  size = { w, h };
  const { windowId } = await cdp("Browser.getWindowForTarget");
  let more = [0, 0];
  for (let k = 0; k < 3; k += 1) {
    await cdp("Browser.setWindowBounds", { windowId, bounds: { width: w + more[0], height: h + more[1] } });
    await new Promise((d) => setTimeout(d, 120));
    const v = await cdp("Runtime.evaluate", {
        expression: "JSON.stringify([innerWidth, innerHeight])",
        returnByValue: true,
      }),
      [iw, ih] = JSON.parse(String(v.result?.value)) as number[];
    if (iw === w && ih === h) break;
    more = [more[0] + w - iw, more[1] + h - ih];
  }
  void dpr;
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
};
await cdp("Page.addScriptToEvaluateOnNewDocument", {
  source: `(() => { let pad = null; globalThis.farPad = (p) => { const was = pad; pad = p && { id: p.id, index: 0, connected: true, mapping: "standard", timestamp: performance.now(), axes: p.a, buttons: p.b.map((value) => ({ value, pressed: value > 0.1, touched: value > 0 })), vibrationActuator: null }; if (Boolean(was) !== Boolean(pad)) { const e = new Event(pad ? "gamepadconnected" : "gamepaddisconnected"); e.gamepad = pad ?? was; dispatchEvent(e); } }; Navigator.prototype.getGamepads = () => [pad];
  /* What would go to the speakers of this Mac goes into the picture instead. */
  const joins = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...more) { if (!(to instanceof AudioDestinationNode)) return joins.call(this, to, ...more); const c = this.context, far = (c.far ??= c.createMediaStreamDestination()); globalThis.farSound = far.stream; globalThis.hears?.(); joins.call(this, far); return to; }; })()`,
});
await fits(1180, 820, 2);
const began = Date.now();
let awake = false,
  alone = 0,
  seen: object | null = null;
/** Is the page of the game still the one that is there now? */
const fresh = async (): Promise<boolean> =>
  (
    await cdp("Runtime.evaluate", {
      expression: `(async () => { const now = await (await fetch("/", { cache: "no-store" })).text(), same = (globalThis.began ??= now) === now; return same; })()`,
      awaitPromise: true,
      returnByValue: true,
    })
  )?.result?.value !== false;
const wakes = async (first: boolean): Promise<void> => {
  alone = 0;
  if (awake && (!first || (await fresh()))) return;
  awake = true;
  await cdp("Page.navigate", { url: page });
  await new Promise((d) => setTimeout(d, 1500));
  await fresh();
};
/** Nobody watching for a minute: the city goes, so that it takes nothing from the game on the Mac. */
setInterval(async () => {
  if (!awake) return;
  const v = await cdp("Runtime.evaluate", { expression: "globalThis.wire?.connectionState", returnByValue: true });
  alone = v?.result?.value === "connected" ? 0 : alone + 1;
  if (alone >= 6) {
    awake = false;
    seen = null;
    await cdp("Page.navigate", { url: "about:blank" });
    console.log("asleep");
    if (statSync(import.meta.filename).mtimeMs > began) process.exit();
  }
}, 10_000);
const answer = `async (sdp) => {
  globalThis.wire?.close();
  if (!globalThis.film?.active) globalThis.film = await navigator.mediaDevices.getDisplayMedia({ preferCurrentTab: true, video: { frameRate: { ideal: 60 }, width: { ideal: 2360 }, height: { ideal: 1640 } } });
  const pc = globalThis.wire = new RTCPeerConnection();
  pc.ondatachannel = (e) => { e.channel.onmessage = (m) => fromTheScreen(m.data); };
  await pc.setRemoteDescription({ type: "offer", sdp: sdp.replace(/(a=fmtp:\\d+ (?!apt)[^\\r\\n]*(?:profile-level-id|level-id|profile-id|x-google)[^\\r\\n]*)/g, "$1;x-google-start-bitrate=20000;x-google-min-bitrate=6000;x-google-max-bitrate=40000") });
  for (const t of film.getTracks()) { t.contentHint = "motion"; pc.addTrack(t, film); }
  const ears = pc.getTransceivers().find((t) => t.receiver.track.kind === "audio");
  if (ears) { ears.direction = "sendonly"; (globalThis.hears = () => { const t = globalThis.farSound?.getAudioTracks()[0]; if (t) ears.sender.replaceTrack(t); })(); }
  for (const t of pc.getTransceivers()) if (t.sender.track?.kind === "video") { /* The high profile first: only the video chip of the Mac makes that one, the plain one falls to the processor. */ const all = RTCRtpSender.getCapabilities("video").codecs, rank = (c) => /h264/i.test(c.mimeType) ? (/level-id=64/.test(c.sdpFmtpLine) ? 0 : 1) : 2, first = [...all].sort((a, b) => rank(a) - rank(b)); try { t.setCodecPreferences(first); } catch (e) { globalThis.kinds = String(e); } }
  await pc.setLocalDescription(await pc.createAnswer());
  for (const s of pc.getSenders()) if (s.track?.kind === "video") { const p = s.getParameters(); p.degradationPreference = "maintain-resolution"; for (const e of p.encodings) { e.maxBitrate = 30e6; e.maxFramerate = 60; } await s.setParameters(p).catch(() => {}); }
  if (pc.iceGatheringState !== "complete") await new Promise((d) => { pc.onicegatheringstatechange = () => pc.iceGatheringState === "complete" && d(); setTimeout(d, 1500); });
  return pc.localDescription.sdp;
}`;
const server = createSecureServer(
  { allowHTTP1: true, cert: readFileSync(`${KEYS}/home.crt`), key: readFileSync(`${KEYS}/home.key`) },
  async (req, res) => {
    const say = (code: number, type: string, body: string): void => {
      if (res.headersSent || res.destroyed) return;
      res.writeHead(code, { "content-type": type, "cache-control": "no-store" });
      res.end(body);
    };
    if (req.method === "GET" && req.url?.split("?")[0] === "/") {
      say(200, "text/html; charset=utf-8", readFileSync(`${here}/screen.html`, "utf8"));
      return;
    }
    if (req.method === "GET" && req.url === "/icon.png") {
      res.writeHead(200, { "content-type": "image/png" });
      res.end(readFileSync(`${here}/icon.png`));
      return;
    }
    if (process.env.LOOKS && req.url === "/how") {
      const v = await cdp("Runtime.evaluate", {
        awaitPromise: true,
        returnByValue: true,
        expression: `(async()=>{const all=globalThis.wire?[...(await wire.getStats()).values()]:[],o=all.find((s)=>s.type==="outbound-rtp"&&s.kind==="video"),m=all.find((s)=>s.type==="media-source"&&s.kind==="video");return JSON.stringify({kinds:globalThis.kinds,codec:o&&all.find((s)=>s.id===o.codecId)?.sdpFmtpLine,open:document.documentElement.dataset.open,inner:[innerWidth,innerHeight,devicePixelRatio],track:globalThis.film?.getVideoTracks()[0]?.getSettings(),source:m&&[m.width,m.height,m.framesPerSecond],out:o&&[o.frameWidth,o.frameHeight,o.framesPerSecond,o.encoderImplementation,o.qualityLimitationReason,o.targetBitrate/1e6,o.totalEncodeTime/o.framesEncoded*1000]})})()`,
      });
      say(200, "application/json", String(v?.result?.value ?? JSON.stringify(v)));
      return;
    }
    if (req.method !== "POST" || req.url !== "/offer") {
      say(404, "text/plain", "");
      return;
    }
    if (!own.includes(String(req.headers.origin))) {
      say(403, "text/plain", "");
      return;
    } // no other page may start a picture
    try {
      let text = "";
      for await (const part of req) {
        text += String(part);
        if (text.length > 60_000) {
          say(413, "text/plain", "");
          return;
        }
      }
      const { sdp, w, h, dpr, first, edges: free } = JSON.parse(text);
      /** A page that was just opened may as well wait for a newer sender: the loop around this one starts it. */
      if (first && statSync(import.meta.filename).mtimeMs > began) {
        say(503, "text/plain", "");
        console.log("newer");
        setTimeout(() => process.exit(), 200);
        return;
      }
      edges = Array.isArray(free) ? free.slice(0, 2).map((v: unknown) => num(v, 80)) : [0, 0];
      await wakes(Boolean(first));
      await fits(Math.max(320, num(w, 1920)), Math.max(320, num(h, 1200)), Math.max(1, num(dpr, 2)));
      const got = await cdp("Runtime.evaluate", {
        expression: `(${answer})(${JSON.stringify(String(sdp))})`,
        awaitPromise: true,
        returnByValue: true,
        userGesture: true,
      });
      if (typeof got?.result?.value !== "string") {
        console.log("no answer", JSON.stringify(got).slice(0, 600));
        say(500, "text/plain", "");
        return;
      }
      await fits(size.w, size.h, 2); // the browser's own "sharing this tab" bar has just taken its strip
      await clears();
      say(
        200,
        "application/json",
        JSON.stringify({ sdp: got.result.value, page: statSync(`${here}/screen.html`).mtimeMs }),
      );
    } catch (e) {
      console.log("offer", String(e));
      say(400, "text/plain", "");
    }
  },
);
server.listen(Number(PORT), HOME_AT, () => {
  console.log(`mirror on ${PORT}`);
});
