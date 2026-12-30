// Every bullet comes home. The clock has one tick left, and all it ever fired flies back into it.
import type { Fx } from "./fx.ts";
import { place, type Level } from "./sim.ts";
import { sound, voice } from "./sound.ts";

/** when the bullets turn gold, when they start back, when the last one lands, and when it all bursts */
export const GILD = 0.95, BACK = 1.75, LANDED = 5.1, BURST = 5.75;
const FAR = 1250;
const ease = (k: number) => { const q = Math.min(1, Math.max(0, k)); return q * q * (3 - 2 * q); };
export class Home {
  clock = 0; private beats = 0; private layers: number;
  /** `t` is the moment of the fight at which the clock fell. */
  constructor(readonly level: Level, readonly t: number, private who: number, private fx: Fx, private bump: (n: number) => void) { this.layers = Math.min(24, Math.max(8, Math.ceil(5200 / level.bullets.length))); }
  get over() { return this.clock >= BURST; }
  /** 0 to 1: how full of bullets the clock is */
  get full() { return ease((this.clock - BACK - 0.9) / (LANDED - BACK - 0.9)); }
  update(dt: number) {
    const was = this.clock, now = this.clock += dt, at = (t: number) => was < t && now >= t, l = this.level;
    const gap = now < BACK ? 0.62 : 0.62 - this.full * 0.45; if ((this.beats += dt) > gap) { this.beats = 0; sound("heart", this.full); if (now > BACK) this.bump(0.12 + this.full * 0.35); }
    if (at(GILD)) { sound("gather"); this.fx.ring(l.x, l.y, 700, "#ffd45e", 0.9); }
    if (at(BACK)) sound("suck", LANDED - BACK);
    if (at(1.2)) voice(this.who, "taunt"); if (at(3.6)) voice(this.who, "scream");
    if (at(LANDED)) { sound("hush"); this.fx.ring(l.x, l.y, 200, "#fff", 0.5); }
  }
  /** Calls `add` with the place, size and colour (0 red to 1 gold) of every bullet. */
  each(add: (x: number, y: number, size: number, gold: number) => void) {
    const l = this.level, c = this.clock, from = Math.max(this.t, 9), run = Math.min(1, Math.max(0, (c - BACK) / (LANDED - BACK))), back = run * run * 0.65 + run * 0.35;
    for (let n = 0; n < this.layers; n++) {
      const show = n ? ease((c - GILD) / 0.8 - (n % 3) * 0.12) : 1; if (show <= 0) continue; // the shots of older loops appear beside the newest
      const start = n ? Math.max(3, from - n * 0.7) : this.t, t = start - (start - 0.95) * back, turn = n * 0.698 + (n ? back * (n % 2 ? 1.1 : -1.1) : 0), co = Math.cos(turn), si = Math.sin(turn);
      for (const b of l.bullets) {
        if (b.t0 > t) break;
        if ((b.hold || b.back) && b.t1 < t || (!n && c < BACK && b.t1 < t)) continue;
        const [x, y] = place(b, t), dx = x - l.x, dy = y - l.y; if (dx * dx + dy * dy > FAR * FAR) continue;
        add(l.x + dx * co - dy * si, l.y + dx * si + dy * co, b.r * show, n ? 1 : ease((c - GILD) / 0.5));
      }
    }
  }
}
