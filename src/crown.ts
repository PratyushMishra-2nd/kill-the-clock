// The end. You take the crown, so now you are the clock, and every life you ever played comes to kill you.
import { INK, LOOKS, boss } from "./boss.ts";
import { BULLET, circle, hue, stamp, words, youClock, type Ctx } from "./draw.ts";
import type { Fx } from "./fx.ts";
import { paths } from "./life.ts";
import { AIMED, BOSS_R, MID, SIZE, YOU } from "./sim.ts";
import { storm } from "./storm.ts";

/** BACK is how long a fallen self stays away. Near the end they return three times as fast. */
export const CROWD = 3000, BACK = 2.2, GRID = 60, ZOOM = 9;
const FIRE = AIMED, FAN = 5, FAST = 420, FAT = 21;
/** One, then ten, then two hundred, then everyone. */
const arrival = (i: number) => i === 0 ? 2.5 : i < 11 ? 7 + i * 0.2 : i < 211 ? 14 + (i - 11) * 0.02 : 22 + (i - 211) * 0.0035;
/** Which part of the giant face the clock at (x, y) of the grid belongs to. */
export function part(x: number, y: number) {
  const u = (x - GRID / 2) / 25, v = (y - GRID / 2) / 25, r = Math.hypot(u, v), eye = Math.min(Math.hypot(u + 0.36, v + 0.14), Math.hypot(u - 0.36, v + 0.14)) < 0.16, hands = Math.hypot(u, v - 0.16) < 0.07 || (Math.abs(u) < 0.045 && v > 0.16 && v < 0.74) || (Math.abs(v - 0.16) < 0.045 && u > 0 && u < 0.46);
  return { me: r < 1, dark: eye || hands, r };
}
interface Hot { x: number; y: number; vx: number; vy: number }
export class Crown {
  /** where you pointed at each shot */
  readonly aims: number[] = [];
  t = 0; hp = 1; aim = -Math.PI / 2; here = 0; dead = false;
  /** seconds since you died */
  after = 0;
  private bytes: Uint8Array; readonly selves = new Float32Array(CROWD * 5); readonly xy = new Float32Array(CROWD * 2).fill(-9999); readonly standing = new Uint8Array(CROWD).fill(1); readonly home = new Float32Array(CROWD);
  /** when each self was last knocked down */
  readonly fell = new Float32Array(CROWD).fill(-99);
  readonly hot: Hot[] = []; private next = 1; private returned = 0; private pics?: CanvasImageSource[]; private clocks?: CanvasImageSource[];
  constructor(saved: string[], private fx: Fx) {
    let p = paths(saved);
    if (!p.start.length) p = paths([btoa(String.fromCharCode(...Array.from({ length: 200 }, (_, i) => Math.round(128 + (i % 2 ? Math.sin(i / 30) : Math.cos(i / 30)) * 90))))]); // storage was off
    this.bytes = p.bytes;
    for (let i = 0; i < CROWD; i++) { // the first keeps its real path; later rounds of the same life are turned and stretched, so they fill the arena
      const k = i % p.start.length, again = i >= p.start.length, turn = again ? i * 2.39996 : 0, far = again ? 0.7 + (i * 0.618 % 1) * 0.65 : 1;
      this.selves.set([p.start[k]!, p.steps[k]!, Math.cos(turn) * far, Math.sin(turn) * far, arrival(i)], i * 5);
    }
  }
  /** Returns what just happened, for the sound. */
  update(dt: number, target: { x: number; y: number } | null, turn: number): "fire" | "died" | null {
    if (this.dead) { this.after += dt; return null; }
    this.t += dt; let did: "fire" | "died" | null = null;
    if (turn) this.aim += turn * 3.4 * dt; else if (target) this.aim = Math.atan2(target.y - MID, target.x - MID);
    if (this.t > this.next) {
      this.next += FIRE; did = "fire"; this.aims.push(this.aim);
      for (let i = 0; i < FAN; i++) { const a = this.aim + (i - (FAN - 1) / 2) * 0.13; this.hot.push({ x: MID + Math.cos(a) * BOSS_R, y: MID + Math.sin(a) * BOSS_R, vx: Math.cos(a) * FAST, vy: Math.sin(a) * FAST }); }
    }
    for (const b of this.hot) { b.x += b.vx * dt; b.y += b.vy * dt; }
    for (let i = this.hot.length; i--;) { const b = this.hot[i]!; if (b.x < -30 || b.y < -30 || b.x > SIZE + 30 || b.y > SIZE + 30) this.hot.splice(i, 1); }
    storm.crowd(this.bytes, this.selves, this.xy, this.t);
    const before = this.standing.slice(); storm.strike(this.xy, this.standing, Float32Array.from(this.hot.flatMap(b => [b.x, b.y, FAT])));
    this.here = 0;
    for (let i = 0; i < CROWD; i++) {
      if (this.standing[i]) { if (this.t >= this.selves[i * 5 + 4]!) this.here++; }
      else if (before[i]) { this.fell[i] = this.t; this.home[i] = this.t + (this.t > 30 ? BACK / 3 : BACK); this.fx.burst(this.xy[i * 2]!, this.xy[i * 2 + 1]!, 2, hue(i), 200); }
      else if (this.t >= this.home[i]!) { this.standing[i] = 1; this.returned ||= this.t; } // time rewinds for them too
    }
    // You cannot win. After a while even a few of them are enough.
    this.hp = Math.max(0, this.hp - this.here * dt / 16000 - Math.max(0, this.t - 38) * dt / 30);
    if (this.hp > 0) return did;
    this.dead = true; return "died";
  }

  draw(c: Ctx, calm: boolean) {
    if (this.dead && this.after > 1.6) return this.zoom(c, calm);
    const look = LOOKS[6]!, sprites = this.pics ??= Array.from({ length: 6 }, (_, i) => stamp(48, c => { c.scale(1.5, 1.5); circle(c, 0, 0, 14, INK); circle(c, 0, 0, 11.5, hue(i)); circle(c, -4.2, -2, 2.3, INK); circle(c, 4.2, -2, 2.3, INK); }));
    c.save(); c.fillStyle = look.arena; c.beginPath(); c.roundRect(0, 0, SIZE, SIZE, 28); c.fill(); c.clip();
    for (let r = 160; r < 560; r += 90) { c.strokeStyle = look.line; c.lineWidth = 3; c.beginPath(); c.arc(MID, MID, r, 0, 7); c.stroke(); }
    const small = this.here > 400 ? 20 : 32;
    // Their shots, a few hundred at most, or you could not see anything.
    const skip = Math.max(1, Math.ceil(this.here / 260));
    c.lineCap = "round"; c.lineWidth = 5;
    for (let h = 0; h < 6; h++) {
      c.strokeStyle = hue(h); c.beginPath();
      for (let i = h; i < CROWD; i += 6) { const x = this.xy[i * 2]!, y = this.xy[i * 2 + 1]!; if (!this.standing[i] || x < -99 || Math.floor(i / 6) % skip) continue; const k = (this.t * 2.6 + i * 0.37) % 1 * 0.8, sx = x + (MID - x) * k, sy = y + (MID - y) * k, d = Math.hypot(MID - x, MID - y) || 1; c.moveTo(sx, sy); c.lineTo(sx + (MID - x) / d * 10, sy + (MID - y) / d * 10); }
      c.stroke();
    }
    for (let i = CROWD - 1; i >= 0; i--) if (this.standing[i] && this.xy[i * 2]! > -99) { const s = i === 0 ? 40 : small; c.drawImage(sprites[i % 6]!, this.xy[i * 2]! - s / 2, this.xy[i * 2 + 1]! - s / 2, s, s); }
    if (!this.dead) {
      const shiver = calm ? 0 : (1 - this.hp) * 4; youClock(c, MID + Math.sin(this.t * 91) * shiver, MID + Math.cos(this.t * 77) * shiver, 1, this.hp, this.t, this.aim);
      for (const b of this.hot) { circle(c, b.x, b.y, 15, INK); circle(c, b.x, b.y, 12, BULLET); circle(c, b.x, b.y, 7, "#fff1e8"); }
    }
    this.fx.sparks(c); c.restore();
    c.strokeStyle = INK; c.lineWidth = 10; c.beginPath(); c.roundRect(0, 0, SIZE, SIZE, 28); c.stroke();
    this.say(c);
  }
  /** The words of the scene. `at` says where an arena point is on the canvas. */
  say(c: Ctx, at = (x: number, y: number): [number, number] => [x, y]) {
    if (this.dead && this.after > 1.6) { if (this.after - 1.6 > ZOOM - 1.6) words(c, "It was always you", [], 750, 64); return; }
    if (this.dead) return words(c, "You died. Good.", [], 180, 76);
    const t = this.t, back = this.returned && t < this.returned + 2.2;
    if (t < 2.3) words(c, "You are the clock", ["Aim. You fire by yourself."], 150, 72);
    else if (t < 6 && this.standing[0]) words(c, "", ["Your first life"], Math.max(20, at(this.xy[0]!, this.xy[1]!)[1] - 78));
    else if (back) words(c, "They come back", [], 150, 72);
    else if (t > 22 && t < 25) words(c, "Every you, ever", [], 150, 84);
  }

  /** The camera pulls back. Your arena was one clock of 3,600, and together they are you. */
  private zoom(c: Ctx, calm: boolean) {
    const t = this.after - 1.6, k = calm ? 1 : Math.min(1, t / 6), size = SIZE / GRID ** (k * k * (3 - 2 * k)), mid = GRID / 2;
    this.clocks ??= LOOKS.map((_, i) => stamp(96, c => boss(c, i, 0, i === YOU ? 8 : 4, i === YOU ? 0.4 : 0.36, 1, i * 3, 0)));
    c.save(); c.beginPath(); c.roundRect(0, 0, SIZE, SIZE, 28); c.clip(); c.fillStyle = "#070818"; c.fillRect(0, 0, SIZE, SIZE);
    const open = t > 6.6 && !(t > 8 && t < 8.18), half = SIZE / 2 / size + 1, a = Math.max(0, Math.floor(mid - half)), b = Math.min(GRID, Math.ceil(mid + half) + 1);
    for (let y = a; y < b; y++) for (let x = a; x < b; x++) {
      const { me, dark: hole } = part(x, y), px = MID + (x - mid) * size, py = MID + (y - mid) * size, dark = open && hole, kind = me ? YOU : (x * 3 + y * 5) % 7;
      if (size > 110) { c.fillStyle = LOOKS[kind % 7]!.arena; c.beginPath(); c.roundRect(px - size * 0.48, py - size * 0.48, size * 0.96, size * 0.96, size * 0.035); c.fill(); if (me) youClock(c, px, py, size / 800, 1, t); else boss(c, kind, px, py, size / 800, 1, t, 0); continue; }
      c.globalAlpha = dark ? 0.12 : me ? 1 : 0.32; const s = size * (1 + 0.4 * k); c.drawImage(this.clocks[kind]!, px - s / 2, py - s / 2, s, s);
    }
    c.globalAlpha = 1; c.restore(); c.strokeStyle = INK; c.lineWidth = 10; c.beginPath(); c.roundRect(0, 0, SIZE, SIZE, 28); c.stroke();
    this.say(c);
  }
}
