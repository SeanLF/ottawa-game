import { execFileSync } from "node:child_process";
import { hostname, userInfo } from "node:os";

const ask = (command: string, ...how: string[]): string => {
  try {
    return execFileSync(command, how, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
};
export interface Secrets {
  words: string[];
  loose: string[];
}
/** Who works on this machine, asked of the machine, so that no name stands in the code. `PRIVATE` adds more words, with commas between them. */
export const secrets = (): Secrets => {
  const { username } = userInfo(),
    full = ask("id", "-F"),
    mail = ask("git", "config", "user.email"),
    host = hostname().replace(/\.local$/, "");
  const names = [
    username,
    ...full.split(/\s+/),
    ...ask("git", "config", "user.name").split(/\s+/),
    ...(process.env.PRIVATE ?? "").split(","),
  ]
    .map((w) => w.trim().toLowerCase())
    .filter((w) => w.length > 2);
  return {
    words: [...new Set(names)],
    loose: [...new Set([mail, mail.split("@")[0], host].map((w) => w.toLowerCase()).filter((w) => w.length > 5))],
  };
};
const ALWAYS =
  /\/Users\/|\/home\/(?!web_user)[a-z]|\.ts\.net|\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b|-----BEGIN [A-Z ]*PRIVATE KEY|\b(?:gh[pousr]_|github_pat_|sk-)[A-Za-z0-9_-]{16,}|claude\.ai\/code/;
const MAIL = /\b[\w.+-]+@[\w-]+\.[a-z]{2,}\b/gi;
/** What of him stands in a text. Names count as whole words only, because "sean" also ends "traverseAncestors". */
export const leaks = (text: string, { words, loose }: Secrets, mails = false): string[] => {
  const low = text.toLowerCase(),
    found = words.filter((w) => new RegExp(`(?<![a-z0-9])${w.replace(/[^a-z0-9]/g, "\\$&")}(?![a-z0-9])`).test(low));
  return [
    ...found,
    ...loose.filter((w) => low.includes(w)),
    ...(ALWAYS.exec(text) ?? []).slice(0, 1),
    ...(mails ? (text.match(MAIL) ?? []) : []),
  ];
};
