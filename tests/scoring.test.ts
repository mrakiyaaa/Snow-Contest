import { describe, expect, it } from "vitest";
import { accuracy, multiplierFor, multiplierProgress, pointsFor, verdictFor } from "../src/game/scoring";

describe("scoring", () => {
  it("raises the multiplier every four hits and caps it at five", () => {
    expect([0, 3, 4, 8, 12, 16, 100].map(multiplierFor)).toEqual([1, 1, 2, 3, 4, 5, 5]);
  });

  it("shows progress to the next multiplier, and full at the cap", () => {
    expect([0, 3, 4, 7, 16, 21].map(multiplierProgress)).toEqual([0, 3, 0, 3, 4, 4]);
  });

  it("pays more for distance and streaks", () => {
    expect(pointsFor("kid", 2, 1)).toBe(100);
    expect(pointsFor("kid", 0, 1)).toBe(150);
    expect(pointsFor("kid", 0, 3)).toBe(450);
    expect(pointsFor("snowman", 1, 2)).toBe(600);
  });

  it("handles accuracy with no throws", () => {
    expect(accuracy(0, 0)).toBe(0);
    expect(accuracy(2, 3)).toBe(67);
  });

  it("has a verdict for every score", () => {
    for (const score of [0, 1499, 1500, 99999]) expect(verdictFor(score).length).toBeGreaterThan(0);
  });
});
