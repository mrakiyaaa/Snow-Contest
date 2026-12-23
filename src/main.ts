import "./ui/style.css";
import { HITS_PER_MULTIPLIER, POWER_SECONDS } from "./game/config";
import { accuracy, multiplierProgress, verdictFor } from "./game/scoring";
import type { Power, TargetKind } from "./game/types";
import { World } from "./game/world";
import { Sound } from "./ui/audio";
import { shareScore } from "./ui/share";
import { startSnow, stopSnow } from "./ui/snow";
import { load, save } from "./ui/storage";
import { drawCharacter } from "./view/characters";
import { POWER_COLOR, POWER_NAME } from "./view/palette";
import { Renderer, type Aim } from "./view/renderer";

type Screen = "menu" | "help" | "play" | "pause" | "results";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const number = (n: number) => n.toLocaleString("en-US");

const STEP = 1 / 120;
const AIM_SPEED = 780;
const AIM_KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1],
};

const canvas = $<HTMLCanvasElement>("game");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const saved = load();
const sound = new Sound(saved.muted);
const renderer = new Renderer(canvas, reducedMotion.matches);
const held = new Set<string>();
const aim: Aim = { x: renderer.worldWidth / 2, y: 560, visible: false };

let screen: Screen = "menu";
let world = new World(renderer.worldWidth, "attract");
let last = performance.now();
let bank = 0;

// ---------------------------------------------------------------- screens

function show(next: Screen): void {
  screen = next;
  document.body.dataset.screen = next;
  for (const el of document.querySelectorAll<HTMLElement>("[data-for]")) {
    el.hidden = !el.dataset.for!.split(" ").includes(next);
  }
  held.clear();
  if (next === "play" || next === "pause") stopSnow();
  else startSnow();
  document.querySelector<HTMLElement>(`[data-for="${next}"] [data-focus]`)?.focus({ preventScroll: true });
}

function fitWorld(): void {
  world.resize(renderer.worldWidth);
  // A fingertip covers about 22 pixels each way, however small the target is drawn.
  world.minReach = Math.min(48, Math.max(20, 14 / renderer.scale));
}

function startRound(): void {
  sound.unlock();
  world = new World(renderer.worldWidth);
  fitWorld();
  aim.x = renderer.worldWidth / 2;
  aim.y = 560;
  show("play");
  canvas.focus({ preventScroll: true });
}

function toMenu(): void {
  world = new World(renderer.worldWidth, "attract");
  $("best").textContent = saved.best ? `Your best: ${number(saved.best)}` : "You have one minute";
  show("menu");
}

function pause(): void {
  if (screen === "play" && !world.over) show("pause");
}

function resume(): void {
  show("play");
  canvas.focus({ preventScroll: true });
}

function finish(): void {
  const { score } = world;
  const isBest = score > saved.best;
  if (isBest) {
    saved.best = score;
    save(saved);
  }
  $("final-score").textContent = number(score);
  $("verdict").textContent = verdictFor(score);
  $("final-best").textContent = isBest ? "New best score!" : `Your best: ${number(saved.best)}`;
  $("accuracy").textContent = `${accuracy(world.hits, world.throws)}%`;
  $("streak").textContent = String(world.bestStreak);
  $("blocked").textContent = String(world.blocked);
  $("share").textContent = "Share score";
  // Players are still tapping when time runs out, so buttons wait a moment.
  const actions = $("result-actions");
  actions.inert = true;
  show("results");
  setTimeout(() => {
    actions.inert = false;
    if (screen === "results") $("again").focus({ preventScroll: true });
  }, 700);
}

function setMuted(muted: boolean): void {
  saved.muted = muted;
  save(saved);
  sound.setMuted(muted);
  for (const b of document.querySelectorAll("[data-sound]")) b.textContent = muted ? "Sound off" : "Sound on";
}

// ---------------------------------------------------------------- heads-up display

const pips = Array.from({ length: HITS_PER_MULTIPLIER }, () => $("pips").appendChild(document.createElement("i")));
const shown: Record<string, string> = {};

/** Touches the page only when a value changes. */
function set(id: string, value: string, apply: (el: HTMLElement) => void = (el) => (el.textContent = value)): void {
  if (shown[id] === value) return;
  shown[id] = value;
  apply($(id));
}

function updateHud(): void {
  set("score", number(world.score));
  set("time", String(Math.ceil(world.timeLeft)));
  set("clock", String(world.timeLeft <= 10), (el) => el.classList.toggle("low", world.timeLeft <= 10));
  set("multiplier", `\u00d7${world.multiplier}`, (el) => {
    el.textContent = `\u00d7${world.multiplier}`;
    el.dataset.level = String(world.multiplier);
  });
  const lit = multiplierProgress(world.streak);
  set("pips", `${lit}`, () => pips.forEach((p, i) => p.classList.toggle("on", i < lit)));
  const count = world.countdown > 0 ? String(Math.ceil(world.countdown)) : world.elapsed < 0.6 ? "Throw!" : "";
  set("countdown", count);
  set("power", world.power ?? "", (el) => {
    el.hidden = !world.power;
    if (!world.power) return;
    $("power-name").textContent = POWER_NAME[world.power];
    el.style.setProperty("--power", POWER_COLOR[world.power]);
  });
  if (world.power) $("power-bar").style.transform = `scaleX(${world.powerLeft / POWER_SECONDS})`;
}

// ---------------------------------------------------------------- input

function point(e: PointerEvent): void {
  const at = renderer.toWorld(e.clientX, e.clientY);
  aim.x = at.x;
  aim.y = at.y;
  aim.visible = e.pointerType === "mouse";
}

canvas.addEventListener("pointermove", point);
canvas.addEventListener("pointerdown", (e) => {
  if (screen !== "play" || e.button !== 0) return;
  e.preventDefault();
  sound.unlock();
  point(e);
  world.throwAt(aim.x, aim.y);
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

addEventListener("pointerdown", () => delete document.body.dataset.keys, true);
addEventListener("keydown", (e) => {
  document.body.dataset.keys = "";
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === "KeyM" && !e.repeat) return setMuted(!saved.muted);
  if ((e.code === "Escape" || e.code === "KeyP") && !e.repeat) {
    if (screen === "play") pause();
    else if (screen === "pause") resume();
    else if (screen === "help") toMenu();
    return;
  }
  if (screen !== "play") return;
  if (e.code in AIM_KEYS) {
    e.preventDefault();
    held.add(e.code);
    aim.visible = true;
  } else if ((e.code === "Space" || e.code === "Enter") && e.target === canvas) {
    e.preventDefault();
    aim.visible = true;
    if (!e.repeat) world.throwAt(aim.x, aim.y);
  }
});
addEventListener("keyup", (e) => held.delete(e.code));
addEventListener("blur", pause);
document.addEventListener("visibilitychange", () => document.hidden && pause());
reducedMotion.addEventListener("change", () => renderer.setCalm(reducedMotion.matches));
new ResizeObserver(() => {
  const old = renderer.worldWidth;
  renderer.resize();
  aim.x *= renderer.worldWidth / old;
  fitWorld();
}).observe(canvas);

function moveAim(dt: number): void {
  let dx = 0;
  let dy = 0;
  for (const code of held) {
    dx += AIM_KEYS[code]![0];
    dy += AIM_KEYS[code]![1];
  }
  const length = Math.hypot(dx, dy);
  if (!length) return;
  aim.x = Math.min(renderer.worldWidth - 10, Math.max(10, aim.x + (dx / length) * AIM_SPEED * dt));
  aim.y = Math.min(900, Math.max(250, aim.y + (dy / length) * AIM_SPEED * dt));
}

const onClick = (id: string, action: () => void) => $(id).addEventListener("click", action);
onClick("play", startRound);
onClick("help-play", startRound);
onClick("again", startRound);
onClick("restart", startRound);
onClick("help-open", () => show("help"));
onClick("help-back", toMenu);
onClick("pause-open", pause);
onClick("resume", resume);
onClick("quit", toMenu);
onClick("results-menu", toMenu);
onClick("share", async () => {
  const labels = { shared: "Shared", copied: "Copied. Paste it anywhere", cancelled: "Share score", failed: "Couldn't copy. Try a screenshot" };
  $("share").textContent = labels[await shareScore(world.score)];
});
for (const b of document.querySelectorAll("[data-sound]")) {
  b.addEventListener("click", () => {
    sound.unlock();
    setMuted(!saved.muted);
  });
}

// ---------------------------------------------------------------- how-to pictures

for (const pic of document.querySelectorAll<HTMLCanvasElement>("canvas[data-kind]")) {
  const g = pic.getContext("2d")!;
  g.scale(pic.width / 170, pic.width / 170);
  const windup = Number(pic.dataset.windup ?? 0);
  g.translate(85 + windup * 22, 178);
  g.scale(1 - windup * 0.1, 1 - windup * 0.1);
  drawCharacter(g, {
    kind: pic.dataset.kind as TargetKind,
    look: Number(pic.dataset.look ?? 0),
    power: (pic.dataset.power as Power) ?? null,
    windup,
    hit: false,
    cracked: false,
    time: 0.5,
  });
}

// ---------------------------------------------------------------- loop

function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const paused = screen === "pause";
  if (!paused) {
    moveAim(dt);
    // Fixed steps keep the game identical on 60 and 144 Hz screens.
    for (bank += dt; bank >= STEP; bank -= STEP) world.update(STEP);
    const events = world.takeEvents();
    renderer.handle(events);
    for (const e of events) if (world.mode === "round") sound.handle(e);
    if (screen === "play") {
      updateHud();
      if (events.some((e) => e.type === "over")) finish();
    }
  }
  renderer.draw(world, aim, paused ? 0 : dt);
}

fitWorld();
setMuted(saved.muted);
toMenu();
requestAnimationFrame(frame);
