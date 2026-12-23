import { createSnow, type Snow } from "@encrivolabs/snow";

let snow: Snow | null = null;

/**
 * Snowfall for the menus. It settles on anything marked `data-snow`. During a
 * round the canvas draws its own lighter snow, so flakes never hide a target.
 */
export function startSnow(): void {
  if (snow) return;
  try {
    snow = createSnow({
      density: 13000,
      pileHeight: 11,
      zIndex: 5,
      storageKey: "snow-contest-snow",
      toggle: { position: "bottom-right", offset: 10, label: "Falling snow" },
    });
  } catch (error) {
    console.warn("Snowfall is unavailable", error);
  }
}

export function stopSnow(): void {
  snow?.destroy();
  snow = null;
}
