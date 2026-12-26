import { useEffect, useRef, useState } from "react";
import { me } from "../core";
import { saves } from "../saves";
import { AUTO } from "../saves/rules.ts";
import { collect, copyGame, decodeGame, encodeGame, type Game, LARGE, LIMIT, prepare, sizeText, storedGroups } from "../shell/transfer.ts";
import { Button } from "./ui/button";
import { honours } from "../feats";
import { skills } from "../skills";

const BUTTON = "h-auto min-h-11 rounded-full px-5 py-2 whitespace-normal outline-none in-data-[by=keys]:focus:ringing", BOX = "block w-full rounded-2xl bg-muted p-4 text-base outline-none focus:ringing";
const PICTURES = "The saved games travel without pictures to keep the copy small.";
const FAILED = "The game could not be copied. Try downloading a file.";
const current = () => { honours.keep(); skills.keep(); return saves.current(me); };
/** His game on its way out: the clipboard, or a file. */
export const Export = () => {
  const [error, setError] = useState(""), [busy, setBusy] = useState(false), [notice, setNotice] = useState(""), [manual, setManual] = useState(""), selection = useRef<HTMLTextAreaElement>(null);
  /** Where the browser does not let the page write the clipboard, he copies the text himself. */
  const select = async (): Promise<void> => {
    try { const got = await encodeGame(collect(localStorage, current())); setManual(got.text); setNotice(got.pictures ? "Use Copy on the selected text, then import it on the other computer." : PICTURES); }
    catch { setError(FAILED); }
  };
  useEffect(() => { if (manual) { selection.current?.focus(); selection.current?.select(); } }, [manual]);
  const copy = (): void => {
    setError(""); setNotice("");
    if (!navigator.clipboard) { void select(); return; }
    let pictures = true;
    const failed = (e: unknown): void => { console.warn("not copied", String(e)); void select(); };
    try { void copyGame(collect(localStorage, current()), (p) => { pictures = p; }).then(() => setNotice(pictures ? "Your game is copied. Import it on the other computer." : `Your game is copied. ${PICTURES}`), failed); }
    catch (e) { failed(e); }
  };
  const download = async (): Promise<void> => {
    setBusy(true); setError("");
    try {
      const { text: value, pictures } = await encodeGame(collect(localStorage, current()));
      const url = URL.createObjectURL(new Blob([value], { type: "text/plain" })), link = document.createElement("a");
      link.href = url; link.download = "ottawa-game.txt"; link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(pictures ? "Your game is downloaded." : PICTURES);
    } catch { setError("This game could not be downloaded."); }
    finally { setBusy(false); }
  };
  return <div className="max-w-2xl space-y-5 text-[.9375rem]">
    <p className="text-muted-foreground">Take your game and all your saves to another browser or computer. There, choose Import a game.</p>
    <div className="flex flex-wrap gap-2"><Button autoFocus className={BUTTON} onClick={copy}>Copy</Button><Button variant="secondary" className={BUTTON} disabled={busy} onClick={() => { void download(); }}>Save as a file</Button></div>
    <p role="status" className="empty:hidden">{notice}</p>
    {error && <p role="alert">{error}</p>}
    {manual && <label className="block space-y-2"><span>Copy this selected text.</span><textarea ref={selection} data-stop readOnly aria-label="Copy this selected text." rows={3} value={manual} onFocus={(e) => e.currentTarget.select()} className={BOX} /></label>}
    <p className="text-muted-foreground">Your notes stay here. Pictures are left out if the copy would be larger than 1 MB.</p>
  </div>;
};
/** A game from elsewhere is only a proposal until he has read what comes with it. */
export const Import = () => {
  const [text, setText] = useState(""), [game, setGame] = useState<Game | null>(null), [error, setError] = useState("");
  const asked = useRef(0), file = useRef<HTMLInputElement>(null), proposal = useRef<HTMLElement>(null);
  const [omitted, setOmitted] = useState<string[]>([]);
  useEffect(() => { proposal.current?.scrollIntoView({ block: "nearest" }); }, [game]);
  const read = async (value: string): Promise<void> => {
    const n = ++asked.current;
    setText(value.length <= LIMIT ? value : ""); setGame(null); setError(""); setOmitted([]);
    if (!value.trim()) return;
    try { const got = prepare(await decodeGame(value)); if (n === asked.current) { setGame(got.game); setOmitted(got.omitted); } }
    catch (e) { if (n === asked.current) setError(e instanceof Error ? e.message : "This game could not be read."); }
  };
  const fromClipboard = (): void => {
    void navigator.clipboard.readText().then((value) => { if (value.trim()) void read(value); else setError("There is no game on the clipboard."); }, () => setError("The browser did not let the page read the clipboard. Paste it into the box, or choose a file."));
  };
  const choose = (): void => {
    /** A controller is no hand to the browser, and it opens no file for one. */
    if (navigator.userActivation && !navigator.userActivation.isActive) setError("The browser opens files only for a click, a key or a touch.");
    else file.current?.click();
  };
  const all = game ? storedGroups({ getItem: (k) => game.keys[k] ?? null, setItem: () => {}, removeItem: () => {} }).filter((g) => g.keys.some((k) => game.keys[k] !== undefined)) : [];
  return <div className="max-w-2xl space-y-5 text-[.9375rem]">
    <p className="text-muted-foreground">Paste a game that you exported, or choose its file. You see what comes with it first.</p>
    <label className="block space-y-2"><textarea data-stop aria-label="Exported game" placeholder="ottawa1:" value={text} onChange={(e) => { void read(e.target.value); }} onKeyDown={(e) => { if (e.key !== "Escape" && e.key !== "Tab" && !(!text && e.key.startsWith("Arrow"))) e.stopPropagation(); }} rows={3} spellCheck={false} autoComplete="off" className={`${BOX} resize-y wrap-anywhere`} /></label>
    <input ref={file} type="file" accept=".txt,text/plain" className="hidden" onChange={(e) => {
      const chosen = e.currentTarget.files?.[0]; e.currentTarget.value = "";
      if (!chosen) return;
      const n = ++asked.current; setGame(null); setError(""); setText("");
      if (chosen.size > LIMIT) { setError(LARGE); return; }
      void chosen.text().then((value) => { if (n === asked.current) void read(value); }).catch(() => { if (n === asked.current) setError("This file could not be read."); });
    }} />
    <div className="flex flex-wrap gap-2">{!!navigator.clipboard && <Button variant="secondary" className={BUTTON} onClick={fromClipboard}>Paste</Button>}<Button variant="secondary" className={BUTTON} onClick={choose}>Choose a game file</Button></div>
    {error && <p role="alert">{error}</p>}
    {game && <section ref={proposal} className="space-y-4 rounded-2xl bg-muted p-4">
      <h3 className="text-lg font-semibold">What comes with it</h3>
      <p className="flex flex-wrap gap-x-3 wrap-anywhere">{game.current.place && <span>{game.current.place}</span>}{game.current.money && <span className="tabular-nums">{game.current.money}</span>}</p>
      <p>{`Saved games: ${JSON.parse(game.keys.saves ?? "[]").filter((s: { id: string }) => s.id !== AUTO).length}`}</p>
      <ul className="space-y-2">{all.map((g) => <li key={g.id}><b>{g.says}</b><p className="text-muted-foreground">{g.what}</p></li>)}</ul>
      {!game.pictures && <p>{PICTURES}</p>}
      {omitted.length > 0 && <div><h4 className="font-semibold">What stays behind</h4><ul className="mt-2 space-y-2">{omitted.map((s) => <li key={s}>{s}</li>)}</ul></div>}
      <p>You go on in this game. The game you are in now is saved, and your other saves stay.</p>
      <p>Settings, controls and music are taken over. You keep the best skills, achievements and rounds of both.</p>
      <Button className={BUTTON} onClick={() => { try { saves.bring(game, current()); } catch { setError("There is not enough room in this browser. Delete something under Saved in this browser, then try again."); } }}>Import and play</Button>
    </section>}
  </div>;
};

export const Stored = () => {
  const [chosen, choose] = useState(""), was = useRef("");
  const all = storedGroups(localStorage);
  return <div className="max-w-2xl space-y-4 text-[.9375rem]">
    <p className="text-muted-foreground">This browser keeps these on this computer. Deleting a group restarts the game.</p>
    {all.map((g) => <section key={g.id} className="space-y-2 rounded-2xl bg-muted p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="text-lg font-semibold">{g.says}</h3><span className="text-muted-foreground tabular-nums">{sizeText(g.bytes)}</span></div>
      <p className="text-muted-foreground">{g.what}</p>
      {chosen === g.id ? <div className="space-y-2"><p>Delete this group from this browser?</p><div className="flex flex-wrap gap-2"><Button className={BUTTON} onClick={() => saves.forget(g.keys)}>Delete and restart</Button><Button autoFocus variant="secondary" className={BUTTON} onClick={() => { was.current = g.id; choose(""); }}>Cancel</Button></div></div> : <Button autoFocus={was.current === g.id} variant="secondary" className={BUTTON} disabled={!g.bytes} onClick={() => choose(g.id)}>Delete</Button>}
    </section>)}
  </div>;
};
