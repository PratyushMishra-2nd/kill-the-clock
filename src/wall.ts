// The brink. Time stops, thousands of bullets fill the arena, and you touch exactly one of them.
import { INK } from "./boss.ts";
import { BULLET, circle, stamp, words, type Ctx } from "./draw.ts";
import { BOSS_R, HZ, MID, SIZE, SPEED, type Level } from "./sim.ts";
import { storm } from "./storm.ts";

const GAP = 9.6, POCKET = 62, GOLD_AT = 46, TOUCH = 27, SPREAD = 2.5;
export const SCREAM = 1.5, HUSH = 0.35, SHAPE = 1.7, SLAM = 0.55;
type Phase = "scream" | "wait" | "chain" | "shape" | "slam" | "over";
export class Wall {
  phase: Phase = "scream";
  /** seconds in this phase */
  clock = 0;
  /** where you stand while time is stopped */
  x: number; y: number;
  readonly n: number;
  lit = 0;
  readonly xy: Float32Array; readonly hit: Float32Array; readonly from: Uint32Array; readonly bits: Float32Array; readonly you: Float32Array; readonly gold: number;
  private owed = 0; private pics?: CanvasImageSource[];
  constructor(readonly level: Level, readonly x0: number, readonly y0: number) {
    this.x = x0; this.y = y0;
    const spots: number[] = [], clocks = level.ghost ? [level, level.ghost] : [level], free = (x: number, y: number) => clocks.every(o => Math.hypot(x - o.x, y - o.y) > BOSS_R + 14);
    for (let y = 10, row = 0; y < SIZE - 8; y += GAP * 0.87, row++) for (let x = 10 + (row % 2) * GAP / 2; x < SIZE - 8; x += GAP) {
      const k = spots.length, px = x + Math.sin(k * 12.9) * 2, py = y + Math.sin(k * 78.2) * 2;
      if (free(px, py) && Math.hypot(px - x0, py - y0) > POCKET) spots.push(px, py);
    }
    // The one that matters goes where there is room for it: not in a wall, not in the clock.
    let best = -1e9, gx = x0, gy = y0;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, x = x0 + Math.cos(a) * GOLD_AT, y = y0 + Math.sin(a) * GOLD_AT, room = Math.min(x, y, SIZE - x, SIZE - y, ...clocks.map(o => Math.hypot(x - o.x, y - o.y) - BOSS_R));
      if (room > best) { best = room; gx = x; gy = y; }
    }
    spots.push(gx, gy);
    this.xy = new Float32Array(spots); this.n = spots.length / 2; this.gold = this.n - 1;
    this.hit = new Float32Array(this.n); this.from = new Uint32Array(this.n); this.bits = new Float32Array(this.n * 4); this.you = giant(this.n);
  }
  private go(p: Phase) { this.phase = p; this.clock = 0; }

  /** Moves everything on. Says so when a new part begins. */
  update(dt: number, dx: number, dy: number): Phase | null {
    this.clock += dt; const was = this.phase, g = this.gold * 2;
    if (was === "scream") { if (this.clock >= SCREAM) this.go("wait"); }
    if (was === "scream" || was === "wait") {
      const k = Math.max(1, Math.hypot(dx, dy)); let x = this.x + dx / k * SPEED * 0.6 * dt, y = this.y + dy / k * SPEED * 0.6 * dt;
      const far = Math.hypot(x - this.x0, y - this.y0), max = POCKET - 18; if (far > max) { x = this.x0 + (x - this.x0) * max / far; y = this.y0 + (y - this.y0) * max / far; }
      this.x = Math.min(SIZE - 14, Math.max(14, x)); this.y = Math.min(SIZE - 14, Math.max(14, y));
    }
    if (was === "wait") {
      const gx = this.xy[g]! - this.x, gy = this.xy[g + 1]! - this.y, d = Math.hypot(gx, gy);
      if (d < TOUCH) this.touch();
      else if (this.clock > 4) { this.xy[g]! -= gx / d * 30 * dt; this.xy[g + 1]! -= gy / d * 30 * dt; } // it comes to you if you wait
    }
    if (was === "chain") {
      this.lit = 0; for (const h of this.hit) if (h <= this.clock) this.lit++;
      if (this.clock > SPREAD + HUSH) { for (let i = 0; i < this.n; i++) { this.bits[i * 4] = this.xy[i * 2]!; this.bits[i * 4 + 1] = this.xy[i * 2 + 1]!; } this.go("shape"); }
    }
    if (was === "shape" || was === "slam") {
      const slam = was === "slam", back = Math.min(1, dt * 6); this.x += (this.x0 - this.x) * back; this.y += (this.y0 - this.y) * back;
      for (this.owed += dt; this.owed >= 1 / HZ; this.owed -= 1 / HZ) storm.swarm(this.bits, this.you, slam ? this.level.x : MID, slam ? this.level.y : MID, slam ? 6 : 300, slam ? 260 : 46, slam ? 0.86 : 0.88, 1 / HZ);
      if (this.clock > (slam ? SLAM : SHAPE)) this.go(slam ? "over" : "slam");
    }
    return this.phase === was ? null : this.phase;
  }
  private touch() {
    this.go("chain");
    // The gold one always reaches its neighbours: it sits inside the pocket, so its first jump may be longer.
    const reach = 2 * GAP; let from = this.gold;
    if (storm.chain(this.xy, this.hit, this.from, from, reach, 7) < this.n * 0.9) {
      let near = Infinity; for (let i = 0; i < this.gold; i++) { const d = Math.hypot(this.xy[i * 2]! - this.x, this.xy[i * 2 + 1]! - this.y); if (d < near) { near = d; from = i; } }
      storm.chain(this.xy, this.hit, this.from, from, reach, 7); this.hit[this.gold] = 0;
    }
    let last = 0; for (const h of this.hit) if (h < 1e5 && h > last) last = h;
    for (let i = 0; i < this.n; i++) this.hit[i] = Math.min(SPREAD, this.hit[i]! * SPREAD / last);
  }

  draw(c: Ctx, calm: boolean) {
    const [red, gold] = this.pics ??= [stamp(20, c => { circle(c, 0, 0, 5.6, INK); circle(c, 0, 0, 4.2, BULLET); circle(c, 0, 0, 1.9, "#fff1e8"); }), stamp(20, c => { circle(c, 0, 0, 5.6, INK); circle(c, 0, 0, 4.4, "#ffd45e"); circle(c, 0, 0, 2, "#fff"); })] as const;
    const { xy, clock, phase, level } = this, put = (pic: CanvasImageSource, x: number, y: number, s = 20) => c.drawImage(pic, x - s / 2, y - s / 2, s, s);
    c.save(); c.beginPath(); c.roundRect(0, 0, SIZE, SIZE, 28); c.clip();
    if (phase === "shape" || phase === "slam") for (let i = 0; i < this.n; i++) put(gold!, this.bits[i * 4]!, this.bits[i * 4 + 1]!);
    else if (phase === "scream") for (let i = 0; i < this.gold; i++) {
      const side = level.ghost && xy[i * 2]! < MID ? level.ghost : level, dx = xy[i * 2]! - side.x, dy = xy[i * 2 + 1]! - side.y, k = Math.min(1, Math.max(0, (clock - 0.15 - Math.hypot(dx, dy) / 900) / 0.4)), q = 1 - (1 - k) ** 3;
      if (k > 0) put(red!, side.x + dx * q, side.y + dy * q);
    } else {
      if (phase === "chain") { // lightning along the newest links
        c.strokeStyle = "#fff"; c.lineWidth = 3; c.beginPath();
        for (let i = 0; i < this.n; i++) { const h = this.hit[i]!, j = this.from[i]!; if (j < this.n && h <= clock && h > clock - 0.09) { c.moveTo(xy[j * 2]!, xy[j * 2 + 1]!); c.lineTo(xy[i * 2]!, xy[i * 2 + 1]!); } }
        c.stroke();
      }
      for (let i = 0; i < this.gold; i++) { const age = phase === "chain" ? clock - this.hit[i]! : -1; put(age >= 0 ? gold! : red!, xy[i * 2]!, xy[i * 2 + 1]!, age >= 0 && age < 0.15 ? 34 - age * 90 : 20); }
      const s = 1 + (calm ? 0 : Math.sin(clock * 9) * 0.2); put(gold!, xy[this.gold * 2]!, xy[this.gold * 2 + 1]!, 46 * s);
      if (phase === "wait") { c.strokeStyle = "#ffd45e"; c.lineWidth = 4; c.beginPath(); c.arc(xy[this.gold * 2]!, xy[this.gold * 2 + 1]!, 17 + (clock * 1.4 % 1) * 24, 0, 7); c.globalAlpha = 1 - clock * 1.4 % 1; c.stroke(); c.globalAlpha = 1; }
    }
    c.restore();
    this.say(c);
  }
  say(c: Ctx, low = false) {
    if (this.phase === "wait" && this.clock > 0.3) words(c, "Touch one.", [], low || this.y0 < 300 ? (low ? 735 : 640) : 170, 84);
  }
}
/** Points that fill a giant you: round, with two eyes and a smile left open. */
function giant(n: number): Float32Array {
  const out = new Float32Array(n * 2); let k = 0;
  const open = (x: number, y: number) => Math.hypot(x + 0.34, y + 0.16) < 0.15 || Math.hypot(x - 0.34, y + 0.16) < 0.15 || (y > 0.12 && Math.abs(Math.hypot(x, y - 0.1) - 0.45) < 0.055);
  for (let i = 0; k < n; i++) { const r = Math.sqrt((i + 0.5) / (n * 1.13)), a = i * 2.39996, x = Math.cos(a) * r, y = Math.sin(a) * r; if (!open(x, y)) { out[k * 2] = x; out[k * 2 + 1] = y; k++; } }
  return out;
}
