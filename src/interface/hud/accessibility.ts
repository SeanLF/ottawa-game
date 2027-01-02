import type { Ease } from "../../base/contracts/ease.ts";
import { ease } from "../../base/core/accessibility-settings.ts";
import { words } from "../../base/core/translation.ts";

const page = document.documentElement;
const PHONE = 0.9,
  phone = (): boolean =>
    matchMedia("(hover: none) and (max-width: 500px), (hover: none) and (max-height: 500px)").matches;
const wear = (now: Ease): void => {
  page.style.fontSize = `${now.size * (phone() ? PHONE : 1) * 100}%`;
  page.dataset.contrast = now.contrast;
  page.dataset.colours = now.colours;
  void words.speak(now.tongue);
};
wear(ease.get());
ease.on(wear);
