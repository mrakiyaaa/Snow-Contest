import { HITS_PER_MULTIPLIER, LANES, MAX_MULTIPLIER, POINTS } from "./config";
import type { TargetKind } from "./types";

export function multiplierFor(streak: number): number {
  return Math.min(MAX_MULTIPLIER, 1 + Math.floor(streak / HITS_PER_MULTIPLIER));
}

/** Hits already banked towards the next multiplier; full once the cap is reached. */
export function multiplierProgress(streak: number): number {
  return multiplierFor(streak) === MAX_MULTIPLIER ? HITS_PER_MULTIPLIER : streak % HITS_PER_MULTIPLIER;
}

export function pointsFor(kind: Exclude<TargetKind, "cocoa">, lane: number, multiplier: number): number {
  return Math.round((POINTS[kind] * LANES[lane]!.bonus * multiplier) / 5) * 5;
}

export function accuracy(hits: number, throws: number): number {
  return throws === 0 ? 0 : Math.round((hits / throws) * 100);
}

const VERDICTS: readonly [number, string][] = [
  [30000, "Nobody on this hill will face you again."],
  [18000, "The snowmen are telling stories about you."],
  [9000, "That arm is a problem for everyone."],
  [4000, "A solid winter's work."],
  [1500, "You're warming up."],
  [0, "Snow: 1. You: 0."],
];

export function verdictFor(score: number): string {
  return VERDICTS.find(([min]) => score >= min)![1];
}
