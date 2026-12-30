// The mutiny. Your past selves have had enough: they become one giant you, and it knows every place you ever go.
import { Act, ease, type At, type Steer } from "./act.ts";
import { words, type Ctx } from "./draw.ts";
import type { Fx } from "./fx.ts";
import { HZ, MID, SIZE, type Fight } from "./sim.ts";
import { sound } from "./sound.ts";
import { storm } from "./storm.ts";
import { dice } from "./wall.ts";

export const BODY = 1700, HAND = 330, ALL = BODY + HAND * 2, FIST = 84, CELLS = 16, SLAMS = 7;
const CELL = SIZE / CELLS, TILE = CELL / 2;
/** Where the giant stands, how big its body is, and how big a fist. Fists hit exactly what their ring shows. */
export const GIANT = { x: 0, h: 235, z: -395, r: 180 };
interface Blow { x: number; y: number; left: boolean; at: number; done: boolean }
export class Mutiny extends Act {
  /** the squares you walk on most, as x and y of their middles */
  readonly hot: [number, number][];
  /** place (x, height, and speeds) of every self in the giant, and its place on a ball */
  readonly p = new Float32Array(ALL * 4); readonly ball = new Float32Array(ALL * 2); readonly deep = new Float32Array(ALL); readonly start = new Float32Array(ALL);
  /** when each self fell off, or -1 */
  readonly loose = new Float32Array(ALL).fill(-1);
  blows: Blow[] = []; misses = 0; time = 0; fists = [{ x: -250, h: 260, z: -300 }, { x: 250, h: 260, z: -300 }];
  private next = 0.5; private owed = 0;
  constructor(fight: Fight, fx: Fx, bump: (n: number) => void, again: boolean) {
    super(fight, fx, bump); const heat = new Float32Array(CELLS * CELLS);
    for (const s of fight.everyone) for (let i = 0; i < s.x.length; i += HZ / 10) { const c = Math.min(CELLS - 1, Math.floor(s.x[i]! / CELL)), r = Math.min(CELLS - 1, Math.floor(s.y[i]! / CELL)); heat[r * CELLS + c]! += 1; }
    // Never more than half of the floor, so there is always somewhere you have not been.
    const order = [...heat.keys()].filter(i => heat[i]! > 0).sort((a, b) => heat[b]! - heat[a]!).slice(0, CELLS * CELLS * 0.42);
    this.hot = order.map(i => [(i % CELLS) * CELL + TILE, Math.floor(i / CELLS) * CELL + TILE]);
    for (let i = 0; i < ALL; i++) {
      const n = i < BODY ? BODY : HAND, k = i < BODY ? i : (i - BODY) % HAND, h = 1 - 2 * (k + 0.5) / n, q = Math.sqrt(1 - h * h), a = k * 2.39996;
      this.ball[i * 2] = Math.cos(a) * q; this.ball[i * 2 + 1] = h; this.deep[i] = Math.sin(a) * q;
      const b = dice(i, 1) * 6.2832, r = 420 + dice(i, 2) * 500; this.p[i * 4] = Math.cos(b) * r; this.p[i * 4 + 1] = 14; this.start[i] = Math.sin(b) * r;
    }
    this.go(again ? "melt" : "quiet"); if (!again) sound("hush");
  }
  /** How far each self has run from where it stood into the giant. */
  joined(i: number) { return this.phase === "melt" ? ease((this.clock - dice(i, 3) * 0.7) / 1.1) : 1; }
  protected run(dt: number, steer: Steer) {
    this.time += dt; this.walk(dt, steer, undefined, 112); const { phase, clock } = this;
    if (phase === "quiet") { if (this.at(0.7, dt) || this.at(1.15, dt)) sound("tick"); if (clock > 1.9) { this.go("melt"); sound("low"); } return; }
    this.selves = false;
    for (this.owed = Math.min(0.1, this.owed + dt); this.owed >= 1 / HZ; this.owed -= 1 / HZ) {
      const soft = phase === "melt" && clock < 1.4, pull = soft ? 26 : 210, drag = soft ? 0.9 : 0.8;
      storm.swarm(this.p.subarray(0, BODY * 4), this.ball.subarray(0, BODY * 2), GIANT.x + Math.sin(this.time * 2.2) * 12, GIANT.h + Math.sin(this.time * 4.4) * 7, GIANT.r, pull, drag, 1 / HZ);
      this.fists.forEach((f, i) => { const a = BODY + i * HAND; storm.swarm(this.p.subarray(a * 4, (a + HAND) * 4), this.ball.subarray(a * 2, (a + HAND) * 2), f.x, f.h, FIST - 10, soft ? 26 : 700, soft ? 0.9 : 0.62, 1 / HZ); });
    }
    if (phase === "melt") { if (this.at(1.3, dt)) { sound("slam"); this.bump(0.9); } if (clock > 1.9) this.go("fight"); }
    if (phase === "fight") this.brawl(dt);
    if (phase === "back") {
      if (this.at(0.5, dt)) sound("won"); for (const t of [0.7, 0.85, 1, 1.15, 1.3]) if (this.at(t, dt)) { sound("boom"); this.bump(0.5); this.fx.ring(MID, MID, 300 + t * 160, "#ffd45e"); this.fx.burst(MID, MID, 26, ["#fff", "#5ce1e6", "#ffe45c", "#b69cff", "#8cf07a"], 640, { life: 0.7 }); }
      if (clock > 2) { this.part = 0.26; this.over = true; }
    }
  }
  private brawl(dt: number) {
    if (this.misses >= SLAMS) { this.go("back"); this.blows = []; this.fall(1); return; }
    const busy = this.blows.length; if (this.clock > this.next && busy < 2) {
      // It aims for where you are going, but only at places where you have been before.
      const px = this.x + this.vx * 0.4, py = this.y + this.vy * 0.4; let best = 1e9, to = this.hot[0] ?? [MID, 700];
      for (const h of this.hot) { const d = Math.hypot(h[0] - px, h[1] - py) + (Math.hypot(h[0] - MID, h[1] - MID) < 130 ? 400 : 0); if (d < best) { best = d; to = h; } }
      const left = this.blows.length ? !this.blows[0]!.left : to[0] < MID; this.blows.push({ x: to[0], y: to[1], left, at: this.clock + 0.85, done: false }); this.next = this.clock + 0.95 - this.misses * 0.05; sound("whoosh");
    }
    for (const b of this.blows) if (!b.done && this.clock >= b.at) {
      b.done = true; sound("stomp"); this.bump(0.8); this.fx.ring(b.x, b.y, 230, "#fff", 0.5); this.fx.burst(b.x, b.y, 24, ["#fff", "#ffd45e"], 380);
      if (this.touches(b.x, b.y, FIST)) { if (!this.struck()) return; }
      else { this.misses++; this.fall(this.misses / (SLAMS + 1)); }
    }
    this.blows = this.blows.filter(b => this.clock < b.at + 0.35);
    this.fists.forEach((f, i) => {
      const b = this.blows.find(b => b.left === !i), home = { x: i ? 265 : -265, h: 270 + Math.sin(this.time * 3 + i * 2) * 20, z: -290 }, down = b ? b.at - this.clock : 9, k = Math.min(1, dt * (down < 0.12 ? 30 : 9));
      const to = !b ? home : { x: b.x - MID, h: down > 0.1 ? 300 : FIST - 20, z: b.y - MID - (down > 0.1 ? 60 : 0) }; f.x += (to.x - f.x) * k; f.h += (to.h - f.h) * k; f.z += (to.z - f.z) * k;
    });
  }
  /** Shakes selves off until `share` of them are loose. */
  private fall(share: number) { for (let i = 0; i < ALL; i++) if (this.loose[i]! < 0 && dice(i, 5) < share) this.loose[i] = this.time; }
  override say(c: Ctx, _at: At) {
    if (this.phase === "quiet" && this.clock > 0.5) words(c, "", ["They have stopped shooting."], 120);
    if (this.phase === "melt") words(c, "Mutiny!", [], 130, 110);
    if (this.phase === "fight" && this.misses < 3) words(c, "", ["It knows where you walk. Go where you never go."], 0);
    if (this.phase === "back") words(c, "They're back!", [], 130, 100);
  }
}
