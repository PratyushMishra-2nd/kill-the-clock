// An act is a scene in the middle of a fight. The 20 seconds stand still while it runs, and you still move.
import type { Ctx } from "./draw.ts";
import type { Fx } from "./fx.ts";
import { ME_R, SIZE, SPEED, type Fight } from "./sim.ts";

/** Asks where you want to go from (x, y), as a vector of length 0 to 1. `reach` is how far you can get this time. */
export type Steer = (x: number, y: number, reach: number) => [number, number];
export type At = (x: number, y: number) => [number, number];
export const ease = (k: number) => { const q = Math.min(1, Math.max(0, k)); return q * q * (3 - 2 * q); };
export abstract class Act {
  clock = 0; phase = ""; over = false;
  /** you were hit, and the life ends here */
  lost = false;
  /** the share of its health the clock loses when the act is over */
  part = 0;
  x: number; y: number; vx = 0; vy = 0;
  /** draw the selves and the bullets of the frozen fight as usual */
  selves = true; bullets = false;
  /** the moment of the loop to show, if it is not the one that is frozen */
  get when(): number | undefined { return undefined; }
  constructor(readonly fight: Fight, protected fx: Fx, protected bump: (n: number) => void) { [this.x, this.y] = fight.here; }
  protected go(phase: string) { this.phase = phase; this.clock = 0; }
  /** True once, in the frame in which the clock of this phase passes `t`. */
  protected at(t: number, dt: number) { return this.clock >= t && this.clock - dt < t; }
  protected walk(dt: number, steer: Steer, speed = SPEED, out = 0) {
    const [dx, dy] = steer(this.x, this.y, speed * dt), k = Math.max(1, Math.hypot(dx, dy)), l = this.fight.level, room = (v: number) => Math.min(SIZE - 14, Math.max(14, v));
    let x = room(this.x + dx / k * speed * dt), y = room(this.y + dy / k * speed * dt); const away = Math.hypot(x - l.x, y - l.y);
    if (away < out) { x = l.x + (x - l.x) / (away || 1) * out; y = l.y + (y - l.y) / (away || 1) * out; }
    const soft = Math.min(1, dt * 12); this.vx += ((x - this.x) / (dt || 1) - this.vx) * soft; this.vy += ((y - this.y) / (dt || 1) - this.vy) * soft; this.x = x; this.y = y;
  }
  /** Something touched you. A shield takes it once; otherwise the life is over. Returns true if you live. */
  protected struck(): boolean {
    if (this.safe > 0) return true; const s = this.fight.me.shields.find(s => s.broke === Infinity);
    if (s) { s.broke = this.fight.t; this.safe = 1.2; this.fx.ring(this.x, this.y, 130, "#7cc4ff"); this.fx.pop(this.x, this.y, "Saved!"); this.bump(0.5); return true; }
    this.lost = true; return false;
  }
  safe = 0;
  /** True if (x, y) with radius `r` touches you. */
  protected touches(x: number, y: number, r: number) { return Math.hypot(x - this.x, y - this.y) < r + ME_R; }
  update(dt: number, steer: Steer) { this.clock += dt; this.safe = Math.max(0, this.safe - dt); this.run(dt, steer); }
  protected abstract run(dt: number, steer: Steer): void;
  say(_c: Ctx, _at: At) { /* most acts explain themselves */ }
  /** A click, or Space or Enter. */
  press() { /* most acts need none */ }
  /** Puts away anything that would outlive the act. */
  end() { /* usually nothing */ }
}
