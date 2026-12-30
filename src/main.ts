import type { Act } from "./act.ts";
import { Floor } from "./arena.ts";
import { Bite } from "./bite.ts";
import { Cinema } from "./cinema.ts";
import { Crown, ZOOM } from "./crown.ts";
import { PICK_Y, draw, hue, pickX, stars, title, words, type Ctx, type Scene } from "./draw.ts";
import { INK, LOOKS, boss } from "./boss.ts";
import { Escape } from "./escape.ts";
import { Fx } from "./fx.ts";
import { Hole } from "./hole.ts";
import { Home } from "./home.ts";
import { Lesson } from "./lesson.ts";
import { aims, keep, keepAims, lives } from "./life.ts";
import { Mutiny } from "./mutiny.ts";
import { PIC, portrait } from "./portrait.ts";
import { Fight, HZ, LEVELS, LOOP, MID, SIZE, YOU, killer, mine, place, type Bullet, type Hand, type OrbKind } from "./sim.ts";
import { Rubble, SWEPT } from "./rubble.ts";
import { Futures, Save } from "./save.ts";
import { set, settings } from "./settings.ts";
import { STEP, play, quiet, sound, toggleSound, voice, volumes, yalp } from "./sound.ts";
import { Wreck } from "./wreck.ts";
import { DASH, IMPACT, STOP, Wall } from "./wall.ts";
import type { Stage } from "./three/stage.ts";

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const canvas = document.querySelector("canvas")!, c = canvas.getContext("2d") as Ctx, status = $("status");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, fx = new Fx(), LAST = YOU - 1;
const POP: Record<OrbKind, string> = { triple: "Triple shot!", shield: "Shield!", rocket: "Rocket!" };
const TWIRL = 1.5; // how long Sir Tock takes to wrench his hands round
const SLOW = 0.35; // seconds of the fight shown in slow motion at the end
const TWINS = LAST, CROWNED = "kill-the-clock-crown", TWIST = 5.2; // the last fight stays secret until Midnight falls
type Mode = "title" | "play" | "wall" | "dead" | "rewind" | "finish" | "won" | "twist" | "crown" | "bite" | "turn" | "act";
let mode: Mode = "title", fight = new Fight(0), clock = 0, view = 0, hurt = 0, shake = 0, owed = 0, last = 0, ended: "died" | "time" = "died", hpSeen = 0, stepSeen = -1, record = false;
let paused = false, countdown = 0, killedBy: Bullet | Hand | null = null, starsShown = 0, taught = false, saving = false;
let ending: Home | null = null, rubble: Rubble | null = null; // every bullet on its way back, and what is left of the clock
let bite: Bite | null = null; const bitten = new Set<number>(); // which clocks have already eaten the button today
let act: Act | null = null; const seen = new Set<string>(); // scenes you have already met, so that a second try gets to the point
let lesson: Lesson | null = null; // how to play
let wall: Wall | null = null, crown: Crown | null = null, crowned = false, chimed = 0;
/** The fewest selves for each clock, for easy, normal and hard. A clock you have beaten at any of them stays open. */
const BEST = ["kill-the-clock-easy", "kill-the-clock", "kill-the-clock-hard"];
const bests = BEST.map(key => { try { const b = JSON.parse(localStorage.getItem(key) ?? "[]"); if (Array.isArray(b)) return LEVELS.map((_, i) => Number(b[i]) || 0); } catch { /* storage may be off or damaged */ } return LEVELS.map(() => 0); });
let best = bests[settings.hard]!;
const beaten = (i: number) => bests.some(b => b[i]);
try { crowned = localStorage.getItem(CROWNED) === "1"; } catch { /* storage may be off */ }
/** You are the last clock, and what you fire is what you once aimed. */
function meet() { const a = aims(); if (a.length) LEVELS[YOU] = mine(a); }
const shown = () => crowned ? LEVELS.length : open() === TWINS ? LAST + 1 : TWINS;
const open = () => { const i = LEVELS.findIndex((_, i) => !beaten(i)); return i < 0 ? YOU : i === YOU && !crowned ? LAST : i; };
const earned = (i: number, n: number) => !n ? 0 : n <= LEVELS[i]!.stars[0] ? 3 : n <= LEVELS[i]!.stars[1] ? 2 : 1;
meet();
let stage: Stage | null = null; // only the 3D page sets makeStage
try { stage = (globalThis as { makeStage?: () => Stage }).makeStage?.() ?? null; } catch { /* no WebGL: draw it flat */ }
let mouse: { x: number; y: number } | null = null, landing = false; // where the pointer is on the screen; whether the clock is jumping off the title
let scale = 1, ox = 0, oy = 0;
const held = new Set<string>();
let target: { x: number; y: number } | null = null, finger: { id: number; x: number; y: number } | null = null, touch = false;

function resize() {
  const d = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
  canvas.width = w * d; canvas.height = h * d;
  scale = Math.min((w - 16) / SIZE, (h - 16) / SIZE); ox = (w - SIZE * scale) / 2; oy = (h - SIZE * scale) / 2; stage?.resize(w, h);
}
window.addEventListener("resize", resize); resize();

/** Shows only the buttons that make sense right now. */
function buttons() {
  $("corner").hidden = mode === "bite"; $("pause").hidden = mode === "title" || mode === "won" && !looming(); $("paused").hidden = !paused; $("after").hidden = mode !== "won";
  if (looming()) $("after").hidden = true; // nothing to press: it is not over
  $("learn").hidden = mode !== "title" && !lesson; $("learn").textContent = lesson ? "Skip lesson" : "How to play"; $("learn").className = !lesson && !LEVELS.some((_, i) => beaten(i)) ? "main" : ""; // gold until you have beaten a clock
  $("fewer").hidden = $("save").hidden = !!lesson;
  if (mode === "won") $("next").textContent = lesson ? `Play: ${LEVELS[open()]!.name}` : fight.index >= LAST ? "Take the crown" : `Next: ${LEVELS[fight.index + 1]!.name}`;
}
function begin() { quiet(); mode = "play"; bite = null; ending = null; rubble = null; act?.end(); act = null; wall = null; crown = null; clock = 0; owed = 0; view = 0; hpSeen = fight.level.hp; stepSeen = -1; killedBy = null; fx.clear(); buttons(); }
function start(level: number) { lesson = null; landing = mode === "title" || mode === "bite"; best = bests[settings.hard]!; fight = new Fight(level, settings.hard); hurt = shake = 0; target = null; paused = false; countdown = 0; begin(); }
/** How to play: a fight that explains itself. Nothing in it is kept. */
function learn() { start(0); lesson = new Lesson(settings.hard); fight = lesson.fight; begin(); tell(); }
function tell() { status.textContent = lesson!.text.join(". "); }
/** Ends a life of the lesson and says why. */
function relearn(how: "died" | "time") { lesson!.over(how); status.textContent = lesson!.end.join(" "); }
function home() { lesson = null; quiet(); mode = "title"; bite = null; ending = null; rubble = null; act?.end(); act = null; wall = null; crown = null; clock = 0; paused = false; countdown = 0; best = bests[settings.hard]!; fight = new Fight(open(), settings.hard); view = 0; hurt = shake = 0; fx.clear(); buttons(); }
/** Play was pressed: the first time, the clock on the title answers by itself. */
function go() { const i = open(); if (!stage || calm || bitten.has(i)) return start(i); bitten.add(i); mode = "bite"; clock = 0; bite = new Bite(i, fx, bump); buttons(); }
/** Midnight is beaten for the first time, and the next fight will start by itself. */
const looming = () => mode === "won" && fight.index === TWINS - 1 && !beaten(TWINS);
function pause() { if (paused || !["play", "wall", "act", "turn", "dead", "rewind", "crown", "finish", "twist"].includes(mode) && !looming()) return; paused = true; quiet(); countdown = 0; held.clear(); finger = null; buttons(); $("resume").focus(); }
function resume() { if (!paused) return; paused = false; countdown = 1.5; if (touch) target = null; buttons(); }
function next() { if (lesson) start(open()); else if (fight.index >= LAST) { mode = "crown"; clock = 0; stepSeen = -1; fx.clear(); target = null; crown = new Crown(lives(), fx); sound("bell"); buttons(); } else start(fight.index + 1); }
function press(p?: { x: number; y: number }) { // on the canvas, or Space and Enter
  sound("wake");
  if (mode === "title") {
    const i = p && Math.abs(p.y - PICK_Y) < 80 ? LEVELS.findIndex((_, i) => i < shown() && Math.abs(p.x - pickX(i, shown())) < 54) : -1;
    if (i < 0 || (i === open() && !beaten(i))) go(); else if (i <= open()) start(i);
  } else if (mode === "bite") { if (clock > 0.5) start(fight.index); }
  else if (paused) resume();
  else if (mode === "act") act!.press();
  else if (ending && clock > 1) ending.clock = Math.max(ending.clock, 5); // seen it: get to the bang
  else if (mode === "crown" && crown!.after > ZOOM) home();
}

const at = (e: PointerEvent) => (mode === "title" || mode === "bite" ? null : stage)?.pick(e.clientX, e.clientY) ?? ({ x: (e.clientX - ox) / scale, y: (e.clientY - oy) / scale });
canvas.addEventListener("pointerdown", e => {
  const p = at(e), playing = mode === "play" && !paused; touch = e.pointerType !== "mouse"; press(p);
  if (mode === "crown") target = p;
  if (!touch) { if (playing) target = p; } // the click that starts the fight must not steer into the clock
  else if (!finger) finger = { id: e.pointerId, ...p };
});
window.addEventListener("pointermove", e => {
  mouse = { x: e.clientX, y: e.clientY };
  if (e.pointerType === "mouse") { target = at(e); return; }
  if (!finger || e.pointerId !== finger.id) return;
  if (mode === "crown") { target = at(e); return; }
  // Drag from anywhere, so the thumb never hides you.
  const p = at(e), from = target ?? { x: fight.here[0], y: fight.here[1] }, keep = (n: number) => Math.min(SIZE, Math.max(0, n));
  target = { x: keep(from.x + (p.x - finger.x) * 1.4), y: keep(from.y + (p.y - finger.y) * 1.4) };
  finger.x = p.x; finger.y = p.y;
});
const lift = (e: PointerEvent) => { if (finger?.id === e.pointerId) finger = null; sound("wake"); }; // phones allow sound only after a lift
window.addEventListener("pointerup", lift); window.addEventListener("pointercancel", lift);
const DIR: Record<string, [number, number]> = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] };
window.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (!$("settings").hidden) { if (e.key === "Escape") closeSettings(); return; }
  const k = e.key.toLowerCase(), onButton = (e.target as HTMLElement | null)?.tagName === "BUTTON";
  if (k === "m") return mute();
  if (k === "p" || k === "escape") { if (paused) resume(); else if (mode === "won" || (mode === "crown" && crown!.dead)) home(); else pause(); return; }
  if (mode === "title" && +k >= 1 && +k <= open() + 1) { sound("wake"); return start(+k - 1); }
  if ((k === " " || k === "enter") && !onButton) { e.preventDefault(); if (e.repeat) return; if (mode === "won") { if (clock > 1) next(); } else press(); }
  if (k === "h" && mode === "title") { sound("wake"); return learn(); }
  if (DIR[k]) { e.preventDefault(); if (mode === "title" && !e.repeat) press(); held.add(k); target = null; }
});
window.addEventListener("keyup", e => held.delete(e.key.toLowerCase()));
window.addEventListener("blur", () => { if (act instanceof Escape && act.den?.real) return; held.clear(); pause(); }); // he takes the keyboard with him, and gives it back
window.addEventListener("pagehide", () => act?.end());
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
function mute() { status.textContent = toggleSound() ? "Sound on" : "Sound off"; }

/** The settings stand still in front of everything. A fight waits behind them. */
let waiting = false;
function openSettings() {
  waiting = paused; pause(); if (paused) $("paused").hidden = true;
  $("settings").hidden = false; showSettings(); $("settled").focus();
}
function closeSettings() { $("settings").hidden = true; if (paused) { if (waiting) { buttons(); $("resume").focus(); } else resume(); } }
function showSettings() {
  for (const k of ["music", "effects", "shake"] as const) { const n = Math.round(settings[k] * 100), i = $<HTMLInputElement>(k); i.value = String(n); i.style.setProperty("--v", `${n}%`); $(`${k}-now`).textContent = String(n); }
  for (const i of [0, 1, 2]) $<HTMLInputElement>(`hard${i}`).checked = settings.hard === i;
  $("later").hidden = mode === "title" || settings.hard === fight.hard; $("restart").hidden = mode === "title"; $("full").textContent = document.fullscreenElement ? "Leave full screen" : "Full screen";
}
for (const k of ["music", "effects", "shake"] as const) {
  $(k).addEventListener("input", () => { set({ [k]: +$<HTMLInputElement>(k).value / 100 }); volumes(); showSettings(); if (k === "shake") bump(0.5); });
  $(k).addEventListener("change", () => { if (k === "effects") sound("boom"); });
}
for (const i of [0, 1, 2]) $(`hard${i}`).addEventListener("change", () => { set({ hard: i }); if (mode === "title") home(); showSettings(); sound("pick"); });
document.addEventListener("fullscreenchange", () => { if (!$("settings").hidden) showSettings(); });
function full() { if (document.fullscreenElement) void document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => { status.textContent = "This browser does not allow full screen here."; }); }
function restart() { if (mode === "crown") { paused = false; next(); } else if (lesson) learn(); else start(fight.index); }
const click = (id: string, f: () => void) => $(id).addEventListener("click", () => { sound("press"); $(id).blur(); f(); });
click("settle", openSettings); click("settle2", openSettings); click("settled", closeSettings); click("full", full); click("restart", () => { $("settings").hidden = true; restart(); });
click("pause", () => paused ? resume() : pause()); click("resume", resume); click("retry", restart); click("clocks", home);
click("learn", () => lesson ? home() : learn()); click("fewer", () => start(fight.index)); click("next", next); click("save", save);

function save() {
  if (saving) return;
  saving = true;
  const pic = document.createElement("canvas"), name = `kill-the-clock-${fight.level.name.toLowerCase().replace(" ", "-")}.png`, done = (s: string) => { saving = false; $("save").textContent = s; setTimeout(() => { $("save").textContent = "Save picture"; }, 1800); };
  pic.width = pic.height = PIC; portrait(pic.getContext("2d") as Ctx, fight);
  pic.toBlob(async blob => {
    if (!blob) return done("Couldn't save");
    const file = new File([blob], name, { type: "image/png" });
    if (touch && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return done("Shared"); } catch (e) { if ((e as Error).name === "AbortError") return done("Save picture"); }
    }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); done("Saved");
  }, "image/png");
}

/** `reach` is how far one tick may go: nearer than that, you slow down. */
function steer(px = fight.here[0], py = fight.here[1], reach = 7.2): [number, number] {
  let x = 0, y = 0;
  for (const k of held) { const d = DIR[k]; if (d) { x += d[0]; y += d[1]; } }
  if (x || y || !target) return [x, y];
  const dx = target.x - px, dy = target.y - py, d = Math.hypot(dx, dy);
  return d < 1 ? [0, 0] : [dx / Math.max(d, reach), dy / Math.max(d, reach)];
}
const bump = (n: number) => { shake = Math.min(1, Math.max(shake, n)); };

/** Sparks and sound for whatever happened between two moments, in play or in the replay. */
function show(from: number, to: number, back = false) {
  const { x: cx, y: cy, ghost } = fight.level;
  if (ghost && from < ghost.gone && to >= ghost.gone) { fx.burst(ghost.x, ghost.y, 50, ["#b98cff", "#fff"], 420); sound("boom"); }
  fight.everyone.forEach((s, i) => {
    const me = s === fight.me, color = me ? "#fff" : hue(i), within = (t: number) => t > from && t <= to;
    for (const shot of s.shots) {
      if (shot.t > to) { if (s.back) continue; break; }
      if (!within(back && shot.back ? shot.t : shot.hit)) continue; // backwards, a shot lands at its earliest moment
      const far = Math.hypot(shot.y - cy, shot.x - cx), a = Math.atan2(shot.y - cy, shot.x - cx), x = cx + Math.cos(a) * 80, y = cy + Math.sin(a) * 80;
      if (shot.kind === "storm") { if (!me) slam(); continue; }
      if (shot.kind === "rocket" || shot.kind === "drop") { const big = shot.kind === "rocket"; fx.ring(cx, cy, big ? 230 : 170, "#ff9d2e"); fx.burst(x, y, big ? 40 : 22, ["#fff", "#ffd45e", "#ff9d2e"], 420); if (me) fx.pop(x, y, big ? "Boom!" : "Avenged!"); bump(me ? 0.7 : 0.18); hurt = 1; sound("boom"); }
      else { fx.burst(x, y, me ? 3 : 1, color, 220); if (me) { hurt = Math.min(0.6, hurt + 0.3); sound("hit", Math.max(0, 1 - (far - 115) / 300)); } }
    }
    for (const p of s.picks) if (within(p.t)) { const o = fight.level.orbs[p.orb]!; fx.ring(o.x, o.y, 90, color); fx.burst(o.x, o.y, 18, color, 260); if (me) { fx.pop(o.x, o.y, fight.past.some(q => q.picks.some(r => r.orb === p.orb)) ? "Shared with yourself!" : POP[o.kind]); sound("pick"); } }
    for (const k of s.claims) if (within(k.t)) { const q = fight.past[k.from]!; fx.burst(q.x.at(-1)!, q.y.at(-1)!, 14, hue(k.from), 240); }
    for (const h of s.shields) if (within(h.broke)) { const k = Math.round(h.broke * HZ); fx.ring(s.x[k]!, s.y[k]!, 130, "#7cc4ff"); fx.burst(s.x[k]!, s.y[k]!, 24, "#7cc4ff", 320); if (me) { fx.pop(s.x[k]!, s.y[k]!, "Saved!"); bump(0.4); sound("guard"); } }
  });
  for (let s = LOOP - 5; s < LOOP; s++) if (from < s && to >= s) sound("tick");
  const part = (hp: number) => Math.floor(hp / fight.level.hp * 3), hp = fight.hp(to); if (!back && part(hp) < part(hpSeen)) voice(fight.index, "hurt"); hpSeen = hp; // it cries out as each third goes
  if (back) { const step = Math.floor(from / STEP); if (step < Math.floor(to / STEP)) yalp(step, fight.index); return; }
  const step = Math.floor((to + 0.05) / STEP);
  if (step > stepSeen) { stepSeen = step; play(step, step * STEP - to + 0.05, fight.everyone.length, fight.index); }
}
/** The whole wall lands on the clock at once. */
function slam() { const { x, y } = fight.level; for (let i = 0; i < 3; i++) fx.ring(x, y, 520 - i * 110, i ? "#ffd45e" : "#ffffff", 0.7, i * 0.09); fx.burst(x, y, 90, ["#ffd45e", "#fff", "#ff9d2e"], 820, { life: 0.9, size: 9 }); bump(1); hurt = 1; sound("slam"); }
/** The scene that belongs to this clock when it is nearly beaten. Without 3D, or for the others, it is the wall of bullets. */
function scene(): Act | null {
  if (!stage) return null; const i = fight.index, name = LEVELS[i]!.name, again = seen.has(name);
  if (i === 1) act = new Hole(fight, fx, bump);
  else if (i === 2) act = new Cinema(fight, fx, bump);
  else if (i === 4 && fight.past.length > 1) act = new Mutiny(fight, fx, bump, again); else return null;
  seen.add(name); return act;
}
function smash() {
  const k = LOOKS[fight.index]!, { x: cx, y: cy } = fight.level;
  for (let i = 0; i < 4; i++) fx.ring(cx, cy, 620 - i * 120, i % 2 ? "#ffd45e" : "#ffffff", 0.8, i * 0.1);
  fx.burst(cx, cy, 34, [k.body, "#ffd45e", "#fff"], 620, { shape: "gear", life: 2.4, size: 17 });
  fx.burst(cx, cy, 90, fight.everyone.map((_, i) => hue(i)), 760, { shape: "strip", life: 2.6, size: 9 });
  fx.burst(cx, cy, 60, ["#fff", "#ffd45e", "#ff9d2e"], 900, { life: 0.8, size: 13 });
  for (const b of fight.level.bullets) if (b.t0 <= fight.t && b.t1 >= fight.t) { const [x, y] = place(b, fight.t); fx.burst(x, y, 3, "#ffd45e", 130, { life: 0.7 }); }
  bump(1); sound("won"); if (clock < 1) voice(fight.index, "die");
}

function end(r: "died" | "time" | "won", x = fight.here[0], y = fight.here[1]) {
  const n = fight.lives;
  clock = 0; if (!lesson) keep(fight.me);
  if (r === "won") {
    mode = "finish"; if (stage) ending = new Home(fight.level, fight.t, fight.index, fx, bump); sound("crack"); starsShown = 0; record = !lesson && (!best[fight.index] || n < best[fight.index]!);
    if (record) { best[fight.index] = n; try { localStorage.setItem(BEST[fight.hard]!, JSON.stringify(best)); } catch { /* storage may be off */ } }
    status.textContent = `${fight.level.name} beaten with ${n} of you.`; return;
  }
  mode = "dead"; ended = r; status.textContent = `Time rewinds. There are now ${fight.everyone.length + 1} of you.`; if (lesson) relearn(r);
  if (r === "time") { sound("bell"); fx.burst(x, y, 50, ["#ffd45e", "#fff"], 380); return; }
  if (fight.paradox) { killedBy = null; sound("paradox"); bump(1); for (let i = 0; i < 4; i++) fx.ring(x, y, 460 - i * 90, i % 2 ? "#5ce1e6" : "#fff", 0.7, i * 0.06); fx.burst(x, y, 90, ["#fff", "#5ce1e6", "#b69cff"], 640, { life: 0.8 }); return; }
  killedBy = killer(fight.level, x, y, fight.t); sound("died"); bump(0.9); fx.ring(x, y, 150, "#ffffff"); fx.burst(x, y, 30, ["#fff", hue(n - 1)], 420);
  try { navigator.vibrate?.(60); } catch { /* not supported */ }
}

function update(dt: number) {
  if (paused) return;
  if (rubble && mode === "won") { rubble.update(dt, fight.here[0] - MID, fight.here[1] - MID, 30); if (rubble.age > SWEPT) rubble = null; }
  if (countdown > 0) { countdown -= dt; fx.update(dt); hurt = Math.max(0, hurt - dt * 7); shake = Math.max(0, shake - dt * 2.2); return; }
  clock += dt; hurt = Math.max(0, hurt - dt * 7); shake = Math.max(0, shake - dt * 2.2);
  fx.update(dt, mode === "won" ? 420 : 0);
  // The first rewind is slow because it teaches the game. Later ones get out of the way.
  const deadFor = taught ? 0.45 : 0.9, rewindFor = taught ? 0.35 + fight.t * 0.02 : 1.2;
  if (mode === "play") {
    owed += dt;
    while (owed >= 1 / HZ && mode === "play") {
      owed -= 1 / HZ;
      const from = fight.t, back = fight.dir < 0, r = (lesson?.before(), fight.step(...steer()));
      if (back) { show(fight.t, from, true); if (fight.dir > 0) { countdown = 0.9; sound("bell"); bump(0.6); fx.ring(...fight.here, 320, "#fff", 0.6); fx.pop(...fight.here, "One life, three of you!"); stepSeen = Math.floor(fight.t / STEP); break; } }
      else show(from, fight.t);
      if (lesson && r === "on") {
        const now = lesson.after(); if (fight.t < from) stepSeen = Math.floor(fight.t / STEP); // it started over, and so does the music
        if (now === "step") { sound("pick"); fx.ring(...fight.here, 120, "#ffd45e"); tell(); }
        if (now === "late") { mode = "dead"; clock = 0; ended = "died"; killedBy = null; sound("died"); relearn("died"); break; }
      }
      if (landing && fight.t > 0.4) { landing = false; if (stage) { bump(0.7); sound("slam"); fx.ring(fight.level.x, fight.level.y, 380, "#ffffff", 0.6); fx.burst(fight.level.x, fight.level.y, 40, [LOOKS[fight.index]!.line, "#fff"], 520, { life: 0.6, size: 8 }); } }
      if (r === "won" && fight.index === TWINS - 1 && stage) { mode = "act"; clock = 0; owed = 0; act = new Escape(fight, fx, bump, stage); }
      else if (r !== "on") end(r);
      else if (fight.rescue !== null) { // his bullet is yours now
        if (stage) { mode = "act"; clock = 0; owed = 0; act = new Save(fight, fx, bump, seen.has("save")); seen.add("save"); }
        else { const s = fight.past[fight.rescue]!, all = new Futures(fight.level, s.x.at(-1)!, s.y.at(-1)!, fight.tick); while (!all.done) all.step(); fight.extend(all.path); fx.pop(...fight.here, "You saved yourself!"); sound("paradox"); bump(1); }
      }
      else if (fight.turning) { mode = "turn"; clock = 0; owed = 0; sound("wrench"); voice(3, "scream", 0.9); bump(0.7); }
      else if (fight.opening) { if (stage) { mode = "act"; clock = 0; owed = 0; act = new Floor(fight, fx, bump); } else { fight.open(); slam(); } }
      else if (fight.brink && scene()) { mode = "act"; clock = 0; owed = 0; }
      else if (fight.brink) { mode = "wall"; clock = 0; owed = 0; chimed = 0; wall = new Wall(fight.level, ...fight.here); voice(fight.index, "scream"); bump(0.8); }
    }
    view = mode === "play" ? Math.max(0, fight.t + fight.dir * (owed - 1 / HZ)) : fight.t; // drawn between ticks, so fast screens stay smooth
  } else if (mode === "wall") {
    const w = wall!, now = w.update(dt, ...steer(w.x, w.y, DASH * dt)), l = fight.level;
    if (now === "dash") sound("hush");
    if (w.caught > chimed) { // the more you smash, the higher it rings
      const more = w.caught - chimed; chimed = w.caught; bump(Math.min(0.35, more / 120)); sound("smash", w.share); fx.burst(w.x, w.y, Math.min(6, 1 + more / 8), ["#ffd45e", "#fff"], 420, { life: 0.35 });
    }
    if (now === "wind") { sound("gather"); fx.ring(w.x, w.y, 260, "#ffd45e", 0.5); }
    if (now === "fly") { sound("whoosh"); bump(0.4); }
    if (now === "impact") { fight.throw(w.part); hurt = 1; bump(1); sound("impact", w.share); voice(fight.index, "die", 1.15); }
    if (w.phase === "impact") {
      const a = w.clock, b = a - dt; if (b < STOP && a >= STOP) { for (let i = 0; i < 6; i++) fx.ring(l.x, l.y, 760 - i * 110, i % 2 ? "#ffd45e" : "#ffffff", 0.9, i * 0.07); fx.burst(l.x, l.y, 160, ["#ffd45e", "#fff", "#ff9d2e"], 1100, { life: 1.1, size: 11 }); fx.burst(l.x, l.y, 30, [LOOKS[fight.index]!.body, "#fff"], 700, { shape: "gear", life: 1.6, size: 15 }); }
      for (const t of [0.35, 0.62, 0.85]) if (b < t && a >= t) { bump(0.7 - t * 0.4); hurt = 0.8; fx.ring(l.x, l.y, 420, "#ff9d2e"); }
    }
    if (now === "over") { wall = null; mode = "play"; clock = 9; countdown = 1; if (touch) target = null; }
  } else if (mode === "act") {
    const a = act!; a.update(dt, steer);
    if (a.lost) { quiet(); act = null; fight.fall(); end("died", a.x, a.y); }
    else if (a.over) { a.end(); act = null; if (a instanceof Wreck) { rubble = a.rubble; rubble.age = 0; mode = "won"; clock = 0; sound("won"); buttons(); return; } if (fight.won) { mode = "play"; end("won"); return; } if (a instanceof Floor) { fight.open(a.part); slam(); } else if (a.part) { fight.throw(a.part); slam(); } mode = "play"; clock = 9; countdown = 1; if (touch) target = null; }
  } else if (mode === "turn") { if (clock > TWIRL) { fight.turn(); mode = "play"; clock = 9; if (touch) target = null; } }
  else if (mode === "bite") { bite!.update(dt); if (bite!.over) start(fight.index); }
  else if (mode === "twist") {
    if (clock - dt < 1.5 && clock >= 1.5) { fx.clear(); sound("low"); }
    if (clock > TWIST) start(TWINS);
  } else if (mode === "crown") {
    const k = crown!, step = Math.floor(k.t / STEP), did = k.update(dt, target, (["arrowright", "d", "arrowdown", "s"].some(x => held.has(x)) ? 1 : 0) - (["arrowleft", "a", "arrowup", "w"].some(x => held.has(x)) ? 1 : 0));
    if (did === "died") { bump(1); sound("won"); for (let i = 0; i < 4; i++) fx.ring(MID, MID, 640 - i * 120, i % 2 ? "#ffd45e" : "#ffffff", 0.8, i * 0.1); fx.burst(MID, MID, 40, ["#fff", "#ffd45e"], 620, { shape: "gear", life: 2.4, size: 17 }); fx.burst(MID, MID, 120, ["#fff", "#ff9d2e"], 900, { life: 1, size: 12 }); crowned = true; keepAims(k.aims); meet(); for (const b of bests) b[YOU] = 0; try { localStorage.setItem(CROWNED, "1"); bests.forEach((b, i) => { if (b.some(Boolean)) localStorage.setItem(BEST[i]!, JSON.stringify(b)); }); } catch { /* storage may be off */ } status.textContent = "You died. Good."; }
    if (!k.dead && step > stepSeen) { stepSeen = step; play(step, 0.03, 1 + Math.ceil(Math.log2(1 + k.here)), 5); }
  } else if (mode === "dead" && clock > deadFor) { mode = "rewind"; clock = 0; fx.clear(); sound("rewind", rewindFor); }
  else if (mode === "rewind") {
    const k = Math.min(1, clock / rewindFor);
    view = fight.t * (1 - k * k * (3 - 2 * k));
    if (k === 1) { if (lesson) { lesson.rewound(); tell(); } else fight.again(); taught = true; if (touch) target = null; begin(); }
  } else if (mode === "finish") {
    const slow = SLOW * 4;
    view = Math.max(0, fight.t - SLOW + Math.min(SLOW, clock / 4));
    ending?.update(dt);
    if (ending ? ending.over : clock > slow + 0.3) { ending = null; if (stage && fight.index === LAST) { mode = "act"; clock = 0; view = fight.t; act = new Wreck(fight, fx, bump); smash(); return; } if (stage) { rubble = new Rubble(1800, fight.level.x - MID, fight.level.y - MID); } mode = "won"; clock = 0; view = fight.t; smash(); buttons(); }
  } else if (mode === "won") {
    if (looming() && clock > 2.6) { mode = "twist"; clock = 0; buttons(); return; }
    const got = earned(fight.index, fight.lives), due = Math.min(got, Math.floor((clock - 0.5) / 0.35) + 1);
    if (!lesson && due > starsShown) { starsShown = due; bump(0.35); sound("star", due); }
    // After the bang, the winning loop plays again behind the score.
    const wait = stage ? 3.6 : 2.6, before = view, loop = fight.t + wait, t = (clock - wait) % loop;
    if (clock < wait) return;
    if (t < before) { stepSeen = -1; hpSeen = fight.level.hp; if (t < fight.t) { show(0, t); view = t; } }
    else if (t < fight.t) { show(before, t); view = t; }
    else if (before < fight.t) { show(before, fight.t); view = loop; smash(); }
  }
}

function gears(w: number, h: number, color: string, t: number) {
  for (const [x, y, r, dir] of [[0, h * 0.12, 150, 1], [w, h * 0.9, 190, -1], [w * 0.97, h * 0.08, 90, 1], [w * 0.04, h * 0.95, 110, -1]] as const) {
    c.save(); c.translate(x, y); c.rotate(t * 0.12 * dir); c.fillStyle = color;
    for (let i = 0; i < 10; i++) { c.rotate(Math.PI / 5); c.fillRect(-r * 0.13, -r * 1.16, r * 0.26, r * 0.4); }
    c.beginPath(); c.arc(0, 0, r, 0, 7); c.arc(0, 0, r * 0.45, 0, 7, true); c.fill(); c.restore();
  }
}
function paint(now: number, dt: number) {
  const d = canvas.width / innerWidth, look = LOOKS[fight.index]!, i = fight.index, n = fight.everyone.length, used = fight.lives, gone = mode === "won" && view >= fight.t;
  const deep = stage, on = (x: number, y: number): [number, number] => { if (!deep) return [x, y]; const [px, py] = deep.project(x, y); return [(px - ox) / scale, (py - oy) / scale]; };
  c.setTransform(d, 0, 0, d, 0, 0); 
  if (deep) c.clearRect(0, 0, innerWidth, innerHeight);
  else { c.fillStyle = look.back; c.fillRect(0, 0, innerWidth, innerHeight); } if (!deep) gears(innerWidth, innerHeight, look.arena, calm ? 0 : now / 1000);
  c.setTransform(d * scale, 0, 0, d * scale, d * ox, d * oy);
  if (mode === "crown") {
    if (deep) { deep.render(fight, { look: { t: crown!.t, hurt: 0, shake: shake * settings.shake, dead: false, rewinding: false, calm, fx }, dt: paused ? 0 : dt, mode, clock, wall, crown, crowned, hover: mouse }); crown!.say(c, on); }
    else { c.save(); if (!calm) c.translate(Math.sin(now / 11) * shake * settings.shake * 12, Math.cos(now / 13) * shake * settings.shake * 12); crown!.draw(c, calm); c.restore(); }
    if (countdown > 0) words(c, String(Math.ceil(countdown * 2)), [], 250, 130);
    if (paused) { c.fillStyle = "rgba(10,5,20,.6)"; c.beginPath(); c.roundRect(0, 0, SIZE, SIZE, 28); c.fill(); }
    return;
  }
  const twist = mode === "twist", m = fight.me;
  const rough = shake * settings.shake, scene: Scene = { wall: wall ? { dx: wall.x - fight.here[0], dy: wall.y - fight.here[1] } : act ? { dx: act.x - fight.here[0], dy: act.y - fight.here[1] } : undefined, alone: twist, t: twist ? Math.max(0, fight.t - Math.max(0, clock - 1.5) * 5) : act?.when ?? Math.min(view, fight.t), hurt, shake: rough, dead: mode === "dead", rewinding: mode === "rewind" || (twist && clock > 1.5), calm, title: mode === "title", gone, fx, killer: killedBy, crack: mode === "finish" && !ending ? Math.min(1, clock / 1.4) : 0 };
  if (deep) { deep.render(fight, { look: scene, dt: paused ? 0 : dt, mode, clock, wall, crown, crowned, bite, home: ending, rubble, act, hover: mouse }); fx.words(c, on); } else draw(c, fight, scene);
  if (act) act.say(c, on);
  if (wall) { if (deep) wall.say(c); else wall.draw(c, calm); }
  if (twist) { // it comes back, and it is not alone
    const k = Math.min(1, Math.max(0, (clock - 3.2) / 0.9)), apart = k * k * (3 - 2 * k) * 170, up = Math.min(1, Math.max(0, clock - 1.5) * 2);
    if (up) { if (!deep) { c.globalAlpha = up * 0.45; boss(c, 6, MID - apart, MID, 1, 0, fight.t, 0); c.globalAlpha = up; boss(c, 6, MID + apart, MID, 1, 1, 0, 0); c.globalAlpha = 1; } words(c, "You killed me. Good.", clock > 3.2 ? ["One more of me is coming."] : [], 150, 70); }
    else words(c, "Time is dead", ["No, really. You did it."], 122, 84);
    return;
  }
  if (mode === "bite") return;
  if (mode === "title") { const b = best.slice(0, shown()); title(c, b, b.map((n, i) => earned(i, n)), open(), calm ? 6 : clock, crowned, !!deep); return; }
  if (wall || act) { if (paused) { c.fillStyle = "rgba(10,5,20,.6)"; c.beginPath(); c.roundRect(0, 0, SIZE, SIZE, 28); c.fill(); } if (countdown > 0) words(c, String(Math.ceil(countdown * 2)), [], 250, 130); return; }
  c.textAlign = "left"; c.lineJoin = "round"; c.strokeStyle = INK; c.lineWidth = 9; c.fillStyle = "#fff"; c.font = '40px "Lilita One", sans-serif'; const count = n === 1 ? "1 of you" : `${n} of you`; c.strokeText(count, 28, 60); c.fillText(count, 28, 60);
  if (mode === "play" && (lesson ? lesson.step === "past" : clock < 2) && !countdown && fight.dir > 0) {
    if (lesson) { /* the card says it all */ }
    else if (n === 1) { const [three] = LEVELS[i]!.stars; words(c, i === YOU ? "You aimed this." : i ? LEVELS[i]!.name : "", i ? [] : ["Move to dodge. You shoot by yourself."], i ? 180 : 100, 76); if (i || beaten(0)) { stars(c, 3, MID - 82, 228, 15, 36); c.textAlign = "left"; c.font = '32px "Lilita One", sans-serif'; c.strokeText(`${three} of you`, MID - 10, 239); c.fillStyle = "#ffd98a"; c.fillText(`${three} of you`, MID - 10, 239); } }
    else words(c, fight.promise >= fight.level.hp ? "Just survive!" : `${n} of you now`, n === 2 ? ["White: what past you will hit."] : [], 170, 56);
    const past = fight.past[0], k = Math.min(Math.round(view * HZ), (past?.x.length ?? 1) - 1);
    if (n === 2 && past && !fight.doomed()) { const [x, y] = on(past.x[k]!, past.y[k]!); c.textAlign = "center"; c.font = '30px "Lilita One", sans-serif'; c.lineWidth = 9; c.strokeText("Past you", x, y - 40); c.fillStyle = hue(0); c.fillText("Past you", x, y - 40); }
  }
  if (lesson && mode === "play") lesson.say(c, on, ox / scale, calm ? 0 : now);
  const doom = mode === "play" && !countdown ? fight.doomed() : null; if (doom && doom.t - view < 4) { const [x, y] = on(doom.x, doom.y); c.textAlign = "center"; c.font = '30px "Lilita One", sans-serif'; c.lineWidth = 9; c.strokeText("Save yourself!", x, y - 62); c.fillStyle = "#ffd45e"; c.fillText("Save yourself!", x, y - 62); }
  if (mode === "turn") words(c, "Backwards!", ["It all comes back. Don't touch your past self."], 150, 92);
  if (mode === "dead" && lesson) words(c, lesson.end[0], [lesson.end[1]], 170, 60);
  else if (mode === "dead") words(c, fight.paradox ? "Paradox!" : ended === "died" ? "You died. Good." : "You survived!", [ended === "died" ? "One more of you is coming." : "All 20 seconds join the army."], 170, 60);
  if (mode === "won" && lesson) words(c, "You are ready", [`It took ${used} of you. Fewer of you means more stars.`], 150, 72);
  else if (mode === "won") {
    words(c, i === YOU ? "You beat yourself" : i === LAST ? "Time is dead" : "Smashed!", [used === 1 ? "You did it alone!" : `It took ${used} of you.${record ? " New best!" : ` Best: ${best[i]}.`}`], 122, 84);
    const pop = 1 + Math.max(0, 0.18 - ((clock - 0.5) % 0.35)) * 2 * (starsShown && clock < 0.5 + starsShown * 0.35 ? 1 : 0); stars(c, starsShown, MID, 226, 27 * pop, 72);
    if (starsShown < 3 && clock > 1.6) { c.textAlign = "center"; c.font = '28px "Lilita One", sans-serif'; const s = `${LEVELS[i]!.stars[starsShown === 2 ? 0 : 1]} of you for ${starsShown + 1} stars`; c.strokeText(s, MID, 290); c.fillStyle = "#ffd98a"; c.fillText(s, MID, 290); }
  }
  if (countdown > 0) words(c, String(Math.ceil(countdown * 2)), [], 250, 130);
  if (paused) { c.fillStyle = "rgba(10,5,20,.6)"; c.beginPath(); c.roundRect(0, 0, SIZE, SIZE, 28); c.fill(); }
}

function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  update(dt); paint(now, dt); const tag = wall ? wall.phase : act ? `act ${act.phase}` : mode; if (status.dataset && status.dataset.mode !== tag) status.dataset.mode = tag; // lets a test see where the game is
  requestAnimationFrame(frame);
}
home(); void document.fonts?.load('40px "Lilita One"'); requestAnimationFrame(frame);
