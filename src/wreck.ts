// The last two clocks are dead and 11,000 pieces lie about. Then the pieces remember you, and get up.
import { Act, ease, type At, type Steer } from "./act.ts";
import { words, hue, type Ctx } from "./draw.ts";
import type { Fx } from "./fx.ts";
import { HZ, ME_R, MID, SIZE, type Fight } from "./sim.ts";
import { Rubble } from "./rubble.ts";
import { sound } from "./sound.ts";
import { dice } from "./wall.ts";

export const PIECES = 11000, PILE = 4.4, RISE = 1.9, CRUMBLE = 1.1, OFF = 1.5;
const LAST = 13, BODY = 120, DOT = 5.6, GAP = 9, SHOT = 1300;
/** The numbers it throws, three dots wide and five high. */
const ROWS: Record<string, string> = { 0: "111101101101111", 1: "010110010010111", 2: "111001111100111", 3: "111001111001111", 4: "101101111001001", 5: "111100111001111", 6: "111100111101111", 7: "111001010010010", 8: "111101111101111", 9: "111101111001111" };
const SHAPES = Array.from({ length: 13 }, (_, n) => { const s = String(n), out: [number, number][] = []; [...s].forEach((d, j) => [...ROWS[d]!].forEach((on, k) => { if (on === "1") out.push([(k % 3 - 1 + (j - (s.length - 1) / 2) * 4) * GAP, (Math.floor(k / 3) - 2) * GAP]); })); return out; });
export interface Numeral { x: number; y: number; vx: number; vy: number; n: number }
/** Where the dots of a number are, from its middle. They are what you see and what hits you. */
export const dots = (n: number) => SHAPES[n]!;
export type Part = "body" | "eye" | "rim" | "hand" | "gun";
export class Wreck extends Act {
  readonly rubble: Rubble; readonly parts: Part[] = []; private spot = new Float32Array(PIECES * 3); private from = new Float32Array(PIECES * 3); /** 1 while a piece is part of the giant */ readonly held = new Uint8Array(PIECES); private rank = new Float32Array(PIECES);
  hp = 1; time = 0; hot: Numeral[] = []; shots: { x: number; y: number; vx: number; vy: number; color: string }[] = []; crew: { a: number; far: number }[];
  /** where the giant stands, and later the small clock that is left of it */
  him = { x: MID, y: MID - 60 }; flight = { vx: 0, vy: 0 }; private volley = 0; private fire = 1; private shoot = 0; private walked = 0; shiver = 0;
  constructor(fight: Fight, fx: Fx, bump: (n: number) => void) {
    super(fight, fx, bump); this.selves = false; const l = fight.level; this.rubble = new Rubble(PIECES, l.x - MID, l.y - MID, 520); this.crew = Array.from({ length: Math.min(9, Math.max(5, fight.past.length)) }, (_, i) => ({ a: i * 2.4, far: 250 + (i % 3) * 50 }));
    for (let i = 0; i < PIECES; i++) {
      this.rank[i] = dice(i, 11); const k = i % 100; this.parts.push(k < 74 ? "body" : k < 82 ? "eye" : k < 86 ? "rim" : k < 90 ? "hand" : "gun");
      const y = 1 - 2 * dice(i, 19), a = dice(i, 20) * 6.2832, r = Math.sqrt(1 - y * y); this.spot.set([Math.cos(a) * r * BODY, y * BODY, Math.sin(a) * r * BODY], i * 3);
    }
    this.go("pile"); sound("impact", 1); bump(1);
  }
  get size() { return 0.55 + 0.45 * this.hp; }
  /** Where piece `i` belongs in the giant, from the middle of the arena. */
  private place(i: number, out: Float32Array) {
    const s = this.size, kind = this.parts[i]!, X = this.him.x - MID, Z = this.him.y - MID, high = (BODY + 6) * s + Math.abs(Math.sin(this.walked * 7)) * 9; let x = this.spot[i * 3]!, y = this.spot[i * 3 + 1]!, z = this.spot[i * 3 + 2]!;
    if (kind === "gun") { const a = Math.atan2(this.y - this.him.y, this.x - this.him.x), long = 95 + dice(i, 12) * 125, q = dice(i, 13) * 6.2832, u = Math.cos(q) * 27; y = Math.sin(q) * 27 - 6; x = Math.cos(a) * long - Math.sin(a) * u; z = Math.sin(a) * long + Math.cos(a) * u; }
    else if (kind !== "body") { // the eyes look up at you, and time goes round in them
      const e = i % 2 ? 1 : -1, r = kind === "rim" ? 33 : Math.sqrt(dice(i, 14)) * 30, q = kind === "hand" ? this.time * (i % 4 < 2 ? 5 : 0.8) * e : dice(i, 15) * 6.2832, d = kind === "hand" ? dice(i, 14) * (i % 4 < 2 ? 27 : 18) : r, u = Math.cos(q) * d, v = Math.sin(q) * d, up = kind === "eye" ? 0 : 7;
      x = e * 43 + u; y = 98 + up - v * 0.62; z = 58 + up * 0.7 + v * 0.78;
    }
    out[0] = X + x * s; out[1] = high + y * s; out[2] = Z + z * s;
  }
  private spare = new Float32Array(3);
  private pieces(dt: number) {
    const p = this.rubble.p, plough = this.phase === "pile" ? 46 : 34; this.rubble.update(dt, this.x - MID, this.y - MID, plough); if (this.phase === "pile") return;
    const up = this.phase === "rise", stay = this.phase === "fight" ? this.hp * 0.94 + 0.06 : up ? 1 : 0, o = this.spare;
    for (let i = 0; i < PIECES; i++) {
      const j = i * 6; if (this.rank[i]! < stay && this.held[i] !== 2) {
        this.place(i, o); let k = 1; if (up) { k = ease((this.clock - dice(i, 16) * 0.7) / 1.1); const f = i * 3; o[0] = this.from[f]! + (o[0]! - this.from[f]!) * k; o[1] = this.from[f + 1]! + (o[1]! - this.from[f + 1]!) * k + Math.sin(k * Math.PI) * 120; o[2] = this.from[f + 2]! + (o[2]! - this.from[f + 2]!) * k; }
        const back = Math.min(1, dt * 26); for (let d = 0; d < 3; d++) { p[j + d] = up ? o[d]! : p[j + d]! + (o[d]! - p[j + d]!) * back; p[j + 3 + d] = 0; } this.held[i] = 1;
      } else if (this.held[i] === 1) { // knocked off for good
        this.held[i] = 2; const x = p[j]! - (this.him.x - MID), z = p[j + 2]! - (this.him.y - MID), d = Math.hypot(x, z) || 1, v = 120 + dice(i, 17) * 330; p[j + 3] = x / d * v; p[j + 4] = 120 + dice(i, 18) * 420; p[j + 5] = z / d * v;
      }
    }
  }
  /** One of the selves around the giant. */
  stand(i: number) { const c = this.crew[i]!, a = c.a + this.time * 0.3, x = MID + Math.cos(a) * c.far, y = MID + Math.sin(a) * c.far; return { x, y }; }
  protected run(dt: number, steer: Steer) {
    this.time += dt; this.shiver = Math.max(0, this.shiver - dt * 3); const { phase, clock, him } = this, near = 40;
    this.walk(dt, steer); this.pieces(dt);
    if (phase === "pile") {
      if (clock > PILE - 1.3) { const p = this.rubble.p; for (let n = 0; n < 260; n++) { const i = Math.floor(Math.random() * PIECES) * 6; if (p[i + 1]! < 80) p[i + 4] = 90 + Math.random() * 150; } this.bump(0.12); } // they twitch
      if (clock > PILE) { for (let i = 0; i < PIECES; i++) for (let d = 0; d < 3; d++) this.from[i * 3 + d] = this.rubble.p[i * 6 + d]!; const away = this.y < MID ? 1 : -1; this.him = { x: MID, y: MID + away * 150 }; this.go("rise"); sound("suck", RISE); }
      return;
    }
    if (phase === "rise") { if (clock > RISE) { this.go("fight"); sound("slam"); this.bump(1); this.fx.ring(him.x, him.y, 420, "#fff"); } }
    if (phase === "fight") this.brawl(dt);
    if (phase === "crumble" && clock > CRUMBLE) { this.go("tiny"); sound("bell"); }
    if (phase === "tiny") { // small, ashamed, and still ringing
      const dx = him.x - this.x, dy = him.y - this.y, d = Math.hypot(dx, dy) || 1, r = this.flight, flee = d < 260 ? 1 : 0.15, edge = (v: number) => v < 90 ? 1 : v > SIZE - 90 ? -1 : 0, k = Math.min(1, dt * 5);
      r.vx += ((dx / d * flee + edge(him.x) * 1.2) * 215 - r.vx) * k; r.vy += ((dy / d * flee + edge(him.y) * 1.2) * 215 - r.vy) * k; const keep = (v: number) => Math.min(SIZE - 40, Math.max(40, v)); him.x = keep(him.x + r.vx * dt); him.y = keep(him.y + r.vy * dt);
      if (d < near) { this.go("off"); sound("press"); this.fx.ring(him.x, him.y, 120, "#fff"); }
    }
    if (phase === "off" && clock > OFF) this.over = true;
  }
  private brawl(dt: number) {
    const { him, fight } = this, path = fight.me, n = path.x.length - 1; this.walked += dt * 0.55; this.fire -= dt; this.shoot -= dt;
    const u = this.walked * HZ % (n * 2 || 1), k = Math.min(n, Math.floor(u > n ? n * 2 - u : u)), to = { x: MID + (path.x[k]! - MID) * 0.72, y: MID + (path.y[k]! - MID) * 0.72 }, soft = Math.min(1, dt * 2.2); // your last run, giant size
    him.x += (to.x - him.x) * soft; him.y += (to.y - him.y) * soft;
    if (this.fire <= 0) {
      this.volley++; const wild = this.hp < 0.5, a = Math.atan2(this.y - him.y, this.x - him.x); this.fire = wild ? 0.95 : 1.25; this.bump(0.15);
      if (this.volley % 3) for (let i = 0; i < 5; i++) { const b = a + (i - 2) * 0.24, v = wild ? 270 : 235; this.hot.push({ x: him.x + Math.cos(a) * 190 * this.size, y: him.y + Math.sin(a) * 190 * this.size, vx: Math.cos(b) * v, vy: Math.sin(b) * v, n: i + 1 }); }
      else for (let i = 1; i < 13; i++) { const b = (i - 3) * Math.PI / 6; this.hot.push({ x: him.x + Math.cos(b) * 130 * this.size, y: him.y + Math.sin(b) * 130 * this.size, vx: Math.cos(b) * 165, vy: Math.sin(b) * 165, n: i }); } // a whole clock face
    }
    if (this.shoot <= 0) {
      this.shoot = 0.13; const all = [{ x: this.x, y: this.y, color: "#ffffff" }, ...this.crew.map((_, i) => ({ ...this.stand(i), color: hue(i) }))].filter((_, i) => i === 0 || (i + Math.floor(this.time * 7.7)) % 3 === 0);
      for (const p of all) { const dx = him.x - p.x, dy = him.y - p.y, d = Math.hypot(dx, dy) || 1; this.shots.push({ ...p, vx: dx / d * SHOT, vy: dy / d * SHOT }); }
    }
    for (const list of [this.hot, this.shots]) for (const b of list) { b.x += b.vx * dt; b.y += b.vy * dt; }
    this.hot = this.hot.filter(b => Math.abs(b.x - MID) < 440 && Math.abs(b.y - MID) < 440);
    this.shots = this.shots.filter(b => {
      if (Math.hypot(b.x - him.x, b.y - him.y) > BODY * this.size * 0.8) return Math.abs(b.x - MID) < 900 && Math.abs(b.y - MID) < 900;
      this.hp -= (b.color === "#ffffff" ? 0.45 : 0.55 / (this.crew.length / 3)) * 0.13 / LAST; this.shiver = 1; return false;
    });
    if (!this.safe && (Math.hypot(this.x - him.x, this.y - him.y) < BODY * this.size * 0.9 + ME_R || this.hot.some(b => dots(b.n).some(([x, y]) => this.touches(b.x + x, b.y + y, DOT))))) {
      this.safe = 1.6; this.crew.push({ a: Math.atan2(this.y - MID, this.x - MID) - this.time * 0.3, far: 270 }); sound("died"); this.bump(0.8); this.fx.ring(this.x, this.y, 170, "#fff"); this.fx.burst(this.x, this.y, 30, "#fff", 420); this.fx.pop(this.x, this.y, "One more of you!");
    }
    if (this.hp <= 0) { this.hp = 0; this.hot = []; this.shots = []; this.go("crumble"); sound("impact", 1); this.bump(1); for (let i = 0; i < 4; i++) this.fx.ring(him.x, him.y, 560 - i * 110, i % 2 ? "#ffd45e" : "#fff", 0.8, i * 0.08); }
  }
  override press() { if (this.phase === "pile" && this.clock > 1 && this.clock < PILE - 1.3) this.clock = PILE - 1.3; }
  override say(c: Ctx, _at: At) {
    if (this.phase === "pile" && this.clock > 0.9 && this.clock < PILE - 1.3) words(c, "It's over.", [], 150, 92);
    if (this.phase === "rise") words(c, "Or is it?", [], 150, 92);
    if (this.phase === "fight" && this.clock < 2.4) words(c, "", ["It moves like you did."], 90);
    if (this.phase === "tiny") words(c, "Switch it off.", [], 150, 84);
    if (this.phase === "off" && this.clock > 0.35) words(c, "Click.", [], 150, 84);
  }
}
