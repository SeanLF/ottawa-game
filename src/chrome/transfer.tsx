import { useEffect, useRef, useState } from "react";
import { me } from "../core";
import { saves } from "../saves";
import { AUTO } from "../saves/rules.ts";
import { collect, copyGame, decodeGame, encodeGame, type Game, LARGE, LIMIT, prepare, sizeText, storedGroups } from "../shell/transfer.ts";
import { post } from "./toasts.ts";
import { Button } from "./ui/button";
import { show } from "./view";
import { honours } from "../feats";
import { skills } from "../skills";

const BUTTON = "h-auto min-h-11 rounded-full px-5 py-2 whitespace-normal outline-none in-data-[by=keys]:focus:ringing";
const PICTURES = "The saved games travel without pictures to keep the copy small.";
const FAILED = "The game could not be copied. Try downloading a file.";
const current = () => { honours.keep(); skills.keep(); return saves.current(me); };
export const copyCurrent = (report?: (says: string) => void): void => {
  if (!navigator.clipboard) { show("page", "paste"); return; }
  try {
    let pictures = true;
    void copyGame(collect(localStorage, current()), (p) => { pictures = p; }).then(() => { const title = pictures ? "Your game is copied. Paste it on the other computer." : `Your game is copied. ${PICTURES}`; report?.(title); post({ title, symbol: "checkmark" }); }).catch(() => { report?.(FAILED); post({ title: FAILED }); });
  } catch { report?.(FAILED); post({ title: FAILED }); }
};

/** A paste is only a proposal until he has read it and chosen to replace his game. */
export const Transfer = () => {
  const [text, setText] = useState(""), [game, setGame] = useState<Game | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false), [notice, setNotice] = useState("");
  const asked = useRef(0), file = useRef<HTMLInputElement>(null), selection = useRef<HTMLTextAreaElement>(null);
  const [manual, setManual] = useState(""), [omitted, setOmitted] = useState<string[]>([]);
  const selectCopy = async (): Promise<void> => {
    try { const got = await encodeGame(collect(localStorage, current())); setManual(got.text); setNotice(got.pictures ? "Use Copy on the selected text, then paste it on the other computer." : PICTURES); }
    catch { setError(FAILED); }
  };
  useEffect(() => { if (!navigator.clipboard) void selectCopy(); }, []);
  useEffect(() => { if (manual) { selection.current?.focus(); selection.current?.select(); } }, [manual]);
  const read = async (value: string): Promise<void> => {
    const n = ++asked.current;
    setText(value.length <= LIMIT ? value : ""); setGame(null); setError(""); setOmitted([]);
    if (!value.trim()) return;
    try { const got = prepare(await decodeGame(value)); if (n === asked.current) { setGame(got.game); setOmitted(got.omitted); } }
    catch (e) { if (n === asked.current) setError(e instanceof Error ? e.message : "This game could not be read."); }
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
  const all = game ? storedGroups({ getItem: (k) => game.keys[k] ?? null, setItem: () => {}, removeItem: () => {} }).filter((g) => g.keys.some((k) => game.keys[k] !== undefined)) : [];
  return <div className="max-w-2xl space-y-5 text-[.9375rem]">
    <p className="text-muted-foreground">Copy your game here. Paste it on the other computer, or take a file with you.</p>
    <div className="flex flex-wrap gap-2"><Button className={BUTTON} onClick={() => { if (navigator.clipboard) copyCurrent(setNotice); else void selectCopy(); }}>Copy my game</Button><Button variant="secondary" className={BUTTON} disabled={busy} onClick={() => { void download(); }}>Download my game</Button></div>
    {manual && <label className="block space-y-2"><span>Copy this selected text.</span><textarea ref={selection} data-stop readOnly aria-label="Copy this selected text." rows={3} value={manual} onFocus={(e) => e.currentTarget.select()} className="block w-full rounded-2xl bg-muted p-4 text-sm outline-none focus:ringing" /></label>}
    <p className="text-muted-foreground">Your notes stay here. Pictures are left out if the copy would be larger than 1 MB.</p>
    <label className="block space-y-2"><span className="block font-semibold">Paste a game</span><textarea data-stop aria-label="Paste a game" value={text} onChange={(e) => { void read(e.target.value); }} onKeyDown={(e) => { if (e.key !== "Escape" && e.key !== "Tab") e.stopPropagation(); }} rows={3} spellCheck={false} autoComplete="off" className="block w-full resize-y rounded-2xl bg-muted p-4 text-sm wrap-anywhere outline-none focus:ringing" /></label>
    <input ref={file} type="file" accept=".txt,text/plain" className="hidden" onChange={(e) => {
      const chosen = e.currentTarget.files?.[0]; e.currentTarget.value = "";
      if (!chosen) return;
      const n = ++asked.current; setGame(null); setError(""); setText("");
      if (chosen.size > LIMIT) { setError(LARGE); return; }
      void chosen.text().then((value) => { if (n === asked.current) void read(value); }).catch(() => { if (n === asked.current) setError("This file could not be read."); });
    }} />
    <Button variant="secondary" className={BUTTON} onClick={() => file.current?.click()}>Choose a game file</Button>
    <p role="status" className="text-muted-foreground">{notice}</p>
    {error && <p role="alert">{error}</p>}
    {game && <section className="space-y-4 rounded-2xl bg-muted p-4">
      <h3 className="text-lg font-semibold">What will come with you</h3>
      {game.current.place && <p className="wrap-anywhere">{game.current.place}</p>}
      <p>{`${JSON.parse(game.keys.saves ?? "[]").filter((s: { id: string }) => s.id !== AUTO).length} saved games.`}</p>
      <ul className="space-y-2">{all.map((g) => <li key={g.id}><b>{g.says}</b><p className="text-muted-foreground">{g.what}</p></li>)}</ul>
      {!game.pictures && <p>{PICTURES}</p>}
      {omitted.length > 0 && <div><h4 className="font-semibold">What stays behind</h4><ul className="mt-2 space-y-2">{omitted.map((s) => <li key={s}>{s}</li>)}</ul></div>}
      <p>Your game and choices here will be replaced. Your present game will be kept as the automatic save.</p>
      <p>Your higher skills, achievements and best rounds will be kept. Your notes will stay here.</p>
      <Button className={BUTTON} onClick={() => { try { saves.bring(game, current()); } catch { setError("There is not enough room. Delete a saved game here, then try again."); } }}>Replace my game</Button>
    </section>}
  </div>;
};

export const Stored = () => {
  const [chosen, choose] = useState("");
  const all = storedGroups(localStorage);
  return <div className="max-w-2xl space-y-4 text-[.9375rem]">
    <p className="text-muted-foreground">This browser keeps these on this computer. Deleting a group restarts the game.</p>
    {all.map((g) => <section key={g.id} className="space-y-2 rounded-2xl bg-muted p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="text-lg font-semibold">{g.says}</h3><span className="text-muted-foreground tabular-nums">{sizeText(g.bytes)}</span></div>
      <p className="text-muted-foreground">{g.what}</p>
      {chosen === g.id ? <div className="space-y-2"><p>Delete this group from this browser?</p><div className="flex flex-wrap gap-2"><Button className={BUTTON} onClick={() => saves.forget(g.keys)}>Delete and restart</Button><Button variant="secondary" className={BUTTON} onClick={() => choose("")}>Cancel</Button></div></div> : <Button variant="secondary" className={BUTTON} disabled={!g.bytes} onClick={() => choose(g.id)}>Delete</Button>}
    </section>)}
  </div>;
};
