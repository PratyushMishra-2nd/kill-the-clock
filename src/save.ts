// Paradox: you take the bullet that killed your past self. He was dead, so now he needs a future, and all of them are tried.
import { Act, ease, type At, type Steer } from "./act.ts";
import { words, type Ctx } from "./draw.ts";
import type { Fx } from "./fx.ts";
import { HAND_R, LOOP, ME_R, MID, SIZE, SPEED, TICKS, handAngle, place, type Fight, type Level } from "./sim.ts";
import { sound } from "./sound.ts";
import { storm } from "./storm.ts";

/** How many futures are tried at once, and how many moments of each second are looked at. */
export const FUTURES = 4000, PACE = 20;
/** Walks thousands of possible lives from one spot to the end of the loop. One that dies goes on as a copy of one that lives. */
export class Futures {
  readonly xy = new Float32Array(FUTURES * 2); readonly way = new Float32Array(FUTURES);
  /** 1 for the futures that are shown: fewer and fewer, and one at the end */
  readonly first = new Uint8Array(FUTURES).fill(1);
  k = 0; readonly steps: number; left = FUTURES; private spots: Float32Array[] = []; private parents: Uint16Array[] = []; private seed = 7;
  constructor(private level: Level, readonly x: number, readonly y: number, readonly tick: number) {
    this.steps = Math.max(1, Math.ceil((TICKS - tick) * PACE / 60)); for (let i = 0; i < FUTURES; i++) { this.xy[i * 2] = x; this.xy[i * 2 + 1] = y; this.way[i] = i * 2.39996; }
  }
  private dice() { this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff; return this.seed / 0x7fffffff; }
  get done() { return this.k >= this.steps; }
  get t() { return this.tick / 60 + this.k / PACE; }
  step() {
    if (this.done) return; this.k++; const { xy, way, first, level: l } = this, t = this.t, n = FUTURES, parent = Uint16Array.from({ length: n }, (_, i) => i), up = new Uint8Array(n).fill(1), hot: number[] = [];
    for (let i = 0; i < n; i++) {
      way[i] = way[i]! + (this.dice() - 0.5) * 1.1; const v = SPEED * (0.25 + (i * 0.618 % 1) * 0.65) / PACE; let x = xy[i * 2]! + Math.cos(way[i]!) * v, y = xy[i * 2 + 1]! + Math.sin(way[i]!) * v;
      if (x < 20 || x > SIZE - 20 || y < 20 || y > SIZE - 20) { way[i] = Math.atan2(MID - y, MID - x) + (this.dice() - 0.5) * 2; x = Math.min(SIZE - 20, Math.max(20, x)); y = Math.min(SIZE - 20, Math.max(20, y)); }
      const away = Math.hypot(x - l.x, y - l.y); if (away < 125) { way[i] = Math.atan2(y - l.y, x - l.x) + (this.dice() - 0.5); x = l.x + (x - l.x) / (away || 1) * 125; y = l.y + (y - l.y) / (away || 1) * 125; }
      xy[i * 2] = x; xy[i * 2 + 1] = y;
    }
    if (this.k > PACE * 0.6) { // the shield still covers him for a moment
      for (const b of l.bullets) { if (b.t0 > t) break; if (b.t1 >= t) hot.push(...place(b, t), b.r + ME_R + 3); } if (hot.length) storm.strike(xy, up, Float32Array.from(hot));
      for (const h of l.hands) if (t >= h.on) { const a = handAngle(h, t), c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < n; i++) { const dx = xy[i * 2]! - h.x, dy = xy[i * 2 + 1]! - h.y, along = dx * c + dy * s; if (along > 0 && along < h.length + 20 && Math.abs(dy * c - dx * s) < HAND_R + ME_R + 6) up[i] = 0; } }
    }
    const alive: number[] = []; for (let i = 0; i < n; i++) if (up[i]) alive.push(i);
    if (alive.length) for (let i = 0; i < n; i++) if (!up[i]) { const j = alive[Math.floor(this.dice() * alive.length) % alive.length]!; first[i] = 0; parent[i] = j; way[i] = way[j]! + (this.dice() - 0.5); xy[i * 2] = xy[j * 2]!; xy[i * 2 + 1] = xy[j * 2 + 1]!; }
    const want = 1 + Math.floor((n - 1) * (1 - this.k / this.steps) ** 1.7); let left = first.reduce((a, b) => a + b, 0); // too many: some give up. Too few: the living branch.
    for (let i = 0, j = Math.floor(this.dice() * n); i < n && left !== want; i++, j = (j + 1) % n) if (left > want ? first[j] : !first[j]) { first[j] = left > want ? 0 : 1; left += left > want ? -1 : 1; }
    this.left = left; this.spots.push(xy.slice()); this.parents.push(parent);
  }
  /** The way through that one of the last survivors took, from the first moment to the last. */
  get path(): [number, number][] {
    let i = Math.max(0, this.first.indexOf(1)); const out: [number, number][] = [];
    for (let k = this.spots.length - 1; k >= 0; k--) { out.push([this.spots[k]![i * 2]!, this.spots[k]![i * 2 + 1]!]); i = this.parents[k]![i]!; }
    return [[this.x, this.y], ...out.reverse()];
  }
}
export const CATCH = 0.9, RACE = 3.4, GILD = 1.3;
export class Save extends Act {
  readonly futures: Futures; readonly who: number; path: [number, number][] = [];
  constructor(fight: Fight, fx: Fx, bump: (n: number) => void, private quick: boolean) {
    super(fight, fx, bump); this.who = fight.rescue!; const s = fight.past[this.who]!; this.futures = new Futures(fight.level, s.x.at(-1)!, s.y.at(-1)!, fight.tick); this.bullets = true;
    this.go("catch"); sound("paradox"); bump(1); for (let i = 0; i < 4; i++) fx.ring(this.futures.x, this.futures.y, 460 - i * 100, i % 2 ? "#ffd45e" : "#fff", 0.7, i * 0.06);
  }
  get race() { return this.quick ? 1.3 : RACE; }
  /** Which moment of the loop to show. The world runs ahead with the futures, then comes back for him. */
  override get when() { const now = this.fight.t; return this.phase === "race" ? Math.min(LOOP, this.futures.t) : this.phase === "gild" ? now + (LOOP - now) * (1 - ease(this.clock / GILD)) : now; }
  protected run(_dt: number, _steer: Steer) {
    const f = this.futures;
    if (this.phase === "catch" && this.clock > (this.quick ? 0.5 : CATCH)) { this.go("race"); sound("rewind", this.race); }
    if (this.phase === "race") {
      const want = Math.ceil(f.steps * Math.min(1, this.clock / this.race)); for (let n = 0; f.k < want && n < 12; n++) f.step();
      if (f.done) { this.path = f.path; this.go("gild"); sound("star", 3); const [x, y] = this.path.at(-1)!; this.fx.ring(x, y, 260, "#ffd45e"); this.fx.burst(x, y, 40, ["#ffd45e", "#fff"], 420); this.bump(0.5); }
    }
    if (this.phase === "gild" && this.clock > GILD) { this.fight.extend(this.path); this.fx.ring(f.x, f.y, 300, "#ffd45e"); this.over = true; }
  }
  override say(c: Ctx, _at: At) {
    if (this.phase === "catch") words(c, "You saved yourself!", [], 150, 84);
    if (this.phase === "race" && !this.quick) words(c, this.futures.left > 1 ? `${this.futures.left.toLocaleString("en")} futures` : "One future", [], 150, 72);
    if (this.phase === "gild") words(c, "This one lives.", [], 150, 84);
  }
}
