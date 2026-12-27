import { say, words } from "../shell/words.ts";
import { filled, lineFor } from "./line.ts";
import doing from "./doing.json";
import lines from "./lines.json";
import { way } from "../core/ways.ts";
import { guess, keeps, kindOf, pastOf, read, recorder, seconds, stepOf, told } from "./pace.ts";

const PACE = "load times",
  LOOK = 250,
  TURN = 2800,
  AHEAD = 2000,
  KEY = "view",
  LAST = "line",
  SLOW = 3000,
  AGAIN = 500,
  GONE = 1300,
  READ = 6500,
  FINE = 0.7;
const part = <E extends Element = HTMLElement>(name: string): E => {
  const found = document.querySelector<E>(`#cover ${name}`);
  if (!found) throw new Error(`no ${name} on the cover`);
  return found;
};
const picture = part<HTMLImageElement>("img"),
  place = part("b"),
  line = part("p"),
  bar = part("[role=progressbar]"),
  eta = part("[data-eta]"),
  busy = part("[data-doing]"),
  other = document.querySelector("#cover img + img"),
  retry = part("button");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let turns = 0,
  served = false,
  city = 0,
  most = 0,
  clearing = 0;
const was = read(localStorage.getItem(PACE)),
  build = document.querySelector("script[src]")?.getAttribute("src") ?? "dev",
  kind = kindOf(was, build, new URLSearchParams(location.search).has("gpu")),
  past = pastOf(was, kind),
  fresh = kind.endsWith("new"),
  run = recorder();
let first = sessionStorage.getItem("title") === null,
  whole = !document.hidden,
  counted = -1,
  since = 0,
  said: number | null = null;
document.addEventListener("visibilitychange", () => {
  whole = false;
});
const timed = (): number | null => {
  const now = performance.now(),
    share = filled(served, city);
  run.mark(share, now);
  if (stepOf(share) > counted) {
    counted = stepOf(share);
    since = now;
  }
  if (!first) return null;
  if (!past) {
    eta.textContent = say(told(null, fresh, was !== null));
    return null;
  }
  const { left } = guess(past, share, now - since, now);
  said = seconds(left, said);
  eta.textContent = say(told(said, fresh, true));
  return guess(past, share, now + AHEAD - since, now + AHEAD).share;
};
const fill = (): void => {
  most = Math.max(most, timed() ?? filled(served, city));
  for (const e of [bar, other]) if (e instanceof HTMLElement) e.style.setProperty("--share", String(most));
  bar.ariaValueNow = String(Math.round(most * 100));
};
const spot = (): { x: number; y: number } => {
  const url = new URLSearchParams(location.search),
    me = JSON.parse(sessionStorage.getItem("me") ?? "null") ?? { x: -152, y: 333 };
  return { x: Number(url.get("x") ?? me.x), y: Number(url.get("y") ?? me.y) };
};
const WAITS = "Waiting for the server";
const speak = ({ x, y }: { x: number; y: number }): void => {
  const says = lineFor(lines, x, y, sessionStorage.getItem(LAST) ?? "", Math.random());
  sessionStorage.setItem(LAST, says);
  if (line.textContent && !calm.matches) line.animate({ opacity: [0, 1] }, { duration: 400, easing: "ease-out" });
  line.textContent = say(says);
  clearTimeout(turns);
  turns = window.setTimeout(() => speak({ x, y }), READ);
};
/** The first line may stand there before the French book has come. */
void words.speak(document.documentElement.lang === "fr" ? "fr" : "en").then(() => {
  if (line.textContent) line.textContent = say(line.textContent);
  if (busy.textContent) busy.textContent = say(busy.textContent);
});
/** Everything else waits for the data server, which is away for some 15 s when it starts again. Only this part can say so. */
const server = async (): Promise<void> => {
  const slow = setTimeout(() => {
    clearTimeout(turns);
    line.textContent = say(WAITS);
  }, SLOW);
  for (;;) {
    const r = await fetch(way("/kinds")).catch(() => null);
    void r?.body?.cancel();
    if (r?.ok) break;
    await new Promise((done) => {
      setTimeout(done, AGAIN);
    });
  }
  clearTimeout(slow);
  served = true;
  if (line.textContent === say(WAITS)) speak(spot());
  fill();
};
const store = (image: string): void => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ image, place: place.textContent }));
  } catch (e) {
    sessionStorage.removeItem(KEY);
    console.warn("no room for the last view", String(e));
  }
};
/** Safari writes no webp and answers with a png four times as large. */
const type = document.createElement("canvas").toDataURL("image/webp").startsWith("data:image/webp")
  ? "image/webp"
  : "image/jpeg";
export const cover = {
  /** How much of the city stands, and where he is. */
  city: (share: number, name: string): void => {
    if (name) place.textContent = name;
    if (share !== city) {
      city = share;
      fill();
    }
  },
  open: (): void => {
    sessionStorage.removeItem("again");
    clearInterval(ticks);
    if (first && whole)
      try {
        localStorage.setItem(PACE, JSON.stringify(keeps(was, build, kind, run.done(performance.now()))));
      } catch (e) {
        console.warn("no room for the load times", String(e));
      }
    first = false;
    eta.textContent = "";
    bar.style.removeProperty("--pace");
    clearTimeout(turns);
    clearing = window.setTimeout(() => {
      picture.removeAttribute("src");
      other?.remove();
    }, GONE);
  },
  /** Before a long jump: the picture he sees now stays while the next place is made. */
  close: (now: HTMLCanvasElement, to: { x: number; y: number }): void => {
    clearTimeout(clearing);
    city = most = 0;
    picture.src = now.toDataURL(type, FINE);
    speak(to);
    fill();
  },
  broken: (): void => {
    clearTimeout(turns);
    clearInterval(ticks);
    eta.textContent = "";
    line.textContent = say("The city did not load.");
    retry.hidden = false;
  },
  /** Keeps his view for the next start: at once when the page goes, in the background while he stands. */
  keep: (now: HTMLCanvasElement): void => store(now.toDataURL(type, FINE)),
  remember: (now: HTMLCanvasElement): void =>
    now.toBlob(
      (blob) => {
        if (!blob) return;
        const reader = new FileReader();
        reader.onload = () => store(String(reader.result));
        reader.readAsDataURL(blob);
      },
      type,
      FINE,
    ),
};
retry.addEventListener("click", () => location.reload());
if (first && past) bar.style.setProperty("--pace", `${AHEAD}ms`);
speak(spot());
fill();
const ticks = setInterval(fill, LOOK);
let job = Math.floor(Math.random() * doing.length);
const work = (): void => {
  job = (job + 1 + Math.floor(Math.random() * (doing.length - 1))) % doing.length;
  if (busy.textContent && !calm.matches) busy.animate({ opacity: [0, 1] }, { duration: 300, easing: "ease-out" });
  busy.textContent = say(doing[job]);
};
work();
setInterval(() => {
  if (document.documentElement.dataset.open === undefined) work();
}, TURN);
void server();
