// How each act looks. What happens in it is decided in the act itself.
import * as THREE from "three";
import type { Act } from "../act.ts";
import { INK } from "../boss.ts";
import { hue, type Scene as Look } from "../draw.ts";
import { MID } from "../sim.ts";
import { BODIES, FEED, Hole, OUT } from "../hole.ts";
import { GILD, Save } from "../save.ts";
import { BURN, Cinema, DOTS, HOT, PITCH, SIDE, SWALLOW } from "../cinema.ts";
import { CRUMBLE, OFF, PIECES, Wreck, dots } from "../wreck.ts";
import { DROP, EGG, FEAR, Floor, LONG, RIM, SHORT, WAKE, WIDE } from "../arena.ts";
import { Escape } from "../escape.ts";
import { ALL, BODY, FIST, GIANT, HAND, Mutiny } from "../mutiny.ts";
import { dice } from "../wall.ts";
import type { Pose } from "./clock.ts";
import { HIGH, TAU, V, ease } from "./kit.ts";
import type { Stage } from "./stage.ts";

/** What the camera and the clock should do in this act. */
export interface Direction { from?: ReturnType<typeof V>; to?: ReturnType<typeof V>; speed?: number; pose?: Partial<Pose>; hideClock?: boolean; /** the wall of time around the arena is gone */ bare?: boolean }
export function direct(s: Stage, a: Act, look: Look): Direction {
  const w = s.wide; void look;
  if (a instanceof Mutiny) {
    const pose = { hp: 0.3, scream: a.phase === "quiet" ? 0 : 0.12 };
    if (a.phase === "quiet") return { from: V(0, 700 * w, 760 * w), to: V(0, 0, 0), speed: 2, pose };
    return { from: V(0, 960 * w, 1040 * w), to: V(0, 95, -95), speed: 3, pose };
  }
  if (a instanceof Hole) {
    const b = a.ball, X = b.x - MID, Z = b.y - MID, c = a.clock, bare = a.phase === "feed" ? c > 1.6 : a.phase === "dot" || a.phase === "out";
    const pose = { torn: { x: X, y: b.h - 42, z: Z, k: a.torn }, scream: a.phase === "feed" ? 0.2 + 0.4 * c / FEED : a.phase === "out" ? 0.3 : 0, hp: 0.3, hurt: a.phase === "out" ? 0.6 + Math.sin(c * 40) * 0.4 : 0 };
    if (a.phase === "offer") return { from: V(X * 0.5, 430 * w, Z * 0.7 + 560 * w), to: V(X * 0.55, 10, Z * 0.7 - 20), speed: 3, pose };
    if (a.phase === "throw") return { speed: 3, pose };
    if (a.phase === "feed") { const u = -0.5 + c * 0.13; return { from: V(Math.sin(u) * 1000 * w, (760 - c * 40) * w, Math.cos(u) * 1000 * w), to: V(X * 0.35, 30, Z * 0.35), speed: 2, pose, bare }; }
    if (a.phase === "dot") return { from: V(X * 1.1, 250 * w, Z + 460 * w), to: V(X, 90, Z), speed: 2.2, pose, bare };
    return { from: V(X * -0.5, 520 * w, 900 * w), to: V(0, 40, 0), speed: 4, pose, bare };
  }
  if (a instanceof Cinema) { // he sits behind the screen
    const c = a.clock, away = a.phase === "gather" ? ease((c - 0.2) / 0.9) : a.phase === "swallow" ? 1 - ease((c - SWALLOW + 0.35) / 0.35) : 1, eat = a.phase === "swallow" ? ease(c * 4) * (1 - ease((c - SWALLOW + 0.3) / 0.15)) : 0;
    return { from: V(0, 1560 * w, 520 * w), to: V(0, 0, -50), speed: 3.5, bare: true, pose: { x: 0, z: -505 * away, up: Math.sin(away * Math.PI) * 130, maw: eat, squash: eat * Math.sin(c * 30) * 0.09, scream: eat * 0.3, hp: 0.4 } };
  }
  if (a instanceof Floor) { // he jumps away, and the camera backs off until you see what you are standing on
    const c = a.clock, gone = a.phase !== "fear", k = ease((c - 1.1) / 0.75), pose = { hp: 0.3, scream: gone ? 0 : 0.12 + 0.3 * k, up: gone ? 0 : k * k * 1700, squash: gone || c > 1.1 ? 0 : Math.sin(c * 34) * 0.06 };
    if (a.phase === "fear") return { from: V(0, 330 * w, 470 * w), to: V(0, 40 + k * 90, 0), speed: 4, pose };
    if (a.phase === "drop") return { from: V(0, (1420 - c * 330) * w, 640 * w), to: V(0, -c * 260, 0), speed: 2.6, hideClock: true, bare: true };
    return { from: V(0, 1640 * w, 610 * w), to: V(0, 0, -45), speed: 2.4, hideClock: true, bare: true };
  }
  if (a instanceof Wreck) {
    const X = a.him.x - MID, Z = a.him.y - MID, c = a.clock, far = { hideClock: true, bare: true };
    if (a.phase === "rise") return { from: V(X * 0.4 + 260, 330 * w, Z + 760 * w), to: V(X, 110, Z), speed: 2.6, ...far };
    if (a.phase === "fight") return { from: V(0, 1320 * w, 920 * w), to: V(0, 20, 5), speed: 3, ...far };
    if (a.phase === "crumble") return { from: V(X, 430 * w, Z + 620 * w), to: V(X, 30, Z), speed: 3, ...far };
    if (a.phase === "off") return { from: V(X, 150 + c * 40, Z + 190 + c * 30), to: V(X, 10, Z), speed: 5, ...far };
    return far;
  }
  if (a instanceof Save) {
    if (a.phase === "catch") return { from: V((a.x - MID) * 0.8, 420 * w, (a.y - MID) * 0.8 + 380 * w), to: V((a.x - MID) * 0.9, 10, (a.y - MID) * 0.9), speed: 6 };
    return { from: V(0, 1050 * w, 1000 * w), to: V(0, 0, 20), speed: 3.5 };
  }
  if (a instanceof Escape) {
    const { phase, clock } = a; if (phase === "button") return { from: V(0, 420 * w, 700 * w), to: V(0, 20, 60), speed: 3, pose: { hp: 0.01, crack: 0.5, scream: 0.12, hurt: 0.15 } };
    if (phase === "climb") { const k = ease(clock / 0.55); return { speed: 7, pose: { hp: 0.01, crack: 0.5, scream: 0.6, maw: 1, up: k * k * 1500, size: 1 + k * 1.6 }, hideClock: clock > 0.55 }; }
    if (phase === "fall") { const k = Math.min(1, clock / 0.7); return { speed: 5, pose: { hp: 0.01, crack: 0.8, size: 0.62 + 0.38 * ease((clock - 0.7) / 0.4), up: 1300 * (1 - k * k), scream: k < 1 ? 0.5 : 0, squash: clock > 0.7 ? 0.5 * Math.exp((0.7 - clock) * 6) : 0 } }; }
    return { speed: 5, hideClock: true };
  }
  return {};
}
export function perform(s: Stage, a: Act, look: Look) {
  if (a instanceof Mutiny) mutiny(s, a, look.calm);
  if (a instanceof Escape) escape(s, a);
  if (a instanceof Hole) hole(s, a);
  if (a instanceof Save) save(s, a);
  if (a instanceof Cinema) cinema(s, a);
  if (a instanceof Wreck) wreck(s, a);
  if (a instanceof Floor) face(s, a);
}

const GLASS = "#8f7bd6", MARK = new THREE.Color("#b98cff"), LOUD = new THREE.Color("#ff5d73");
function face(s: Stage, a: Floor) {
  if (a.phase === "fear") return; const c = a.clock, drop = a.phase === "drop", on = a.phase === "wake" ? ease(c / 0.8) : 1, sink = drop ? Math.max(0, c - 0.55) : 0, deep = -700 * sink * sink;
  for (let h = 1; h < 13; h++) { // the hours
    const [x, y] = a.hour(h), l = a.loud.find(l => l.hour === h), up = l ? 1.35 : 1; for (const [u, v] of dots(h)) s.motes.add(x + u * 1.15 * up - MID, 4 + (1 - on) * -30 + deep, y + v * 1.15 * up - MID, 1.05 * on * up, 0, l ? LOUD : MARK); if (l) s.halos.add(x - MID, 5, y - MID, 150, 0, "#ff3d57");
  }
  if (!drop) { s.rings.add(0, 3, 0, 318 * on, 0, s.tint.set("#6d4fc0")); s.rings.add(0, 3, 0, 424 * on, 0, s.tint.set("#6d4fc0")); }
  for (const e of [-1, 1]) { // it looks at you
    const x = e * 165, z = -120, dx = a.x - MID - x, dz = a.y - MID - z, d = Math.max(90, Math.hypot(dx, dz)), o = a.open; if (o <= 0) continue; s.lumps.add(x, -2 + deep, z, 84 * Math.min(1.12, 0.35 + o * 0.65), 0, GLASS, 7 * o); if (o > 0.3) { s.lumps.add(x + dx / d * 34, 3 + deep, z + dz / d * 34, (drop ? 22 : 40) * o, 0, INK, 5); s.lumps.add(x + dx / d * 34 + 13, 7 + deep, z + dz / d * 34 - 13, 10 * o, 0, "#fff", 3); }
  }
  if (!drop || c < 0.55) a.hands.forEach((q, i) => { // the hands are walls
    const g = s.beams[i]!, warn = a.phase === "wake", co = Math.cos(q), si = Math.sin(q), long = i ? SHORT : Math.min(LONG, 402 / Math.max(Math.abs(co), Math.abs(si))); if (warn && c < 0.9) return;
    g.visible = true; g.position.set(0, HIGH, 0); g.rotation.y = -q; g.scale.set(long * (warn ? ease((c - 0.9) / 0.6) || 0.01 : 1), drop ? 1 : 2, warn ? 0.6 : WIDE); g.children.forEach((m, j) => { m.visible = !warn || j === 1; if (j === 3) return; const p = (m as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material; p.opacity = warn ? 0.35 + Math.sin(c * 20) * 0.2 : 1; if (j === 1) p.color.set("#ff3d57"); });
  });
  const out = a.bolt, fly = drop ? c * 900 - c * c * 260 : 0; s.scraps[0]!.tumble(0, 14 + out * 60 + fly, 0, 5.6 * on, out * 30 + c * (drop ? 14 : 0), drop ? c * 5 : 0, "#ffcf4a"); s.lumps.add(0, 22 + out * 60 + fly, 0, 26 * on, 0, "#ffe9a8", 14 * on); if (a.phase === "sweep") s.halos.add(0, 6, 0, 260 + Math.sin(a.time * 8) * 20, 0, "#ffd45e");
  for (const b of a.hot) s.bullets.add(b.x - MID, HIGH, b.y - MID, EGG); for (const b of a.shots) s.shots.add(b.x - MID, HIGH, b.y - MID, 1, -Math.atan2(b.vy, b.vx), b.color), s.tails.add(b.x - MID, HIGH - 3, b.y - MID, 1, -Math.atan2(b.vy, b.vx), b.color);
  if (sink) { // the floor in a hundred pieces
    const size = (s.tiles.mesh.geometry as THREE.BoxGeometry).parameters.width; for (let i = 0; i < 100; i++) { const x = (i % 10 - 4.5) * 82, z = (Math.floor(i / 10) - 4.5) * 82, t = Math.max(0, sink - Math.hypot(x, z) / 1500 - dice(i, 2) * 0.15), out2 = 1 + t * 0.5; s.tiles.tumble(x * out2, -1200 * t * t, z * out2, 80 / size, dice(i, 3) * t * 4, (dice(i, 4) - 0.5) * t * 7, i % 3 ? "#1d1838" : "#2c2454"); }
  }
}
const SCRAP = ["#ffffff", "#f1e9ff", "#c9c2d8", "#ffffff", "#ffcf4a", "#b98cff"];
function wreck(s: Stage, a: Wreck) {
  const p = a.rubble.p, X = a.him.x - MID, Z = a.him.y - MID, c = a.clock;
  for (let i = 0; i < PIECES; i++) {
    const j = i * 6, x = p[j]!, y = p[j + 1]!, z = p[j + 2]!, kind = a.parts[i]!; if (y < -700) continue; const color = kind === "eye" ? INK : kind === "rim" ? "#ffcf4a" : kind === "hand" ? "#ffffff" : kind === "gun" ? i % 3 ? "#6d4fc0" : "#b98cff" : SCRAP[(i >> 2) % 6]!;
    const dim = a.phase === "pile" || a.held[i] === 1 ? 1 : a.phase === "rise" ? 1 : 0.27, flash = a.shiver > 0.75 && a.held[i] === 1 && kind === "body" && i % 6 === 0; // what lies about is only floor
    s.scraps[i % 4]!.tumble(x, y, z, (dim < 1 ? 0.75 : 1) * (kind === "body" ? 0.8 + dice(i, 7) * 0.8 : 0.7), i * 1.7 + (a.phase === "pile" ? (x + z) * 0.03 : 0), dice(i, 8) * 0.9 + (a.shiver > 0.5 && y > 30 ? a.shiver * 0.3 : 0), s.tint.copy(paint(flash ? "#ffcf4a" : color)).multiplyScalar(dim));
  }
  if (a.phase === "fight" || a.phase === "rise") s.halos.add(X, 3, Z, 420 * a.size, 0, "#b98cff");
  if (a.phase !== "tiny" && a.phase !== "off" && a.phase !== "pile") a.crew.forEach((_, i) => { const q = a.stand(i), k = a.phase === "rise" ? ease(c / 0.6) : a.phase === "crumble" ? 1 - ease(c / CRUMBLE) : 1; if (k > 0.02) s.crowdies.add(q.x - MID, HIGH + Math.abs(Math.sin(a.time * 10 + i)) * 5 + (1 - k) * 300, q.y - MID, 0.86 * k, 0, hue(i)); });
  for (const b of a.shots) s.shots.add(b.x - MID, HIGH + 26, b.y - MID, 1, -Math.atan2(b.vy, b.vx), b.color), s.tails.add(b.x - MID, HIGH + 22, b.y - MID, 1, -Math.atan2(b.vy, b.vx), b.color);
  for (const b of a.hot) { for (const [x, y] of dots(b.n)) s.red.add(b.x + x - MID, HIGH + 14, b.y + y - MID); s.halos.add(b.x - MID, HIGH, b.y - MID, 90, 0, "#ff3d57"); }
  if (a.phase === "tiny" || a.phase === "off" || (a.phase === "crumble" && c > 0.4)) { // what was inside it all along
    const off = a.phase === "off", ring = off ? 0 : Math.sin(a.time * 70) * 2.5, hop = off ? 0 : Math.abs(Math.sin(a.time * 13)) * 9, k = 0.15 * (off ? 1 - 0.75 * ease((c - OFF + 0.4) / 0.4) : 1);
    s.theirs.add(X + ring, 6 + hop, Z, k, ring * 0.05, "#ffb62e"); for (const e of [-1, 1]) { s.lumps.add(X + ring + e * 230 * k, 20 + hop, Z - 260 * k, 95 * k, 0, "#ffb62e"); if (!off) s.halos.add(X + ring + e * 150 * k, 34 + hop, Z + 90 * k, 34, 0, "#ff5d73"); }
    if (!off) { s.halos.add(X, 3, Z, 150, 0, "#ffd45e"); for (let i = 0; i < 2; i++) { const q = (a.time * 1.6 + i / 2) % 1; s.rings.add(X, 8, Z, 30 + q * 60, 0, s.tint.set("#ffd45e").multiplyScalar(0.8 * (1 - q))); } }
  }
}
const LIGHTS = { mint: new THREE.Color("#4ff0c0"), white: new THREE.Color("#ffffff"), red: new THREE.Color("#ff5d73"), dark: new THREE.Color("#2d5fa6") }, EMBER = new THREE.Color("#ff9d2e"), ASH = new THREE.Color("#3a4a66");
function cinema(s: Stage, a: Cinema) {
  const c = a.clock, { phase } = a;
  for (let i = 0; i < DOTS; i++) {
    const x = (i % SIDE + 0.5) * PITCH - MID, z = (Math.floor(i / SIDE) + 0.5) * PITCH - MID;
    if (phase === "gather") { // they pour out of him and find their places
      const k = ease((c - 0.25 - dice(i, 1) * 0.55) / 0.8); if (k <= 0) continue; const from = -505 * ease((c - 0.2) / 0.9); s.motes.add(x * k, HIGH + Math.sin(k * Math.PI) * (90 + dice(i, 2) * 160), from + (z - from) * k, 0.55 + (1 - k) * 0.5, 0, blend.copy(LIGHTS.red).lerp(LIGHTS.dark, k)); continue;
    }
    if (phase === "film") { const b = a.glow[i]!, hot = b > HOT; s.motes.add(x, HIGH + (hot ? 4 : -8), z, hot ? 1.02 : b > 0.3 ? 0.72 : 0.42, 0, blend.copy(LIGHTS[a.light[i]!]).multiplyScalar(hot ? 1 : b > 0.3 ? 0.55 : 0.75)); continue; }
    const since = phase === "burn" ? c - a.burnt(i) : BURN; const lit = a.light[i]!, was = a.glow[i]! > HOT ? 1 : 0.42;
    if (phase === "burn") { if (since < 0) s.motes.add(x, HIGH, z, was, 0, LIGHTS[lit]); else { const hot = Math.max(0, 1 - since / 0.3); s.motes.add(x + Math.sin(i) * since * 14, 4 + (HIGH - 4) * hot + Math.sin(Math.min(1, since * 3) * Math.PI) * 20 * dice(i, 4), z, 0.5 + hot * 0.9, 0, blend.copy(ASH).lerp(EMBER, hot)); } continue; }
    const k = ease((c - dice(i, 5) * 0.45) / (SWALLOW - 0.75)); if (k >= 1) continue; s.motes.add(x * (1 - k) + Math.sin(k * 9 + i) * 24 * Math.sin(k * Math.PI), 6 + 60 * k + Math.sin(k * Math.PI) * 150, z + (-490 - z) * k, 0.6, 0, blend.copy(ASH).lerp(LIGHTS.mint, k));
  }
}
const ALIVE = new THREE.Color("#5ce1e6"), LATE = new THREE.Color("#ffd45e"), blend = new THREE.Color();
function save(s: Stage, a: Save) {
  const f = a.futures, X = f.x - MID, Z = f.y - MID, c = a.clock;
  if (a.phase === "catch") { s.halos.add(X, HIGH, Z, 330 + Math.sin(c * 30) * 30, 0, "#ffffff"); s.rings.add(X, HIGH, Z, 40 + Math.sin(c * 20) * 4, 0, "#ffd45e"); return; }
  if (a.phase === "race") {
    blend.copy(ALIVE).lerp(LATE, ease(f.k / f.steps)); const big = f.left > 800 ? 0.55 : f.left > 80 ? 0.85 : 1.3;
    for (let i = 0; i < f.first.length; i++) if (f.first[i]) { const x = f.xy[i * 2]! - MID, z = f.xy[i * 2 + 1]! - MID; s.motes.dart(x, HIGH, z, big, 2.4, -f.way[i]!, blend); if (f.left < 300) s.halos.add(x, HIGH - 4, z, 60, 0, "#ffd45e"); }
    return;
  }
  const n = a.path.length, shown = ease(c / GILD * 1.4); // the way through lights up from its end back to him
  for (let i = Math.floor((n - 1) * (1 - shown)); i < n - 1; i++) { const [x, y] = a.path[i]!, [u, v] = a.path[i + 1]!; s.motes.dart((x + u) / 2 - MID, HIGH, (y + v) / 2 - MID, 0.75, Math.max(1, Math.hypot(u - x, v - y) / 7), -Math.atan2(v - y, u - x), LATE); if (i % 5 === 0) s.halos.add(x - MID, HIGH - 4, y - MID, 70, 0, "#ffb020"); }
  const [x, y] = a.path[Math.floor((n - 1) * (1 - shown))]!; s.crowdies.add(x - MID, HIGH, y - MID, 1.2, c * 6, "#ffd45e"); s.halos.add(x - MID, HIGH - 6, y - MID, 200, 0, "#ffd45e");
}
const FOREST = ["#ff5d73", "#2c7a5f", "#379670", "#5cc08c", "#8fdc8a", "#7a4420", "#a65c2a", "#fff0d0", "#c9793a", "#ffc65c"];
const colors = new Map<string, THREE.Color>(), paint = (c: string) => { let q = colors.get(c); if (!q) colors.set(c, q = new THREE.Color(c)); return q; };
function hole(s: Stage, a: Hole) {
  const b = a.ball, X = b.x - MID, Z = b.y - MID, c = a.clock, { phase } = a; if (b.r <= 0) return;
  s.lumps.add(X, b.h, Z, b.r, 0, "#000"); s.horizon.visible = true; s.horizon.position.set(X, b.h, Z); s.horizon.scale.setScalar(b.r * 1.07 + 1.5);
  for (let i = 0; i < 3; i++) s.rings.add(X, b.h, Z, b.r * (1.5 + i * 0.35 + Math.sin(c * 5 + i) * 0.05), 0, s.tint.set(["#ffd9a0", "#ff9d2e", "#b98cff"][i]!).multiplyScalar(0.9 - i * 0.25)); s.halos.add(X, b.h - 6, Z, b.r * 9, 0, phase === "out" ? "#5ce1e6" : "#ff8a3d"); s.halos.add(X, b.h - 8, Z, b.r * 14, 0, "#7a4cff");
  if (phase === "throw" || phase === "feed") s.danger.add(X, 3, Z, b.r + 12, 0, "#ff5d73");
  if (phase === "feed") for (let i = 0; i < BODIES; i++) {
    const x = a.p[i * 4]!; if (x < -9000) continue; const y = a.p[i * 4 + 1]!, vx = a.p[i * 4 + 2]!, vy = a.p[i * 4 + 3]!, d = Math.hypot(x - b.x, y - b.y), v = Math.hypot(vx, vy), you = Math.hypot(x - a.x, y - a.y), up = ease(c / 0.7 - dice(i, 4) * 0.4) * (0.62 + 0.38 * ease((d - 60) / 260)) * ease((you - 34) / 60); if (up <= 0.02) continue; // nothing covers you
    s.motes.dart(x - MID, HIGH * up + (b.h - HIGH) * Math.exp(-d / 150) + dice(i, 5) * 26 * Math.min(1, d / 200), y - MID, (0.6 + dice(i, 6) * 0.8) * up, 1 + Math.min(7, v / 150), -Math.atan2(vy, vx), paint(FOREST[i % 10]!));
  }
  if (phase === "out") { // a river from the hole, once round the clock and in
    const start = Math.atan2(Z, X), far = Math.hypot(X, Z);
    for (let i = 0; i < BODIES; i++) {
      const go = i / BODIES * (OUT - 0.95), k = (c - go) / 0.9; if (k <= 0 || k >= 1) continue;
      const q = dice(i, 1) * TAU, wide = 10 + Math.sin(k * Math.PI) * 34, r = Math.sqrt(dice(i, 2)) * wide, turn = start + (i % 3) * TAU / 3 * ease(k * 3) + k * k * 5.6, d = far + Math.sin(k * Math.PI) * 90 - (far - 46) * k * k + Math.cos(q) * r, ahead = turn + 0.35 + 0.9 * k;
      s.motes.dart(Math.cos(turn) * d, Math.max(9, b.h + (52 - b.h) * k - Math.sin(k * Math.PI) * 34 + Math.sin(q) * r * 0.8), Math.sin(turn) * d, 0.75, 4.2, -(ahead + Math.PI / 2), paint(hue(Math.floor(i / 60))));
    }
  }
}
function escape(s: Stage, a: Escape) {
  if (a.phase === "button") return;
  a.crew.forEach((c, i) => { if (c.taken) return; const p = a.spot(i); s.crowdies.add(p.x - MID, HIGH + Math.abs(Math.sin(a.time * 10 + i)) * 5, p.y - MID, 0.86, Math.atan2(a.him.x - p.x, a.him.y - p.y), hue(i)); });
  for (const b of a.shots) s.shots.add(b.x - MID, HIGH, b.y - MID, 1, -Math.atan2(b.vy, b.vx), b.color), s.tails.add(b.x - MID, HIGH - 3, b.y - MID, 1, -Math.atan2(b.vy, b.vx), b.color);
  for (const b of a.hot) s.bullets.add(b.x - MID, HIGH, b.y - MID, 11);
}
function mutiny(s: Stage, a: Mutiny, calm: boolean) {
  if (a.phase === "quiet") return;
  const glow = a.phase === "fight" ? 0.75 + Math.sin(a.clock * 7) * 0.25 : a.phase === "melt" ? ease(a.clock - 0.9) : Math.max(0, 1 - a.clock * 2);
  if (glow > 0.02) for (const [x, y] of a.hot) for (const f of [-1, 1]) { const u = x - MID + f * 7, v = y - MID + f * 8; s.prints.add(u, 2, v, 1.2, 0.25 * f, s.tint.set("#ff9d2e").multiplyScalar(glow)); }
  for (const b of a.blows) { const k = Math.min(1, 1 - (b.at - a.clock) / 0.85); s.danger.add(b.x - MID, 4, b.y - MID, FIST, 0, s.tint.set("#ff3d57").multiplyScalar(0.35 + k * 0.65)); s.halos.add(b.x - MID, 3, b.y - MID, FIST * 3 * k, 0, "#ff3d57"); }
  const back = a.phase === "back" ? a.clock : -1;
  for (let i = 0; i < ALL; i++) {
    const hand = i < BODY ? -1 : i < BODY + HAND ? 0 : 1, fist = hand < 0 ? null : a.fists[hand]!, r = hand < 0 ? GIANT.r : FIST - 10, home = (fist ? fist.z : GIANT.z) + a.deep[i]! * r, k = a.joined(i);
    const x = a.p[i * 4]!, h = a.p[i * 4 + 1]!, z = a.start[i]! + (home - a.start[i]!) * k, off = a.loose[i]! < 0 ? -1 : a.time - a.loose[i]!;
    if (off < 0) { s.crowdies.add(x, Math.max(HIGH, h), z, hand < 0 ? 1.15 : 1, 0, hue(i)); continue; }
    const side = Math.floor(dice(i, 6) * 4), along = dice(i, 7) * 800 - 400, rim = 400 - dice(i, 9) ** 1.5 * 75, in2 = back > 0 ? 1 - ease((back - 0.2) / 0.5) * 0.42 : 1, tx = (side === 0 ? -rim : side === 1 ? rim : along) * in2, tz = (side === 2 ? -rim : side === 3 ? rim : along) * in2, q = ease(off / 0.8), y = off < 0.8 ? h * (1 - q) + HIGH * q + Math.sin(q * Math.PI) * 130 : HIGH + (calm ? 0 : Math.abs(Math.sin(a.time * 9 + i)) * 11);
    const u = x * (1 - q) + tx * q, v = z * (1 - q) + tz * q; s.crowdies.add(u, y, v, 0.85, 0, hue(i));
    if (back > 0.5 && back < 1.5 && i % 5 === 0) { const f = (back * 3 + dice(i, 8)) % 1; s.shots.add(u * (1 - f), HIGH + f * 30, v * (1 - f), 1, -Math.atan2(-v, -u), hue(i)); }
  }
  if (a.phase !== "back") { const o = ease((a.clock + (a.phase === "melt" ? -1 : 9)) * 2); for (const e of [-1, 1]) s.lumps.add(GIANT.x + e * 62 + (a.x - MID) * 0.05, GIANT.h + 40, GIANT.z + GIANT.r * 0.93, 31 * o, 0, INK), s.lumps.add(GIANT.x + e * 62 + 9 + (a.x - MID) * 0.05, GIANT.h + 52, GIANT.z + GIANT.r * 0.93 + 26, 9 * o, 0, "#fff"); }
}
