export type TargetKind = "kid" | "snowman" | "penguin" | "cocoa" | "gift";
export type Power = "triple" | "slow" | "giant";
export type TargetPhase = "up" | "stay" | "down" | "hit";

export interface Target {
  id: number;
  kind: TargetKind;
  lane: number;
  slot: number;
  x: number;
  /** 0 is hidden behind the bank, 1 is fully up. */
  rise: number;
  phase: TargetPhase;
  /** Seconds spent in the current phase. */
  t: number;
  stay: number;
  hp: number;
  /** Seconds into "stay" when a throw is released, or null if it never throws. */
  throwAt: number | null;
  look: number;
  power: Power | null;
}

export interface Ball {
  id: number;
  x0: number;
  y0: number;
  tx: number;
  ty: number;
  t: number;
  duration: number;
  radius: number;
  volley: number;
  /** Set when the player aimed at a snowball in flight; this ball homes in on it. */
  chase: number | null;
}

export interface Incoming {
  id: number;
  x0: number;
  y0: number;
  tx: number;
  ty: number;
  t: number;
  scale: number;
}

export type GameEvent =
  | { type: "throw"; x: number }
  | { type: "hit"; x: number; y: number; kind: TargetKind; points: number; multiplier: number; streak: number; giant: boolean }
  | { type: "crack"; x: number; y: number; points: number }
  | { type: "cocoa"; x: number; y: number; points: number }
  | { type: "power"; x: number; y: number; power: Power }
  | { type: "block"; x: number; y: number; points: number }
  | { type: "miss"; x: number; y: number; lostStreak: number }
  | { type: "land"; x: number; y: number; giant: boolean }
  | { type: "windup"; x: number }
  | { type: "splat"; x: number; lostStreak: number }
  | { type: "count"; value: number }
  | { type: "tick"; value: number }
  | { type: "over" };
