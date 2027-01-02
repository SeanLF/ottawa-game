import { say, words } from "../core/translation.ts";

const SPOKEN = ["aria-label", "title", "placeholder", "alt"];
type Props = Record<string, unknown>;
export const told = (props: Props): Props => {
  if (words.get() === "en" || !props) return props;
  const { children } = props,
    next: Props = { ...props };
  if (typeof children === "string") next.children = say(children);
  else if (Array.isArray(children) && children.some((c) => typeof c === "string"))
    next.children = children.map((c: unknown) => (typeof c === "string" ? say(c) : c));
  for (const name of SPOKEN) if (typeof props[name] === "string") next[name] = say(props[name]);
  return next;
};
