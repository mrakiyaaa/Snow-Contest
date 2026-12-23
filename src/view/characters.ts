import type { Power, Target, TargetKind } from "../game/types";
import { C, OUTFITS, POWER_COLOR, SKIN } from "./palette";

type Ctx = CanvasRenderingContext2D;

export interface Pose {
  kind: TargetKind;
  look: number;
  power: Power | null;
  /** 0 to 1 while winding up a throw. */
  windup: number;
  hit: boolean;
  cracked: boolean;
  /** Seconds, for idle motion. */
  time: number;
}

export function poseOf(t: Target, time: number, windupSeconds: number): Pose {
  const winding = t.phase === "stay" && t.throwAt !== null ? 1 - (t.throwAt - t.t) / windupSeconds : 0;
  return {
    kind: t.kind,
    look: t.look,
    power: t.power,
    windup: Math.max(0, Math.min(1, winding)),
    hit: t.phase === "hit",
    cracked: t.kind === "snowman" && t.hp === 1,
    time: time + t.id * 1.7,
  };
}

function circle(g: Ctx, x: number, y: number, r: number, fill: string): void {
  g.fillStyle = fill;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function oval(g: Ctx, x: number, y: number, rx: number, ry: number, fill: string, turn = 0): void {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  g.fill();
}

function box(g: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string): void {
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}

function limb(g: Ctx, points: [number, number][], width: number, color: string): void {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
}

function body(g: Ctx, fill: string, shade: string): void {
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(-26, -76);
  g.bezierCurveTo(-46, -66, -48, -20, -50, 14);
  g.lineTo(50, 14);
  g.bezierCurveTo(48, -20, 46, -66, 26, -76);
  g.closePath();
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = shade;
  g.fillRect(16, -90, 50, 120);
  g.restore();
}

function eyes(g: Ctx, y: number, gap: number, hit: boolean, time: number, color: string = C.ink): void {
  if (hit) {
    for (const x of [-gap, gap]) {
      limb(g, [[x - 5, y - 5], [x + 5, y + 5]], 3.6, color);
      limb(g, [[x + 5, y - 5], [x - 5, y + 5]], 3.6, color);
    }
    return;
  }
  const blink = time % 3.1 < 0.12 ? 0.15 : 1;
  oval(g, -gap, y, 4.2, 5.4 * blink, color);
  oval(g, gap, y, 4.2, 5.4 * blink, color);
}

function faceSnow(g: Ctx, y: number): void {
  circle(g, 6, y - 4, 17, C.snow);
  circle(g, -12, y + 5, 12, C.snow);
  circle(g, 17, y + 10, 10, C.snowShade);
}

function kid(g: Ctx, p: Pose): void {
  const [coat, shade, hat] = OUTFITS[p.look % OUTFITS.length]!;
  const skin = SKIN[p.look % SKIN.length]!;
  const lean = p.windup * -0.16;
  g.rotate(lean);
  body(g, coat, shade);
  // Resting arm.
  limb(g, [[36, -54], [47, -22], [34, -4]], 21, shade);
  circle(g, 33, -4, 13, hat);
  // Throwing arm: rises with the snowball as a clear warning.
  const w = p.windup;
  const hx = -34 - w * 32;
  const hy = -4 - w * 128;
  limb(g, [[-32, -54], [-48 - w * 14, -24 - w * 48], [hx, hy]], 21, coat);
  circle(g, hx, hy, 13, hat);
  if (w > 0.05) {
    circle(g, hx - 3, hy - 17, 17, C.snow);
    g.fillStyle = C.snowShade;
    g.beginPath();
    g.arc(hx - 3, hy - 17, 17, 0.2, 1.9);
    g.fill();
  }
  // Head.
  circle(g, 0, -98, 31, skin);
  circle(g, -18, -90, 6, "rgba(226,65,47,.35)");
  circle(g, 18, -90, 6, "rgba(226,65,47,.35)");
  eyes(g, -98, 11, p.hit, p.time);
  if (p.windup > 0.05) {
    limb(g, [[-17, -110], [-6, -106]], 3.6, C.ink);
    limb(g, [[17, -110], [6, -106]], 3.6, C.ink);
    oval(g, 0, -83, 6, 4.5, C.ink);
  } else {
    g.strokeStyle = C.ink;
    g.lineWidth = 3.2;
    g.beginPath();
    if (p.hit) g.arc(0, -78, 6, Math.PI, 0);
    else g.arc(0, -90, 8, 0.25, Math.PI - 0.25);
    g.stroke();
  }
  // Beanie.
  g.fillStyle = hat;
  g.beginPath();
  g.moveTo(-32, -108);
  g.bezierCurveTo(-32, -146, 32, -146, 32, -108);
  g.closePath();
  g.fill();
  box(g, -35, -116, 70, 14, 7, C.snow);
  circle(g, 0, -142, 10, C.snow);
  // Scarf.
  box(g, -28, -76, 56, 15, 7.5, hat);
  box(g, 6, -72, 15, 34, 6, hat);
  if (p.hit) faceSnow(g, -96);
}

function snowman(g: Ctx, p: Pose): void {
  circle(g, 0, -28, 48, C.snow);
  g.save();
  g.beginPath();
  g.arc(0, -28, 48, 0, Math.PI * 2);
  g.clip();
  circle(g, -14, -40, 52, C.snow);
  g.fillStyle = C.snowDeep;
  g.beginPath();
  g.rect(-60, -90, 130, 130);
  g.arc(-14, -40, 52, 0, Math.PI * 2, true);
  g.fill();
  g.restore();
  limb(g, [[-42, -46], [-68, -74]], 6, C.wood);
  limb(g, [[-58, -63], [-72, -62]], 5, C.wood);
  limb(g, [[42, -46], [68, -74]], 6, C.wood);
  limb(g, [[58, -63], [72, -62]], 5, C.wood);
  circle(g, 0, -92, 33, C.snow);
  g.fillStyle = C.snowDeep;
  g.beginPath();
  g.arc(0, -92, 33, -0.5, 1.5);
  g.arc(-9, -98, 34, 1.35, -0.2, true);
  g.fill();
  circle(g, 0, -38, 5, C.ink);
  circle(g, 0, -18, 5, C.ink);
  eyes(g, -100, 12, p.hit, p.time);
  g.fillStyle = C.carrot;
  g.beginPath();
  g.moveTo(-2, -95);
  g.lineTo(-34, -86);
  g.lineTo(-1, -83);
  g.closePath();
  g.fill();
  box(g, -30, -68, 60, 14, 7, C.red);
  box(g, 8, -64, 15, 32, 6, C.redDark);
  if (p.cracked) {
    limb(g, [[4, -124], [10, -114], [3, -108]], 3.4, C.snowDeep);
    circle(g, 22, -112, 9, C.snowShade);
  } else {
    box(g, -36, -124, 72, 10, 5, C.ink);
    box(g, -23, -152, 46, 32, 5, C.ink);
    box(g, -23, -131, 46, 8, 0, C.red);
  }
}

function penguin(g: Ctx, p: Pose): void {
  const flap = p.hit ? 1 : Math.sin(p.time * 14) * 0.5 + 0.5;
  oval(g, -40, -46 - flap * 8, 11, 32, C.ink, 0.35 + flap * 0.6);
  oval(g, 40, -46 - flap * 8, 11, 32, C.ink, -0.35 - flap * 0.6);
  g.fillStyle = C.ink;
  g.beginPath();
  g.moveTo(-44, 14);
  g.bezierCurveTo(-50, -80, -34, -132, 0, -132);
  g.bezierCurveTo(34, -132, 50, -80, 44, 14);
  g.closePath();
  g.fill();
  oval(g, 0, -28, 30, 44, C.snow);
  oval(g, -13, -92, 15, 18, C.snow);
  oval(g, 13, -92, 15, 18, C.snow);
  eyes(g, -94, 11, p.hit, p.time);
  g.fillStyle = C.gold;
  g.beginPath();
  g.moveTo(-13, -84);
  g.quadraticCurveTo(0, -92, 13, -84);
  g.lineTo(0, -68);
  g.closePath();
  g.fill();
  if (p.hit) faceSnow(g, -98);
}

/** The one you shouldn't hit: gold coat, white hair, a big steaming mug, and a wave. */
function cocoa(g: Ctx, p: Pose): void {
  body(g, C.gold, C.goldDark);
  circle(g, 0, -134, 16, "#eef2f8");
  circle(g, 0, -102, 36, "#eef2f8");
  circle(g, 0, -94, 29, SKIN[(p.look + 3) % SKIN.length]!);
  g.fillStyle = "#eef2f8";
  g.beginPath();
  g.arc(0, -100, 32, Math.PI, 0);
  g.quadraticCurveTo(0, -120, -32, -100);
  g.fill();
  eyes(g, -96, 11, p.hit, p.time);
  g.strokeStyle = C.ink;
  g.lineWidth = 2.6;
  for (const x of [-11, 11]) {
    g.beginPath();
    g.arc(x, -96, 9.5, 0, Math.PI * 2);
    g.stroke();
  }
  g.lineWidth = 3.2;
  g.beginPath();
  if (p.hit) g.arc(0, -74, 6, Math.PI, 0);
  else g.arc(0, -84, 9, 0.2, Math.PI - 0.2);
  g.stroke();
  const wave = p.hit ? 0 : Math.sin(p.time * 7) * 9;
  limb(g, [[34, -54], [56, -78], [60 + wave, -108]], 19, C.goldDark);
  circle(g, 60 + wave, -110, 12, C.snow);
  // Mug, held out to the side so the steam stays clear of her face.
  g.save();
  g.translate(-25, 2);
  g.strokeStyle = C.red;
  g.lineWidth = 7;
  g.beginPath();
  g.arc(-37, -34, 11, 0, Math.PI * 2);
  g.stroke();
  box(g, -34, -56, 46, 46, 8, C.red);
  oval(g, -11, -55, 22, 6, "#6b3a26");
  circle(g, -17, -57, 6, C.snow);
  circle(g, -5, -57, 5, C.snow);
  limb(g, [[-3, -46], [-18, -20], [-10, -13]], 19, C.gold);
  circle(g, -13, -14, 12, C.snow);
  if (!p.hit) {
    g.strokeStyle = "rgba(255,255,255,.85)";
    g.lineWidth = 4;
    g.lineCap = "round";
    for (const x of [-22, -8]) {
      const s = Math.sin(p.time * 3 + x) * 3;
      g.beginPath();
      g.moveTo(x, -66);
      g.bezierCurveTo(x - 7 + s, -73, x + 7 + s, -78, x + s, -86);
      g.stroke();
    }
  }
  g.restore();
  if (p.hit) faceSnow(g, -92);
}

export function powerIcon(g: Ctx, power: Power, x: number, y: number, r: number, color: string): void {
  if (power === "triple") {
    circle(g, x - r * 0.6, y + r * 0.35, r * 0.42, color);
    circle(g, x + r * 0.6, y + r * 0.35, r * 0.42, color);
    circle(g, x, y - r * 0.5, r * 0.42, color);
  } else if (power === "slow") {
    g.strokeStyle = color;
    g.lineWidth = r * 0.22;
    g.beginPath();
    g.arc(x, y, r * 0.8, 0, Math.PI * 2);
    g.stroke();
    limb(g, [[x, y - r * 0.5], [x, y], [x + r * 0.36, y + r * 0.2]], r * 0.22, color);
  } else {
    circle(g, x, y, r * 0.95, color);
  }
}

function gift(g: Ctx, p: Pose): void {
  const color = POWER_COLOR[p.power ?? "giant"];
  g.translate(0, -Math.abs(Math.sin(p.time * 5)) * 7);
  g.rotate(Math.sin(p.time * 5) * 0.05);
  box(g, -44, -76, 88, 92, 6, C.snow);
  box(g, 14, -76, 30, 92, 6, C.snowShade);
  box(g, -52, -98, 104, 27, 7, color);
  g.strokeStyle = color;
  g.lineWidth = 9;
  g.beginPath();
  g.ellipse(-17, -111, 16, 10, 0.5, 0, Math.PI * 2);
  g.moveTo(33, -111);
  g.ellipse(17, -111, 16, 10, -0.5, 0, Math.PI * 2);
  g.stroke();
  powerIcon(g, p.power ?? "giant", 0, -33, 25, color);
}

const DRAW: Record<TargetKind, (g: Ctx, p: Pose) => void> = { kid, snowman, penguin, cocoa, gift };

/** Draws a character standing at the origin, about 150 units tall. */
export function drawCharacter(g: Ctx, pose: Pose): void {
  g.save();
  if (!pose.hit && pose.kind !== "gift") g.rotate(Math.sin(pose.time * 2.4) * 0.025);
  DRAW[pose.kind](g, pose);
  g.restore();
}
