export const C = {
  ink: "#1b2a52",
  skyTop: "#2f5587",
  skyMid: "#5686b0",
  skyLow: "#f3b49c",
  skyGlow: "#ffd9b0",
  sun: "#fff3dc",
  hillFar: "#87a5cd",
  hillNear: "#a9c3e3",
  pineFar: "#3d6684",
  pineNear: "#1f4f5c",
  snow: "#ffffff",
  snowShade: "#c9dcf3",
  snowDeep: "#9fbce0",
  red: "#e2412f",
  redDark: "#ad2a22",
  gold: "#ffbf3f",
  goldDark: "#d98f17",
  teal: "#1c8a8a",
  tealDark: "#12636a",
  plum: "#7b4a8c",
  plumDark: "#573163",
  carrot: "#f58a2c",
  wood: "#7a4a35",
} as const;

export const SKIN = ["#f6cfae", "#c98a5e", "#8a563a", "#e6b088"] as const;

/** Coat, coat shade, hat. */
export const OUTFITS = [
  [C.red, C.redDark, C.ink],
  [C.teal, C.tealDark, C.red],
  [C.plum, C.plumDark, C.teal],
  ["#3a63b8", "#27468a", C.red],
] as const;

export const POWER_COLOR = { triple: C.red, slow: C.teal, giant: C.plum } as const;
export const POWER_NAME = { triple: "Triple throw", slow: "Slow time", giant: "Giant snowballs" } as const;
