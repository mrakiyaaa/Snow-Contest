/** All gameplay numbers live here, so tuning never means digging through logic. */

/** The world is always 1000 units tall. Its width follows the screen shape. */
export const WORLD_HEIGHT = 1000;
export const ROUND_SECONDS = 60;
export const COUNTDOWN_SECONDS = 3;

export interface Lane {
  /** Height of the snowbank crest that targets hide behind. */
  y: number;
  scale: number;
  bonus: number;
}

/** Far to near. Farther targets are smaller and worth more. */
export const LANES: readonly Lane[] = [
  { y: 475, scale: 0.66, bonus: 1.5 },
  { y: 615, scale: 0.86, bonus: 1.2 },
  { y: 785, scale: 1.12, bonus: 1 },
];

/** Target size at scale 1. */
export const TARGET_HEIGHT = 150;
export const TARGET_HALF_WIDTH = 54;

export const POINTS = { kid: 100, snowman: 250, penguin: 200, gift: 50, block: 50 } as const;
export const COCOA_PENALTY = 150;

export const HITS_PER_MULTIPLIER = 4;
export const MAX_MULTIPLIER = 5;

export const THROW_COOLDOWN = 0.2;
export const BALL_RADIUS = 20;
export const GIANT_RADIUS = 95;
export const TRIPLE_SPREAD = 105;

export const POWER_SECONDS = 6;
export const SLOW_FACTOR = 0.45;

export const WINDUP_SECONDS = 0.8;
export const INCOMING_SECONDS = 1.25;
export const FROZEN_SECONDS = 0.5;
