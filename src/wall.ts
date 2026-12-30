// The brink. The clock screams, fills the arena with bullets, and time stops for everything except you.
// For four seconds you dash through them. Every one you smash turns gold and follows you, and then you throw them all.
import { INK } from "./boss.ts";
import { BULLET, circle, stamp, words, type Ctx } from "./draw.ts";
import { BOSS_R, HZ, SIZE, type Level } from "./sim.ts";
import { storm } from "./storm.ts";

const GAP = 9.6, POCKET = 50, NEVER = 1e6;
/** How fast you dash, and how far around you bullets break. The glow around you is drawn at exactly that size. */
export const DASH = 1050, REACH = 34;
export const SCREAM = 1.6, TIME = 4, READY = 1.2, WIND = 0.95, FLY = 0.42, IMPACT = 1.7, STOP = 0.13;
type Phase = "scream" | "dash" | "wind" | "fly" | "impact" | "over";
/** The share of a clock's health that a throw takes. Nothing smashed is still a small knock. */
export const worth = (share: number) => 0.06 + 0.24 * Math.min(1, share / 0.32) + 0.1 * Math.max(0, Math.min(1, (share - 0.32) / 0.2));
/** The same "random" number from 0 to 1 every time you ask. */
export const dice = (i: number, k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
const ease = (k: number) => { const q = Math.min(1, Math.max(0, k)); return q * q * (3 - 2 * q); };
export class Wall {
  phase: Phase = "scream";
  /** seconds in this phase */
  clock = 0;
  /** where you are while time is stopped, and which way you are going */
  x: number; y: number; vx = 0; vy = 0;
  readonly n: number;
  readonly xy: Float32Array;
  /** when each bullet was smashed, in seconds of dashing */
  readonly hit: Float32Array;
  /** the smashed ones in the order you got them (x, y, vx, vy), and the place of each in a ball (x, z, height) */
  readonly bits: Float32Array; readonly ball: Float32Array; readonly rise: Float32Array;
  caught = 0; moved = false; left = TIME;
  private owed = 0; private pics?: CanvasImageSource[]; private from = { x: 0, y: 0 };
  constructor(readonly level: Level, readonly x0: number, readonly y0: number) {
    this.x = x0; this.y = y0;
    const spots: number[] = [], clocks = level.ghost ? [level, level.ghost] : [level], free = (x: number, y: number) => clocks.every(o => Math.hypot(x - o.x, y - o.y) > BOSS_R + 14);
    for (let y = 10, row = 0; y < SIZE - 8; y += GAP * 0.87, row++) for (let x = 10 + (row % 2) * GAP / 2; x < SIZE - 8; x += GAP) {
      const k = spots.length, px = x + Math.sin(k * 12.9) * 2, py = y + Math.sin(k * 78.2) * 2;
      if (free(px, py) && Math.hypot(px - x0, py - y0) > POCKET) spots.push(px, py);
    }
    this.xy = Float32Array.from(spots); this.n = spots.length / 2; this.hit = new Float32Array(this.n).fill(NEVER);
    this.bits = new Float32Array(this.n * 4); this.ball = new Float32Array(this.n * 2); this.rise = new Float32Array(this.n);
  }
  get share() { return this.caught / this.n; }
  get part() { return worth(this.share); }
  /** The middle of the gold ball, its height and its size. */
  get mass() {
    const full = 16 + Math.sqrt(this.caught) * 2.5, c = this.clock, l = this.level;
    if (this.phase === "wind") return { x: this.x, y: this.y, h: 30 + ease(c / WIND) * (110 + full), size: 20 + (full - 20) * ease(c / 0.6) };
    if (this.phase === "fly") { const k = (c / FLY) ** 1.6; return { x: this.from.x + (l.x - this.from.x) * k, y: this.from.y + (l.y - this.from.y) * k, h: (140 + full) * (1 - k) + 40 * k + Math.sin(k * Math.PI) * 60, size: full * (1 - k * 0.25) }; }
    return { x: this.x - this.vx * 0.055, y: this.y - this.vy * 0.055, h: 24, size: 14 + Math.sqrt(this.caught) * 1.05 };
  }
  private go(p: Phase) { this.phase = p; this.clock = 0; }
  /** Moves everything on. Says so when a new part begins. */
  update(dt: number, dx: number, dy: number): Phase | null {
    this.clock += dt; const was = this.phase;
    if (was === "scream" && this.clock >= SCREAM) this.go("dash");
    if (was === "dash") {
      if (dx || dy) this.moved = true;
      if (this.moved || this.clock > READY) this.left -= dt;
      const k = Math.max(1, Math.hypot(dx, dy)), px = this.x, py = this.y, room = (v: number) => Math.min(SIZE - 14, Math.max(14, v));
      this.x = room(px + dx / k * DASH * dt); this.y = room(py + dy / k * DASH * dt);
      for (const o of this.level.ghost ? [this.level, this.level.ghost] : [this.level]) { const away = Math.hypot(this.x - o.x, this.y - o.y), min = BOSS_R + 12; if (away < min) { this.x = o.x + (this.x - o.x) / (away || 1) * min; this.y = o.y + (this.y - o.y) / (away || 1) * min; } }
      const soft = Math.min(1, dt * 9); this.vx += ((this.x - px) / (dt || 1) - this.vx) * soft; this.vy += ((this.y - py) / (dt || 1) - this.vy) * soft;
      this.smash(px, py);
      if (this.left <= 0) { this.left = 0; this.go("wind"); }
    }
    if (was === "wind") { const k = Math.min(1, dt * 7); this.x += (this.x0 - this.x) * k; this.y += (this.y0 - this.y) * k; if (this.clock > WIND) { this.from = { x: this.x, y: this.y }; this.go("fly"); } }
    if (was === "fly" && this.clock > FLY) this.go("impact");
    if (was === "impact" && this.clock > IMPACT) this.go("over");
    if (this.phase === "fly") { this.x = this.x0; this.y = this.y0; }
    if ((was === "dash" || was === "wind" || was === "fly") && this.caught) {
      const m = this.mass, tight = was !== "dash";
      for (this.owed += dt; this.owed >= 1 / HZ; this.owed -= 1 / HZ) storm.swarm(this.bits.subarray(0, this.caught * 4), this.ball.subarray(0, this.caught * 2), m.x, m.y, m.size, tight ? 520 : 170, tight ? 0.74 : 0.82, 1 / HZ);
    }
    return this.phase === was ? null : this.phase;
  }
  /** Breaks everything near the line from (px, py) to where you are now, so nothing is skipped at speed. */
  private smash(px: number, py: number) {
    const dx = this.x - px, dy = this.y - py, d2 = dx * dx + dy * dy, before = this.caught, xy = this.xy;
    for (let i = 0; i < this.n; i++) {
      if (this.hit[i]! < NEVER) continue;
      const ax = xy[i * 2]! - px, ay = xy[i * 2 + 1]! - py, k = d2 ? Math.min(1, Math.max(0, (ax * dx + ay * dy) / d2)) : 0, ex = ax - dx * k, ey = ay - dy * k;
      if (ex * ex + ey * ey > REACH * REACH) continue;
      this.hit[i] = TIME - this.left; const j = this.caught++; this.bits[j * 4] = xy[i * 2]!; this.bits[j * 4 + 1] = xy[i * 2 + 1]!; this.bits[j * 4 + 2] = ex * 9; this.bits[j * 4 + 3] = ey * 9;
    }
    if (this.caught === before) return;
    for (let j = before; j < this.caught; j++) { const h = 1 - 2 * dice(j, 1), r = Math.cbrt(dice(j, 2)), q = Math.sqrt(1 - h * h) * r, a = dice(j, 3) * 6.2832; this.ball[j * 2] = Math.cos(a) * q; this.ball[j * 2 + 1] = Math.sin(a) * q; this.rise[j] = h * r; }
  }

  draw(c: Ctx, calm: boolean) {
    const [red, gold] = this.pics ??= [stamp(20, c => { circle(c, 0, 0, 5.6, INK); circle(c, 0, 0, 4.2, BULLET); circle(c, 0, 0, 1.9, "#fff1e8"); }), stamp(20, c => { circle(c, 0, 0, 5.6, INK); circle(c, 0, 0, 4.4, "#ffd45e"); circle(c, 0, 0, 2, "#fff"); })] as const;
    const { xy, clock, phase, level } = this, put = (pic: CanvasImageSource, x: number, y: number, s = 20) => c.drawImage(pic, x - s / 2, y - s / 2, s, s);
    c.save(); c.beginPath(); c.roundRect(0, 0, SIZE, SIZE, 28); c.clip();
    if (phase !== "impact") for (let i = 0; i < this.n; i++) {
      if (this.hit[i]! < NEVER) continue; const side = level.ghost && xy[i * 2]! < SIZE / 2 ? level.ghost : level, dx = xy[i * 2]! - side.x, dy = xy[i * 2 + 1]! - side.y, k = phase === "scream" ? Math.min(1, Math.max(0, (clock - 0.15 - Math.hypot(dx, dy) / 900) / 0.4)) : 1, q = 1 - (1 - k) ** 3;
      if (k > 0) put(red!, side.x + dx * q, side.y + dy * q);
    }
    if (phase === "dash") { c.strokeStyle = "#ffd45e"; c.lineWidth = 4; c.beginPath(); c.arc(this.x, this.y, REACH, 0, 7); c.stroke(); }
    if (phase !== "impact" || calm) for (let j = 0; j < this.caught; j++) put(gold!, this.bits[j * 4]!, this.bits[j * 4 + 1]!);
    else for (let j = 0; j < this.caught; j++) { const a = j * 2.39996, v = (250 + (j * 0.618 % 1) * 900) * Math.max(0, clock - STOP); put(gold!, level.x + Math.cos(a) * v, level.y + Math.sin(a) * v); }
    c.restore(); this.say(c);
  }
  say(c: Ctx) {
    const n = this.caught.toLocaleString("en-US");
    if (this.phase === "dash") {
      if (!this.caught) return words(c, "Smash them!", [], 170, 92);
      words(c, n, [], 120, 88 + Math.min(40, Math.sqrt(this.caught) * 0.6));
      const w = 420, k = this.left / TIME; c.fillStyle = INK; c.beginPath(); c.roundRect(SIZE / 2 - w / 2 - 6, 738, w + 12, 30, 15); c.fill(); c.fillStyle = k < 0.3 ? "#ff5d73" : "#ffd45e"; c.beginPath(); c.roundRect(SIZE / 2 - w / 2, 744, Math.max(18, w * k), 18, 9); c.fill();
    }
    if (this.phase === "wind") words(c, `${n} smashed!`, [], 120, 84);
    if (this.phase === "impact" && this.clock > STOP) { const k = Math.min(1, (this.clock - STOP) * 7); words(c, `-${Math.round(this.part * 100)}%`, [], 190, 150 + (1 - k) * 90); }
  }
}
