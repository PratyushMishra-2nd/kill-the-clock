// Digit stops the fight and shows a film. The screen is the floor, every pixel is a bullet, and the star is your last death.
import { Act, ease, type At, type Steer } from "./act.ts";
import { words, type Ctx } from "./draw.ts";
import type { Fx } from "./fx.ts";
import { HZ, MID, SIZE, place, type Fight, type Self } from "./sim.ts";
import { sound, voice } from "./sound.ts";
import { dice } from "./wall.ts";

/** Pixels each way, and how far apart they are. */
export const SIDE = 72, PITCH = SIZE / SIDE, DOTS = SIDE * SIDE;
export const GATHER = 1.7, COUNT = 0.75, SHOW = 4.6, FACE = 1.5, BURN = 1.5, SWALLOW = 1.3;
/** A pixel this bright is a bullet. Anything darker is only light. */
export const HOT = 0.6;
const ZOOM = 3.3, SLOW = 0.62, WARN = 0.35, SCRATCH = 0.8;
/** The strokes of a digit on a clock like his: x and y from -1 to 1. */
const TOP = [-1, -1, 1, -1], MIDDLE = [-1, 0, 1, 0], LOW = [-1, 1, 1, 1], RIGHT = [1, -1, 1, 0], RIGHT2 = [1, 0, 1, 1], LEFT2 = [-1, 0, -1, 1];
const DIGITS = [[TOP, RIGHT, MIDDLE, RIGHT2, LOW], [TOP, RIGHT, MIDDLE, LEFT2, LOW], [RIGHT, RIGHT2]].map(d => d.map(s => s as [number, number, number, number]));
/** How far (x, y) is from the line between two points. */
function off(x: number, y: number, ax: number, ay: number, bx: number, by: number) { const dx = bx - ax, dy = by - ay, k = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - ax - dx * k, y - ay - dy * k); }
/** What a pixel shows: how bright, and in which colour. */
export type Light = "mint" | "white" | "red" | "dark";
export class Cinema extends Act {
  /** one for each pixel */
  readonly glow = new Float32Array(DOTS); readonly light: Light[] = Array(DOTS).fill("dark"); private star: Self; private end0: number; private last = 0; /** old film has scratches: x, and when each began */ private scratches: [number, number][] = [];
  constructor(fight: Fight, fx: Fx, bump: (n: number) => void) {
    super(fight, fx, bump); this.selves = false; this.star = fight.past.filter(s => s.died && !s.back).at(-1) ?? fight.past.at(-1) ?? fight.me; this.end0 = this.star.x.length - 1; this.go("gather"); sound("window");
  }
  /** Seconds since the film began. */
  get film() { return this.phase === "film" ? this.clock : this.phase === "gather" ? -1 : COUNT * 3 + SHOW + FACE; }
  /** The light at (x, y), measured from the middle of the screen, `f` seconds into the film. */
  shine(x: number, y: number, f: number): [number, Light] {
    if (f < 0) return [0.12, "dark"];
    if (f < COUNT * 3) { // three, two, one
      const n = Math.floor(f / COUNT), q = f - n * COUNT, r = Math.hypot(x, y), hand = q / COUNT * Math.PI * 2 - Math.PI / 2;
      for (const [a, b, c, d] of DIGITS[n]!) if (off(x, y, a * 125, b * 210, c * 125, d * 210) < 34) return [q < WARN ? 0.45 : 1, "mint"];
      return Math.abs(r - 340) < 8 || (r < 340 && off(x, y, 0, 0, Math.cos(hand) * 340, Math.sin(hand) * 340) < 7) ? [0.4, "mint"] : [0.12, "dark"];
    }
    const g = f - COUNT * 3;
    if (g < SHOW) { // the end of your last life, very close and very slow
      const s = this.star, at = Math.max(0, this.end0 - (SHOW - g) * SLOW * HZ), k = Math.min(this.end0, Math.floor(at)), t = at / HZ, sx = s.x[k]!, sy = s.y[k]!, back = Math.max(0, k - 14), cx = (sx + s.x[back]!) / 2, cy = (sy + s.y[back]!) / 2, fade = Math.min(1, g / 0.5), px = (sx - cx) * ZOOM, py = (sy - cy) * ZOOM;
      const dx = x - px, dy = y - py; let soon = false; if (Math.hypot(dx, dy) < 66) return Math.hypot(Math.abs(dx) - 23, dy + 10) < 12 ? [0.12, "dark"] : [fade < 1 ? 0.45 : 1, "white"];
      for (const b of this.near(t, cx, cy, g)) if (Math.hypot(x - b[0], y - b[1]) < b[2]) { if (fade === 1 && !b[3]) return [1, "red"]; soon = true; }
      return soon ? [0.45, "red"] : [0.12, "dark"];
    }
    const q = g - SHOW, r = Math.hypot(x, y), b = q < WARN ? 0.45 : 1; // your face, as it was
    if (Math.abs(r - 290) < 22) return [b, "white"]; for (const s of [-1, 1]) if (off(x, y, s * 105 - 48, -92, s * 105 + 48, 4) < 15 || off(x, y, s * 105 + 48, -92, s * 105 - 48, 4) < 15) return [b, "red"];
    return off(x, y, -80, 130, 80, 130) < 15 ? [b, "white"] : [0.12, "dark"];
  }
  private seen: { t: number; list: [number, number, number, boolean][] } = { t: -1, list: [] };
  /** The bullets around you at that moment, as big as they are on the screen, and whether one is too new to hurt. */
  private near(t: number, cx: number, cy: number, g: number) {
    if (this.seen.t !== t) { const list: [number, number, number, boolean][] = [], big = 0.4 * Math.min(1, Math.max(0, (g - SHOW + 0.8) / WARN)); for (const b of this.fight.level.bullets) { if (b.t0 > t) break; if (b.t1 < t) continue; const [x, y] = place(b, t), px = (x - cx) * ZOOM, py = (y - cy) * ZOOM; if (Math.abs(px) < 470 && Math.abs(py) < 470) list.push([px, py, b.r * ZOOM * (1 + big * Math.min(1, Math.max(0, (210 - Math.hypot(px, py)) / 60))), (t - b.t0) / SLOW < WARN]); } this.seen = { t, list }; }
    return this.seen.list;
  }
  protected run(dt: number, steer: Steer) {
    this.walk(dt, steer); const { phase, clock } = this;
    if (phase === "gather") { if (this.at(0.5, dt)) voice(2, "taunt"); if (clock > GATHER) this.go("film"); }
    if (phase === "film") {
      const n = Math.floor(clock / COUNT); if (n < 3 && (n !== this.last || clock - dt <= 0)) sound("tick"); this.last = n;
      if (this.at(COUNT * 3 + SHOW, dt)) { sound("died"); this.bump(0.6); }
      if (clock > COUNT * 3 && clock < COUNT * 3 + SHOW - 0.6 && clock - (this.scratches.at(-1)?.[1] ?? 0) > SCRATCH) this.scratches.push([this.x - MID, clock]); // always where you are
      for (let i = 0; i < DOTS; i++) { const [b, l] = this.shine((i % SIDE + 0.5) * PITCH - MID, (Math.floor(i / SIDE) + 0.5) * PITCH - MID, clock); this.glow[i] = b; this.light[i] = l; }
      for (const [x, t] of this.scratches) { const age = clock - t; if (age > 0.85) continue; for (let u = 0; u < SIDE; u++) if (Math.abs((u + 0.5) * PITCH - MID - x) < 17) for (let v = 0; v < SIDE; v++) { const i = v * SIDE + u; this.glow[i] = Math.max(this.glow[i]!, age < 0.5 ? 0.45 : 1); if (this.light[i] === "dark") this.light[i] = "white"; } }
      if (this.lit() && !this.struck()) return; if (clock > COUNT * 3 + SHOW + FACE) { this.go("burn"); sound("suck", BURN); }
    }
    if (phase === "burn" && clock > BURN) { this.go("swallow"); sound("gather"); }
    if (phase === "swallow") { if (this.at(SWALLOW - 0.25, dt)) { sound("chomp"); voice(2, "scream"); this.bump(1); this.fx.ring(MID, 40, 420, "#4ff0c0"); } if (clock > SWALLOW) { this.part = 0.25; this.over = true; } }
  }
  /** True if a bright pixel is on you. */
  lit() { for (const [a, b] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]] as const) { const u = Math.floor((this.x + a) / PITCH), v = Math.floor((this.y + b) / PITCH); if (this.glow[v * SIDE + u]! > HOT) return true; } return false; }
  /** When the fire reaches a pixel, in seconds. It starts in the middle and is never quite round. */
  burnt(i: number) { const x = (i % SIDE + 0.5) * PITCH - MID, y = (Math.floor(i / SIDE) + 0.5) * PITCH - MID, a = Math.atan2(y, x); return Math.max(0, Math.hypot(x, y) + Math.sin(a * 5) * 45 + Math.sin(a * 11 + 2) * 24 + dice(i, 3) * 40) / 560 * (BURN - 0.25); }
  override say(c: Ctx, _at: At) { if (this.phase === "gather" && ease(this.clock * 3) > 0.5) words(c, "Your last death!", ["Stay in the dark."], 400, 96); }
}
