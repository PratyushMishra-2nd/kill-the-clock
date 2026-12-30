import { PICK_Y, draw, hue, pickX, stars, title, words, type Ctx } from "./draw.ts";
import { INK, LOOKS } from "./boss.ts";
import { Fx } from "./fx.ts";
import { PIC, portrait } from "./portrait.ts";
import { Fight, HZ, LEVELS, LOOP, MID, SIZE, killer, place, type Bullet, type Hand, type OrbKind } from "./sim.ts";
import { STEP, play, sound, toggleSound } from "./sound.ts";

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const canvas = document.querySelector("canvas")!, c = canvas.getContext("2d") as Ctx, status = $("status");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, fx = new Fx(), LAST = LEVELS.length - 1;
const POP: Record<OrbKind, string> = { triple: "Triple shot!", shield: "Shield!", rocket: "Rocket!" };
const SLOW = 0.35; // seconds of the fight shown in slow motion at the end
type Mode = "title" | "play" | "dead" | "rewind" | "finish" | "won";
let mode: Mode = "title", fight = new Fight(0), clock = 0, view = 0, hurt = 0, shake = 0, owed = 0, last = 0, ended: "died" | "time" = "died", hpSeen = 0, stepSeen = -1, record = false;
let paused = false, countdown = 0, killedBy: Bullet | Hand | null = null, starsShown = 0, taught = false, saving = false;
let best: number[] = LEVELS.map(() => 0);
try { const b = JSON.parse(localStorage.getItem("kill-the-clock") ?? "[]"); if (Array.isArray(b)) best = best.map((_, i) => Number(b[i]) || 0); } catch { /* storage may be off */ }
const open = () => { const i = best.indexOf(0); return i < 0 ? LAST : i; };
const earned = (i: number, n: number) => !n ? 0 : n <= LEVELS[i]!.stars[0] ? 3 : n <= LEVELS[i]!.stars[1] ? 2 : 1;
let scale = 1, ox = 0, oy = 0;
const held = new Set<string>();
let target: { x: number; y: number } | null = null, finger: { id: number; x: number; y: number } | null = null, touch = false;

function resize() {
  const d = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
  canvas.width = w * d; canvas.height = h * d;
  scale = Math.min((w - 16) / SIZE, (h - 16) / SIZE); ox = (w - SIZE * scale) / 2; oy = (h - SIZE * scale) / 2;
}
window.addEventListener("resize", resize); resize();

/** Shows only the buttons that make sense right now. */
function buttons() {
  $("corner").hidden = mode === "title"; $("paused").hidden = !paused; $("after").hidden = mode !== "won";
  if (mode === "won") $("next").textContent = fight.index === LAST ? "All clocks" : `Next: ${LEVELS[fight.index + 1]!.name}`;
}
function begin() { mode = "play"; clock = 0; owed = 0; view = 0; hpSeen = fight.level.hp; stepSeen = -1; killedBy = null; fx.clear(); buttons(); }
function start(level: number) { fight = new Fight(level); hurt = shake = 0; target = null; paused = false; countdown = 0; begin(); }
function home() { mode = "title"; clock = 0; paused = false; countdown = 0; fight = new Fight(open()); view = 0; hurt = shake = 0; fx.clear(); buttons(); }
function pause() { if (paused || (mode !== "play" && mode !== "dead" && mode !== "rewind")) return; paused = true; countdown = 0; held.clear(); finger = null; buttons(); $("resume").focus(); }
function resume() { if (!paused) return; paused = false; countdown = 1.5; if (touch) target = null; buttons(); }
function next() { if (fight.index === LAST) home(); else start(fight.index + 1); }
function press(p?: { x: number; y: number }) { // on the canvas, or Space and Enter
  sound("wake");
  if (mode === "title") {
    const i = p && Math.abs(p.y - PICK_Y) < 80 ? LEVELS.findIndex((_, i) => Math.abs(p.x - pickX(i)) < 58) : -1;
    if (i < 0) start(open()); else if (i <= open()) start(i);
  } else if (paused) resume();
}

const at = (e: PointerEvent) => ({ x: (e.clientX - ox) / scale, y: (e.clientY - oy) / scale });
canvas.addEventListener("pointerdown", e => {
  const p = at(e), playing = mode === "play" && !paused; touch = e.pointerType !== "mouse"; press(p);
  if (!touch) { if (playing) target = p; } // the click that starts the fight must not steer into the clock
  else if (!finger) finger = { id: e.pointerId, ...p };
});
window.addEventListener("pointermove", e => {
  if (e.pointerType === "mouse") { target = at(e); return; }
  if (!finger || e.pointerId !== finger.id) return;
  // Drag from anywhere, so the thumb never hides you.
  const p = at(e), m = fight.me, from = target ?? { x: m.x.at(-1)!, y: m.y.at(-1)! }, keep = (n: number) => Math.min(SIZE, Math.max(0, n));
  target = { x: keep(from.x + (p.x - finger.x) * 1.4), y: keep(from.y + (p.y - finger.y) * 1.4) };
  finger.x = p.x; finger.y = p.y;
});
const lift = (e: PointerEvent) => { if (finger?.id === e.pointerId) finger = null; sound("wake"); }; // phones allow sound only after a lift
window.addEventListener("pointerup", lift); window.addEventListener("pointercancel", lift);
const DIR: Record<string, [number, number]> = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] };
window.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(), onButton = (e.target as HTMLElement | null)?.tagName === "BUTTON";
  if (k === "m") return mute();
  if (k === "p" || k === "escape") { if (paused) resume(); else if (mode === "won") home(); else pause(); return; }
  if (mode === "title" && +k >= 1 && +k <= open() + 1) { sound("wake"); return start(+k - 1); }
  if ((k === " " || k === "enter") && !onButton) { e.preventDefault(); if (e.repeat) return; if (mode === "won") { if (clock > 1) next(); } else press(); }
  if (DIR[k]) { e.preventDefault(); if (mode === "title" && !e.repeat) press(); held.add(k); target = null; }
});
window.addEventListener("keyup", e => held.delete(e.key.toLowerCase()));
window.addEventListener("blur", () => { held.clear(); pause(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
function mute() { const on = toggleSound(); $("sound").textContent = on ? "Sound on" : "Sound off"; }
const click = (id: string, f: () => void) => $(id).addEventListener("click", () => { sound("wake"); $(id).blur(); f(); });
click("sound", mute); click("pause", () => paused ? resume() : pause()); click("resume", resume); click("retry", () => start(fight.index)); click("clocks", home);
click("fewer", () => start(fight.index)); click("next", next); click("save", save);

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

function steer(): [number, number] {
  let x = 0, y = 0;
  for (const k of held) { const d = DIR[k]; if (d) { x += d[0]; y += d[1]; } }
  if (x || y || !target) return [x, y];
  const dx = target.x - fight.me.x.at(-1)!, dy = target.y - fight.me.y.at(-1)!, d = Math.hypot(dx, dy);
  return d < 1 ? [0, 0] : [dx / Math.max(d, 7.2), dy / Math.max(d, 7.2)];
}
const bump = (n: number) => { shake = Math.min(1, Math.max(shake, n)); };

/** Sparks and sound for whatever happened between two moments, in play or in the replay. */
function show(from: number, to: number) {
  fight.everyone.forEach((s, i) => {
    const me = s === fight.me, color = me ? "#fff" : hue(i), within = (t: number) => t > from && t <= to;
    for (const shot of s.shots) {
      if (shot.t > to) break;
      if (!within(shot.hit)) continue;
      const far = Math.hypot(shot.y - MID, shot.x - MID), a = Math.atan2(shot.y - MID, shot.x - MID), x = MID + Math.cos(a) * 80, y = MID + Math.sin(a) * 80;
      if (shot.kind === "rocket" || shot.kind === "drop") { const big = shot.kind === "rocket"; fx.burst(x, y, big ? 40 : 22, ["#fff", "#ffd45e", "#ff9d2e"], 420); if (me) fx.pop(x, y, big ? "Boom!" : "Avenged!"); bump(me ? 0.7 : 0.18); hurt = 1; sound("boom"); }
      else { fx.burst(x, y, me ? 3 : 1, color, 220); if (me) { hurt = Math.min(0.6, hurt + 0.3); sound("hit", Math.max(0, 1 - (far - 115) / 300)); } }
    }
    for (const p of s.picks) if (within(p.t)) { const o = fight.level.orbs[p.orb]!; fx.burst(o.x, o.y, 18, color, 260); if (me) { fx.pop(o.x, o.y, fight.past.some(q => q.picks.some(r => r.orb === p.orb)) ? "Shared with yourself!" : POP[o.kind]); sound("pick"); } }
    for (const k of s.claims) if (within(k.t)) { const q = fight.past[k.from]!; fx.burst(q.x.at(-1)!, q.y.at(-1)!, 14, hue(k.from), 240); if (me) sound("pick"); }
    for (const h of s.shields) if (within(h.broke)) { const k = Math.round(h.broke * HZ); fx.burst(s.x[k]!, s.y[k]!, 24, "#7cc4ff", 320); if (me) { fx.pop(s.x[k]!, s.y[k]!, "Saved!"); bump(0.4); sound("guard"); } }
  });
  for (let s = LOOP - 5; s < LOOP; s++) if (from < s && to >= s) sound("tick");
  hpSeen = fight.hp(to);
  const step = Math.floor((to + 0.05) / STEP);
  if (step > stepSeen) { stepSeen = step; play(step, step * STEP - to + 0.05, fight.everyone.length, fight.index); }
}
function smash() {
  const k = LOOKS[fight.index]!;
  fx.burst(MID, MID, 34, [k.body, "#ffd45e", "#fff"], 620, { shape: "gear", life: 2.4, size: 17 });
  fx.burst(MID, MID, 90, fight.everyone.map((_, i) => hue(i)), 760, { shape: "strip", life: 2.6, size: 9 });
  fx.burst(MID, MID, 60, ["#fff", "#ffd45e", "#ff9d2e"], 900, { life: 0.8, size: 13 });
  for (const b of fight.level.bullets) if (b.t0 <= fight.t && b.t1 >= fight.t) { const [x, y] = place(b, fight.t); fx.burst(x, y, 3, "#ffd45e", 130, { life: 0.7 }); }
  bump(1); sound("won");
}

function end(r: "died" | "time" | "won") {
  const n = fight.everyone.length, m = fight.me, x = m.x.at(-1)!, y = m.y.at(-1)!;
  clock = 0;
  if (r === "won") {
    mode = "finish"; sound("crack"); starsShown = 0; record = !best[fight.index] || n < best[fight.index]!;
    if (record) { best[fight.index] = n; try { localStorage.setItem("kill-the-clock", JSON.stringify(best)); } catch { /* storage may be off */ } }
    status.textContent = `${fight.level.name} beaten with ${n} of you.`; return;
  }
  mode = "dead"; ended = r; status.textContent = `Time rewinds. There are now ${n + 1} of you.`;
  if (r === "time") { sound("bell"); fx.burst(x, y, 50, ["#ffd45e", "#fff"], 380); return; }
  killedBy = killer(fight.level, x, y, fight.t); sound("died"); bump(0.9); fx.burst(x, y, 30, ["#fff", hue(n - 1)], 420);
  try { navigator.vibrate?.(60); } catch { /* not supported */ }
}

function update(dt: number) {
  if (paused) return;
  if (countdown > 0) { const was = Math.ceil(countdown * 2); countdown -= dt; if (Math.ceil(countdown * 2) !== was) sound("tick"); return; }
  clock += dt; hurt = Math.max(0, hurt - dt * 7); shake = Math.max(0, shake - dt * 2.2);
  fx.update(dt, mode === "won" ? 420 : 0);
  // The first rewind is slow because it teaches the game. Later ones get out of the way.
  const deadFor = taught ? 0.45 : 0.9, rewindFor = taught ? 0.35 + fight.t * 0.02 : 1.2;
  if (mode === "play") {
    owed += dt;
    while (owed >= 1 / HZ && mode === "play") {
      owed -= 1 / HZ;
      const from = fight.t, r = fight.step(...steer());
      show(from, fight.t);
      if (r !== "on") end(r);
    }
    view = mode === "play" ? Math.max(0, fight.t - 1 / HZ + owed) : fight.t; // drawn between ticks, so fast screens stay smooth
  } else if (mode === "dead" && clock > deadFor) { mode = "rewind"; clock = 0; fx.clear(); sound("rewind", rewindFor); }
  else if (mode === "rewind") {
    const k = Math.min(1, clock / rewindFor);
    view = fight.t * (1 - k * k * (3 - 2 * k));
    if (k === 1) { fight.again(); taught = true; if (touch) target = null; begin(); }
  } else if (mode === "finish") {
    const slow = SLOW * 4;
    view = Math.max(0, fight.t - SLOW + Math.min(SLOW, clock / 4));
    if (clock > slow + 0.3) { mode = "won"; clock = 0; view = fight.t; smash(); buttons(); }
  } else if (mode === "won") {
    const got = earned(fight.index, fight.everyone.length), due = Math.min(got, Math.floor((clock - 0.5) / 0.35) + 1);
    if (due > starsShown) { starsShown = due; bump(0.35); sound("star", due); }
    // After the bang, the winning loop plays again behind the score.
    const wait = 2.6, before = view, loop = fight.t + wait, t = (clock - wait) % loop;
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
function paint(now: number) {
  const d = canvas.width / innerWidth, look = LOOKS[fight.index]!, i = fight.index, n = fight.everyone.length, gone = mode === "won" && view >= fight.t;
  c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = look.back; c.fillRect(0, 0, innerWidth, innerHeight); gears(innerWidth, innerHeight, look.arena, calm ? 0 : now / 1000);
  c.setTransform(d * scale, 0, 0, d * scale, d * ox, d * oy);
  draw(c, fight, { t: Math.min(view, fight.t), hurt, shake, dead: mode === "dead", rewinding: mode === "rewind", calm, title: mode === "title", gone, fx, killer: killedBy, crack: mode === "finish" ? Math.min(1, clock / 1.4) : 0 });
  if (mode === "title") { title(c, best, best.map((b, i) => earned(i, b)), open(), calm ? 6 : clock); return; }
  c.textAlign = "left"; c.lineJoin = "round"; c.strokeStyle = INK; c.lineWidth = 9; c.fillStyle = "#fff"; c.font = '40px "Lilita One", sans-serif'; const count = n === 1 ? "1 of you" : `${n} of you`; c.strokeText(count, 28, 60); c.fillText(count, 28, 60);
  if (mode === "play" && clock < 2 && !countdown) {
    if (n === 1) { const [three] = LEVELS[i]!.stars; words(c, i ? LEVELS[i]!.name : "", i ? [] : ["Move to dodge. You shoot by yourself."], i ? 180 : 100, 76); if (i || best[0]) { stars(c, 3, MID - 82, 228, 15, 36); c.textAlign = "left"; c.font = '32px "Lilita One", sans-serif'; c.strokeText(`${three} of you`, MID - 10, 239); c.fillStyle = "#ffd98a"; c.fillText(`${three} of you`, MID - 10, 239); } }
    else words(c, fight.promise >= fight.level.hp ? "Just survive!" : `${n} of you now`, n === 2 ? ["White: what past you will hit."] : [], 170, 56);
    const past = fight.past[0], k = Math.min(Math.round(view * HZ), (past?.x.length ?? 1) - 1);
    if (n === 2 && past) { const x = past.x[k]!, y = past.y[k]!; c.textAlign = "center"; c.font = '30px "Lilita One", sans-serif'; c.lineWidth = 9; c.strokeText("Past you", x, y - 40); c.fillStyle = hue(0); c.fillText("Past you", x, y - 40); }
  }
  if (mode === "dead") words(c, ended === "died" ? "You died. Good." : "You survived!", [ended === "died" ? "One more of you is coming." : "All 20 seconds join the army."], 170, 60);
  if (mode === "won") {
    words(c, i === LAST ? "Time is dead" : "Smashed!", [n === 1 ? "You did it alone!" : `It took ${n} of you.${record ? " New best!" : ` Best: ${best[i]}.`}`], 122, 84);
    const pop = 1 + Math.max(0, 0.18 - ((clock - 0.5) % 0.35)) * 2 * (starsShown && clock < 0.5 + starsShown * 0.35 ? 1 : 0); stars(c, starsShown, MID, 226, 27 * pop, 72);
    if (starsShown < 3 && clock > 1.6) { c.textAlign = "center"; c.font = '28px "Lilita One", sans-serif'; const s = `${LEVELS[i]!.stars[starsShown === 2 ? 0 : 1]} of you for ${starsShown + 1} stars`; c.strokeText(s, MID, 290); c.fillStyle = "#ffd98a"; c.fillText(s, MID, 290); }
  }
  if (countdown > 0) words(c, String(Math.ceil(countdown * 2)), [], 250, 130);
  if (paused) { c.fillStyle = "rgba(10,5,20,.6)"; c.beginPath(); c.roundRect(0, 0, SIZE, SIZE, 28); c.fill(); }
}

function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  update(dt); paint(now); requestAnimationFrame(frame);
}
home(); void document.fonts?.load('40px "Lilita One"'); requestAnimationFrame(frame);
