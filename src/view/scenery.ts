import { LANES, WORLD_HEIGHT } from "../game/config";
import { C } from "./palette";

type Ctx = CanvasRenderingContext2D;

function pine(g: Ctx, x: number, base: number, h: number, color: string, snowy: boolean): void {
  g.fillStyle = C.wood;
  g.fillRect(x - h * 0.04, base - h * 0.12, h * 0.08, h * 0.14);
  for (let i = 0; i < 3; i++) {
    const top = base - h + i * h * 0.24;
    const bottom = top + h * 0.42;
    const w = h * (0.17 + i * 0.075);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x, top);
    g.lineTo(x + w, bottom);
    g.quadraticCurveTo(x, bottom + h * 0.05, x - w, bottom);
    g.closePath();
    g.fill();
    if (!snowy) continue;
    g.fillStyle = C.snow;
    g.beginPath();
    g.moveTo(x, top - h * 0.012);
    g.lineTo(x + w * 0.52, top + h * 0.21);
    g.quadraticCurveTo(x + w * 0.2, top + h * 0.15, x + w * 0.02, top + h * 0.2);
    g.quadraticCurveTo(x - w * 0.25, top + h * 0.14, x - w * 0.5, top + h * 0.21);
    g.closePath();
    g.fill();
  }
}

function hill(g: Ctx, width: number, y: number, amp: number, phase: number, color: string): void {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, WORLD_HEIGHT);
  for (let x = 0; x <= width + 20; x += 20) {
    g.lineTo(x, y + Math.sin(x / 210 + phase) * amp + Math.sin(x / 97 + phase * 2) * amp * 0.35);
  }
  g.lineTo(width + 20, WORLD_HEIGHT);
  g.fill();
}

function cabin(g: Ctx, x: number, y: number, s: number): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = C.wood;
  g.fillRect(-46, -52, 92, 58);
  g.fillStyle = "#5d3628";
  for (let i = 0; i < 4; i++) g.fillRect(-46, -40 + i * 13, 92, 3);
  g.fillStyle = C.wood;
  g.fillRect(20, -106, 15, 36);
  g.fillStyle = C.snow;
  g.beginPath();
  g.roundRect(16, -112, 23, 10, 5);
  g.fill();
  g.beginPath();
  g.moveTo(-64, -44);
  g.lineTo(0, -102);
  g.lineTo(64, -44);
  g.quadraticCurveTo(54, -36, 44, -45);
  g.lineTo(0, -82);
  g.lineTo(-44, -45);
  g.quadraticCurveTo(-54, -36, -64, -44);
  g.fill();
  g.fillStyle = C.gold;
  g.fillRect(-34, -34, 24, 22);
  g.fillRect(12, -34, 18, 40);
  g.fillStyle = C.wood;
  g.fillRect(-23.5, -34, 3, 22);
  g.restore();
}

/** Everything behind the first snowbank. Drawn once per resize. */
export function drawBackdrop(g: Ctx, width: number): void {
  const bands: [number, string][] = [[0, C.skyTop], [130, "#41709c"], [215, C.skyMid], [285, "#a9a3b3"], [325, C.skyLow], [368, C.skyGlow]];
  bands.forEach(([y, color], i) => {
    g.fillStyle = color;
    g.fillRect(0, y, width, (bands[i + 1]?.[0] ?? WORLD_HEIGHT) - y + 1);
  });
  g.fillStyle = C.sun;
  g.beginPath();
  g.arc(width * 0.72, 335, 62, 0, Math.PI * 2);
  g.fill();

  hill(g, width, 360, 22, 1.2, C.hillFar);
  for (let i = 0, x = 12; x < width; i++, x += 34 + ((i * 47) % 40)) {
    pine(g, x, 392 + ((i * 13) % 12), 52 + ((i * 29) % 30), C.pineFar, false);
  }
  hill(g, width, 402, 13, 3.6, C.hillNear);
  cabin(g, width * 0.2, 414, 0.85);
  for (let i = 0, x = width * 0.36; x < width + 40; i++, x += 78 + ((i * 53) % 70)) {
    pine(g, x, 440, 104 + ((i * 41) % 46), C.pineNear, true);
  }
  pine(g, width * 0.05, 446, 132, C.pineNear, true);
}

/** A snowbank with its crest on the lane line, in front of that lane's targets. */
export function drawBank(g: Ctx, width: number, lane: number): void {
  const { y, scale } = LANES[lane]!;
  const top = [["#e3eefb", C.snowDeep], ["#eff6ff", "#b3cbe9"], [C.snow, C.snowShade]][lane]!;
  const wave = (x: number) => Math.sin(x / (120 * scale) + lane * 2.1) * 9 * scale;
  const path = (offset: number) => {
    g.beginPath();
    g.moveTo(-20, WORLD_HEIGHT + 40);
    for (let x = -20; x <= width + 20; x += 16) g.lineTo(x, y - 4 + wave(x) + offset);
    g.lineTo(width + 20, WORLD_HEIGHT + 40);
    g.closePath();
  };
  path(0);
  g.fillStyle = top[0]!;
  g.fill();
  path(46 * scale);
  g.fillStyle = top[1]!;
  g.fill();
}
