import type { Power, TargetKind } from "./types";

export type Random = () => number;

export interface Pace {
  /** Seconds between pop-ups. */
  interval: number;
  maxTargets: number;
  /** How long a target stays up. */
  stay: number;
  throwChance: number;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** How hard the round is after `elapsed` seconds. */
export function paceAt(elapsed: number, round: number): Pace {
  const p = Math.min(1, Math.max(0, elapsed / round));
  return {
    interval: mix(0.95, 0.42, p),
    maxTargets: Math.round(mix(3, 6, p)),
    stay: mix(2.3, 1.35, p),
    throwChance: elapsed < 9 ? 0 : mix(0.25, 0.5, p),
  };
}

/** Each kind joins in turn, so players meet one new idea at a time. */
export function pickKind(elapsed: number, random: Random): TargetKind {
  const weights: [TargetKind, number][] = [
    ["kid", 10],
    ["cocoa", elapsed > 7 ? 2.6 : 0],
    ["snowman", elapsed > 12 ? 2.4 : 0],
    ["penguin", elapsed > 18 ? 2.6 : 0],
  ];
  let roll = random() * weights.reduce((sum, [, w]) => sum + w, 0);
  for (const [kind, weight] of weights) {
    roll -= weight;
    if (roll < 0) return kind;
  }
  return "kid";
}

const POWERS: readonly Power[] = ["triple", "slow", "giant"];

/** Never the same power-up twice in a row. */
export function pickPower(last: Power | null, random: Random): Power {
  const options = POWERS.filter((p) => p !== last);
  return options[Math.floor(random() * options.length)]!;
}
