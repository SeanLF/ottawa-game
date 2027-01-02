import type { Pin, Pins } from "../map-interface.ts";
import type { Lens } from "./map-view.ts";

export const pins = (box: HTMLElement) => {
  const all = new Set<() => void>(),
    make: Pins<Lens> = ({ element }) => {
      let at: Parameters<Pin<Lens>["setLngLat"]>[0] = [0, 0],
        turn = 0,
        lens: Lens | null = null;
      element.style.position = "absolute";
      element.style.left = element.style.top = "0";
      const put = (): void => {
        if (!lens || element.hidden) return;
        const { x, y } = lens.project(at);
        element.style.transform = `translate(-50%, -50%) translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${turn}deg)`;
      };
      return {
        setLngLat: (next) => {
          at = next;
        },
        setRotation: (degrees) => {
          turn = degrees;
        },
        getRotation: () => turn,
        setOpacity: (much) => {
          element.style.opacity = much;
        },
        getElement: () => element,
        addTo: (to) => {
          lens = to;
          all.add(put);
          box.append(element);
        },
        remove: () => {
          all.delete(put);
          element.remove();
        },
      };
    };
  return {
    make,
    put: (): void => {
      for (const put of all) put();
    },
  };
};
