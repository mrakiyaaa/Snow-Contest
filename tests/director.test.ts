import { describe, expect, it } from "vitest";
import { paceAt, pickKind, pickPower } from "../src/game/director";
import type { Power } from "../src/game/types";

describe("director", () => {
  it("gets harder as the round goes on", () => {
    const start = paceAt(0, 60);
    const end = paceAt(60, 60);
    expect(end.interval).toBeLessThan(start.interval);
    expect(end.stay).toBeLessThan(start.stay);
    expect(end.maxTargets).toBeGreaterThan(start.maxTargets);
    expect(start.throwChance).toBe(0);
    expect(end.throwChance).toBeGreaterThan(0);
  });

  it("opens with kids only", () => {
    for (let i = 0; i < 100; i++) expect(pickKind(3, () => i / 100)).toBe("kid");
  });

  it("brings in every kind by the second half", () => {
    const seen = new Set(Array.from({ length: 100 }, (_, i) => pickKind(40, () => i / 100)));
    expect([...seen].sort()).toEqual(["cocoa", "kid", "penguin", "snowman"]);
  });

  it("never repeats a power-up back to back", () => {
    let last: Power | null = null;
    for (let i = 0; i < 100; i++) {
      const next = pickPower(last, () => (i % 10) / 10);
      expect(next === last).toBe(false);
      last = next;
    }
  });
});
