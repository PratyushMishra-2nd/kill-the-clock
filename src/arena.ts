// Midnight is afraid of something, and it is the floor. The arena is a clock too, and you have been standing on its face.
import { Act, ease, type At, type Steer } from "./act.ts";
import { hue, words, type Ctx } from "./draw.ts";
import type { Fx } from "./fx.ts";
import { HAND_R, HZ, ME_R, MID, type Fight } from "./sim.ts";
import { sound, voice } from "./sound.ts";

export const FEAR = 1.9, WAKE = 2, SWEEP = 12, DROP = 2.1;
/** The hands are walls: how wide they are for their length, and how far they reach. The short one can be walked round. */
export const WIDE = 2.2, LONG = 560, SHORT = 215, RIM = 372, EGG = 11;
/** An hour this near to you holds its fire. */
const CLOSE = 170;
const NEXT = 1.05, WARN = 0.7, BOLT = 66;
export class Floor extends Act {
  time = 0; /** the long hand, then the short one */ hands = [0, 0]; private way = 1;
  hot: { x: number; y: number; vx: number; vy: number }[] = []; /** hours that are about to fire, and when */ loud: { hour: number; at: number }[] = []; shots: { x: number; y: number; vx: number; vy: number; color: string }[] = [];
  /** 0 to 1: how far the bolt in the middle has come out */ bolt = 0; private next = 0.4; private shoot = 0; private k = 0;
  constructor(fight: Fight, fx: Fx, bump: (n: number) => void) { super(fight, fx, bump); this.go("fear"); voice(5, "hurt"); sound("hush"); }
  /** Where an hour stands on the rim. */
  hour(h: number): [number, number] { const a = (h - 3) * Math.PI / 6; return [MID + Math.cos(a) * RIM, MID + Math.sin(a) * RIM]; }
  /** How wide its eyes are open. */
  get open() { return this.phase === "fear" ? 0 : this.phase === "wake" ? ease((this.clock - 0.5) / 0.5) : this.phase === "drop" ? 1.25 : this.time % 4.1 > 3.95 ? 0.12 : 1; }
  protected run(dt: number, steer: Steer) {
    this.time += dt; const { phase, clock } = this; this.walk(dt, steer, undefined, phase === "fear" ? 112 : BOLT + ME_R);
    if (phase === "fear") { if (this.at(1.15, dt)) sound("whoosh"); if (clock > FEAR) { const a = Math.atan2(this.y - MID, this.x - MID); this.hands = [a - 2.4, a + 2]; this.go("wake"); sound("low"); this.bump(0.9); } }
    if (phase === "wake" && clock > WAKE) this.go("sweep");
    if (phase === "sweep") {
      const turn = Math.abs(clock - SWEEP * 0.52) < 0.45; if (!turn && clock > SWEEP * 0.52) this.way = -1; const pace = turn ? 0 : this.way * Math.min(1, clock) * (0.62 + 0.25 * clock / SWEEP); // it stops, and thinks better of it
      this.hands[0]! += pace * dt; this.hands[1]! += pace * 0.45 * dt; this.next -= dt; this.shoot -= dt;
      if (this.next <= 0) { this.next = NEXT; this.k++; const h = this.k * 5 % 12 + 1; for (const n of clock > SWEEP / 2 ? [0, 4, 8] : [0, 6]) this.loud.push({ hour: (h + n - 1) % 12 + 1, at: this.time + WARN }); }
      for (const l of this.loud) if (this.time >= l.at) { const [x, y] = this.hour(l.hour), a = Math.atan2(this.y - y, this.x - x); if (Math.hypot(this.x - x, this.y - y) < CLOSE) continue; for (const s of [-0.3, 0, 0.3]) this.hot.push({ x, y, vx: Math.cos(a + s) * 190, vy: Math.sin(a + s) * 190 }); } this.loud = this.loud.filter(l => this.time < l.at);
      const near = Math.max(0, 1 - (Math.hypot(this.x - MID, this.y - MID) - BOLT) / 260); this.bolt = Math.min(1, this.bolt + dt / SWEEP * (1 + near * 0.6));
      if (this.shoot <= 0) { this.shoot = 0.1 + 0.1 * (1 - near); const t = Math.round(this.fight.t * HZ), all = [{ x: this.x, y: this.y, color: "#ffffff" }, ...this.fight.past.flatMap((s, i) => t < s.x.length ? [{ x: s.x[t]!, y: s.y[t]!, color: hue(i) }] : [])]; for (const p of all) { const dx = MID - p.x, dy = MID - p.y, d = Math.hypot(dx, dy) || 1; this.shots.push({ ...p, vx: dx / d * 1100, vy: dy / d * 1100 }); } }
      if (this.hit() && !this.struck()) return;
      if (this.bolt >= 1) { this.go("drop"); this.hot = []; this.loud = []; this.shots = []; sound("impact", 1); this.bump(1); for (let i = 0; i < 4; i++) this.fx.ring(MID, MID, 640 - i * 130, i % 2 ? "#ffd45e" : "#fff", 0.8, i * 0.08); }
    }
    for (const list of [this.hot, this.shots]) for (const b of list) { b.x += b.vx * dt; b.y += b.vy * dt; }
    this.hot = this.hot.filter(b => Math.abs(b.x - MID) < 420 && Math.abs(b.y - MID) < 420); this.shots = this.shots.filter(b => Math.hypot(b.x - MID, b.y - MID) > 40);
    if (phase === "drop") { if (this.at(0.55, dt)) sound("crack"); if (clock > DROP) { this.part = 0.1; this.over = true; } }
  }
  /** True if a hand or a bullet is on you. */
  hit() {
    if (this.hot.some(b => this.touches(b.x, b.y, EGG))) return true; const dx = this.x - MID, dy = this.y - MID;
    return this.hands.some((a, i) => { const c = Math.cos(a), s = Math.sin(a), along = Math.max(0, Math.min(i ? SHORT : LONG, dx * c + dy * s)); return Math.hypot(dx - along * c, dy - along * s) < HAND_R * WIDE + ME_R; });
  }
  override say(c: Ctx, _at: At) {
    if (this.phase === "fear" && this.clock > 0.3) words(c, "Why is he scared?", [], 130, 80);
    if (this.phase === "wake" && this.clock > 0.6) words(c, "You're standing on it.", [], 130, 80);
    if (this.phase === "sweep" && this.clock < 2.2) words(c, "", ["Shoot out the bolt. Closer is faster."], 90);
    if (this.phase === "drop" && this.clock > 0.6) words(c, "Down!", [], 150, 120);
  }
}
