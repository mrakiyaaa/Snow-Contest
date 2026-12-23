import { beforeEach, describe, expect, it } from "vitest";
import { LANES, POWER_SECONDS, ROUND_SECONDS } from "../src/game/config";
import type { GameEvent, TargetKind, Target } from "../src/game/types";
import { incomingAt, slotsFor, World } from "../src/game/world";

const STEP = 1 / 120;
let world: World;
let log: GameEvent[];

function run(seconds: number, w = world): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    w.update(STEP);
    log.push(...w.takeEvents());
  }
}

/** A round past its countdown, with random pop-ups turned off. */
function quietWorld(width = 1000): World {
  const w = new World(width, "round", () => 0.5);
  w.countdown = 0;
  (w as unknown as { spawn: () => void }).spawn = () => {};
  return w;
}

function standing(kind: TargetKind, lane = 2, slot = 1, options: Partial<Target> = {}): Target {
  return world.addTarget(kind, lane, slot, { rise: 1, phase: "stay", stay: 30, ...options });
}

function shoot(target: Target): void {
  world.throwAt(target.x, LANES[target.lane]!.y - 60);
  run(0.5);
}

const types = () => log.map((e) => e.type);

beforeEach(() => {
  world = quietWorld();
  log = [];
});

describe("throwing", () => {
  it("scores a hit and starts a streak", () => {
    shoot(standing("kid"));
    expect(world.score).toBe(100);
    expect(world.streak).toBe(1);
    expect(world.hits).toBe(1);
  });

  it("breaks the streak on a miss", () => {
    world.streak = 6;
    world.throwAt(500, 200);
    run(0.5);
    expect(world.streak).toBe(0);
    expect(types()).toContain("miss");
  });

  it("holds a throw made during the cooldown instead of dropping it", () => {
    world.throwAt(100, 200);
    world.throwAt(200, 200);
    expect(world.throws).toBe(1);
    run(0.3);
    expect(world.throws).toBe(2);
  });

  it("can't hit a target that is hidden or already hit", () => {
    const kid = standing("kid", 2, 1, { rise: 0.1, phase: "down", t: 0.21 });
    shoot(kid);
    expect(world.score).toBe(0);
  });

  it("ignores throws during the countdown", () => {
    world = new World(1000);
    world.throwAt(500, 500);
    expect(world.throws).toBe(0);
  });
});

describe("targets", () => {
  it("needs two hits for a snowman", () => {
    const snowman = standing("snowman");
    shoot(snowman);
    expect(snowman.phase).toBe("stay");
    expect(world.score).toBe(25);
    shoot(snowman);
    expect(world.score).toBe(275);
    expect(world.streak).toBe(2);
  });

  it("takes points and the streak for hitting cocoa, never going below zero", () => {
    world.score = 100;
    world.streak = 9;
    shoot(standing("cocoa"));
    expect(world.score).toBe(0);
    expect(world.streak).toBe(0);
  });

  it("prefers a scoring target when cocoa overlaps it", () => {
    const kid = standing("kid", 2, 1);
    standing("cocoa", 2, 1);
    shoot(kid);
    expect(world.score).toBe(100);
  });

  it("removes targets after they duck", () => {
    world.addTarget("kid", 2, 1, { stay: 0.5 });
    run(1.2);
    expect(world.targets.length).toBe(0);
  });
});

describe("power-ups", () => {
  it("starts from a gift and runs out", () => {
    shoot(standing("gift", 2, 1, { power: "giant" }));
    expect(world.power).toBe("giant");
    run(POWER_SECONDS);
    expect(world.power).toBe(null);
  });

  it("counts a triple throw as one throw, and one hit is enough", () => {
    world.power = "triple";
    world.powerLeft = 5;
    shoot(standing("kid"));
    expect(world.throws).toBe(1);
    expect(world.hits).toBe(1);
    expect(world.streak).toBe(1);
    expect(types().includes("miss")).toBe(false);
  });

  it("slows the clock with slow time", () => {
    world.power = "slow";
    world.powerLeft = 5;
    run(2);
    expect(world.timeLeft).toBeGreaterThan(ROUND_SECONDS - 1);
  });

  it("lets a giant snowball flatten a snowman and its neighbours in one go", () => {
    world = quietWorld(460);
    world.power = "giant";
    world.powerLeft = 5;
    const snowman = standing("snowman", 2, 1);
    standing("kid", 2, 0);
    shoot(snowman);
    expect(log.filter((e) => e.type === "hit").length).toBe(2);
  });
});

describe("snowballs thrown at you", () => {
  it("break the streak and freeze you briefly when they land", () => {
    world.streak = 5;
    standing("kid", 2, 1, { throwAt: 0.1 });
    run(1.4);
    expect(types()).toContain("splat");
    expect(world.streak).toBe(0);
    expect(world.frozen).toBeGreaterThan(0);
    world.throwAt(500, 500);
    expect(world.throws).toBe(0);
  });

  it("can be knocked out of the air", () => {
    standing("kid", 2, 1, { throwAt: 0.1, stay: 0.2 });
    run(0.8);
    const at = incomingAt(world.incoming[0]!);
    world.throwAt(at.x, at.y);
    run(1);
    expect(world.blocked).toBe(1);
    expect(types().includes("splat")).toBe(false);
  });

  it("never happen if you hit the thrower first", () => {
    shoot(standing("kid", 2, 1, { throwAt: 0.6 }));
    run(2);
    expect(types().includes("splat")).toBe(false);
  });
});

describe("a round", () => {
  it("counts down, lasts 60 seconds and ends once", () => {
    world = new World(1000);
    run(3 + ROUND_SECONDS + 1);
    expect(log.filter((e) => e.type === "count").map((e) => (e as { value: number }).value)).toEqual([3, 2, 1, 0]);
    expect(log.filter((e) => e.type === "over").length).toBe(1);
    expect(world.over).toBe(true);
  });

  it("survives any screen shape, resizing and frantic tapping", () => {
    for (const width of [380, 460, 1000, 1778, 2400]) {
      world = new World(width);
      for (let i = 0; i < 70 * 60; i++) {
        world.update(1 / 60);
        world.takeEvents();
        if (i % 7 === 0) world.throwAt(Math.random() * world.width, 300 + Math.random() * 600);
        if (i % 500 === 499) world.resize(world.width === width ? 700 : width);
        const counts = slotsFor(world.width);
        for (const t of world.targets) {
          expect(t.slot < counts[t.lane]!).toBe(true);
          expect(Number.isFinite(t.x)).toBe(true);
        }
      }
      expect(world.over).toBe(true);
      expect(world.score).toBeGreaterThanOrEqual(0);
    }
  });

  it("doesn't end in attract mode", () => {
    world = new World(1000, "attract");
    run(90);
    expect(world.over).toBe(false);
  });
});
