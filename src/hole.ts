// A black hole you can hold. Cuckoo's forest, his bullets and most of Cuckoo go in, and then it all comes out in your colours.
import { Act, ease, type At, type Steer } from "./act.ts";
import { words, type Ctx } from "./draw.ts";
import type { Fx } from "./fx.ts";
import { HZ, MID, SIZE, place, type Fight } from "./sim.ts";
import { sound, voice } from "./sound.ts";
import { storm } from "./storm.ts";
import { dice } from "./wall.ts";

export const BODIES = 8600, THROW = 0.75, FEED = 6, DOT = 1.1, OUT = 2.3;
const GRAB = 30;
export class Hole extends Act {
  /** the ball while you do not have it yet, and the place it hangs in the sky, in arena units */
  orb = { x: 0, y: 0 }; readonly sky: { x: number; y: number };
  readonly p = new Float32Array(BODIES * 4); eaten = 0; private owed = 0; private from = { x: 0, y: 0 };
  constructor(fight: Fight, fx: Fx, bump: (n: number) => void) {
    super(fight, fx, bump); const l = fight.level, near: [number, number][] = []; this.bullets = true;
    let best = -1e9; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, x = this.x + Math.cos(a) * 62, y = this.y + Math.sin(a) * 62, room = Math.min(x, y, SIZE - x, SIZE - y, Math.hypot(x - l.x, y - l.y) - 90); if (room > best) { best = room; this.orb = { x, y }; } }
    const a = Math.atan2(this.y - MID, this.x - MID) + 2.2; this.sky = { x: MID + Math.cos(a) * 265, y: MID + Math.sin(a) * 215 }; // to one side of the clock, away from you
    for (const b of l.bullets) if (b.t0 <= fight.t && b.t1 >= fight.t) near.push(place(b, fight.t));
    for (let i = 0; i < BODIES; i++) { // the bullets in the air come first, then everything that is not tied down
      const q = near[i], b = dice(i, 1) * 6.2832, r = 130 + Math.sqrt(dice(i, 2)) * 820; this.p[i * 4] = q ? q[0] : MID + Math.cos(b) * r; this.p[i * 4 + 1] = q ? q[1] : MID + Math.sin(b) * r;
      const dx = this.p[i * 4]! - this.sky.x, dy = this.p[i * 4 + 1]! - this.sky.y, d = Math.hypot(dx, dy) || 1, v = 90 + dice(i, 3) * 130; this.p[i * 4 + 2] = -dy / d * v; this.p[i * 4 + 3] = dx / d * v;
    }
    this.go("offer");
  }
  /** Where the ball is, how high and how big. Its black part is exactly what swallows you. */
  get ball() {
    const c = this.clock, s = this.sky, full = this.eaten / BODIES;
    if (this.phase === "offer") return { x: this.orb.x, y: this.orb.y, h: 24 + Math.sin(c * 5) * 4, r: 17 * ease(c * 2.5) };
    if (this.phase === "throw") { const k = c / THROW, q = ease(k); return { x: this.from.x + (s.x - this.from.x) * q, y: this.from.y + (s.y - this.from.y) * q, h: 24 + 76 * q + Math.sin(q * Math.PI) * 150, r: 17 + 13 * q }; }
    if (this.phase === "feed") return { ...s, h: 100, r: 30 + 34 * full + (c > FEED - 0.5 ? 0 : Math.sin(c * 9) * 2) };
    if (this.phase === "dot") return { ...s, h: 100, r: 64 * (1 - ease(c / 0.45)) + 4 };
    return { ...s, h: 100, r: Math.max(0, 5 + 22 * Math.sin(Math.min(1, c / OUT) * Math.PI)) };
  }
  /** How much of the clock has been pulled off, 0 to 1. */
  get torn() { return this.phase === "feed" ? ease((this.clock - 1.2) / 3.8) : this.phase === "dot" ? 1 : this.phase === "out" ? 1 - ease((this.clock - 0.5) / 1.4) : 0; }
  protected run(dt: number, steer: Steer) {
    this.walk(dt, steer, undefined, 112); const { phase, clock } = this;
    if (phase === "offer") {
      const dx = this.orb.x - this.x, dy = this.orb.y - this.y, d = Math.hypot(dx, dy);
      if (d < GRAB) { this.from = { ...this.orb }; this.go("throw"); sound("whoosh"); this.bump(0.3); }
      else if (clock > 2.5) { const v = 60 + (clock - 2.5) * 130; this.orb.x -= dx / d * v * dt; this.orb.y -= dy / d * v * dt; } // it comes to you if you wait
    }
    if (phase === "throw" && clock > THROW) { this.go("feed"); this.bullets = false; sound("suck", FEED); this.bump(0.8); this.fx.ring(this.sky.x, this.sky.y, 520, "#b98cff", 0.8); }
    if (phase === "feed") {
      const b = this.ball, full = clock / FEED; for (this.owed = Math.min(0.1, this.owed + dt); this.owed >= 1 / HZ; this.owed -= 1 / HZ) this.eaten = storm.hole(this.p, this.sky.x, this.sky.y, 120000 + full * full * 900000, 0.75 * (1 - full), 0.988, b.r * 0.8, 1 / HZ);
      this.bump(0.08 + full * 0.22); if (this.at(2, dt)) { voice(1, "scream"); sound("crack"); }
      const dx = this.sky.x - this.x, dy = this.sky.y - this.y, d = Math.hypot(dx, dy) || 1, pull = Math.min(330, 26000 / d * (0.4 + full)); this.x += dx / d * pull * dt; this.y += dy / d * pull * dt; // it wants you too
      if (d < b.r + 4 && !this.struck()) { sound("paradox"); return; }
      if (clock > FEED) { this.eaten = BODIES; this.go("dot"); }
    }
    if (phase === "dot" && clock > DOT) { this.go("out"); sound("won"); this.bump(1); for (let i = 0; i < 5; i++) this.fx.ring(this.sky.x, this.sky.y, 700 - i * 120, ["#fff", "#5ce1e6", "#ffe45c", "#b69cff", "#8cf07a"][i]!, 0.8, i * 0.06); }
    if (phase === "out") {
      for (const t of [0.35, 0.6, 0.85, 1.1, 1.35, 1.6]) if (this.at(t, dt)) { this.bump(0.6); this.fx.ring(MID, MID, 260 + t * 120, "#fff"); this.fx.burst(MID, MID, 26, ["#fff", "#5ce1e6", "#ffe45c", "#b69cff", "#8cf07a", "#6fa8ff"], 640, { life: 0.6 }); }
      if (this.at(0.5, dt)) voice(1, "die"); if (clock > OUT) { this.part = 0.27; this.over = true; }
    }
  }
  override say(c: Ctx, at: At) {
    if (this.phase === "offer") { const y = at(this.orb.x, this.orb.y)[1]; words(c, "Grab it.", [], y > 300 ? 170 : 640, 92); }
    if (this.phase === "feed" && this.clock < 2) words(c, "Run!", [], 150, 110);
    if (this.phase === "out" && this.clock > 0.3) words(c, "All yours!", [], 150, 104);
  }
}
