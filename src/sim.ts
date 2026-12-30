// The fight. Everything here is a function of time, so time can run backwards and past selves replay exactly.
export const SIZE = 800, MID = SIZE / 2, HZ = 60, LOOP = 20, TICKS = LOOP * HZ;
export const BOSS_R = 78, SPEED = 430, HIT_R = 6, SHOT_SPEED = 900, SAFE = 1, ORB_R = 34, NEAR = 115, GRACE = 1.2;
/** A fallen past self leaves a small rocket for this long. Only the newest few do. */
export const DROP_TIME = 5, DROPS = 3;

/** Moves in polar form around (ox, oy). `hold` stops it at that radius; `back` sends it out that far and home again. */
export interface Bullet { t0: number; t1: number; ox: number; oy: number; r0: number; a: number; speed: number; spin: number; hold: number; back: number; r: number }
/** A clock hand that burns. `on` is when it starts to hurt; it is shown faintly for a second before. */
export interface Hand { on: number; angle: number; speed: number; length: number; swing?: number }
export type OrbKind = "triple" | "shield" | "rocket";
export interface Orb { t0: number; x: number; y: number; kind: OrbKind }
/** `stars` is the most selves allowed for three and for two stars; `volleys` is when rings fire, so the rim can warn. */
export interface Level { name: string; hp: number; stars: [number, number]; volleys: number[]; bullets: Bullet[]; hands: Hand[]; orbs: Orb[] }
export interface Shot { t: number; hit: number; x: number; y: number; power: number; kind: "shot" | "triple" | "rocket" | "drop" }
export interface Self {
  x: number[]; y: number[]; shots: Shot[]; died: boolean;
  picks: { orb: number; t: number }[];
  /** rockets taken from fallen past selves, by index */
  claims: { from: number; t: number }[];
  /** each shield: when it went up, and when it broke */
  shields: { up: number; broke: number }[];
  triple: number;
}

const TAU = Math.PI * 2;
class Score {
  b: Bullet[] = [];
  add(t0: number, a: number, speed: number, o: Partial<Bullet> = {}) {
    const r0 = o.r0 ?? BOSS_R, reach = o.ox === undefined ? 585 : 1000;
    this.b.push({ t0, t1: t0 + (reach - r0) / speed, ox: MID, oy: MID, r0, a, speed, spin: 0, hold: 0, back: 0, r: 8, ...o });
  }
  ring(from: number, to: number, every: number, count: number, speed: number, gap = 0, spin = 0) {
    for (let t = from, k = 0; t < to; t += every, k++)
      for (let i = gap; i < count; i++) this.add(t, (i + (k % 2) / 2) / count * TAU + (gap ? k * 0.9 : 0), speed, { spin: k % 2 ? -spin : spin });
  }
  spiral(from: number, to: number, every: number, arms: number, turn: number, speed: number, spin = 0) {
    for (let t = from, k = 0; t < to; t += every, k++) for (let i = 0; i < arms; i++) this.add(t, i / arms * TAU + k * turn, speed, { r: 7, spin });
  }
  /** Big eggs that fly out, stop, and burst. */
  eggs(from: number, to: number, every: number, shards: number, speed: number) {
    for (let t = from, k = 0; t < to; t += every, k++) {
      const a = k * 2.4 + 0.5, far = 200 + (k % 3) * 60, land = t + 1.6;
      this.add(t, a, (far - BOSS_R) / 0.9, { hold: far, t1: land, r: 17 });
      for (let i = 0; i < shards; i++) this.add(land, i / shards * TAU + k, speed, { ox: MID + Math.cos(a) * far, oy: MID + Math.sin(a) * far, r0: 6, r: 7 });
    }
  }
  /** Goes out and comes home. */
  yoyo(from: number, to: number, every: number, count: number, far: number, time: number, spin: number) {
    for (let t = from, k = 0; t < to; t += every, k++) for (let i = 0; i < count; i++) this.add(t, (i + k * 0.37) / count * TAU, 1, { back: far, t1: t + time, spin: k % 2 ? -spin : spin, r: 9 });
  }
  /** A turning circle of beads with doors in it. */
  orbit(from: number, to: number, count: number, doors: number, radius: number, spin: number) {
    for (let i = 0; i < count; i++) if (i % Math.floor(count / doors) > 2) this.add(from, i / count * TAU, 140, { hold: radius, t1: to, spin, r: 8 });
  }
}
function level(name: string, hp: number, stars: [number, number], orbs: [number, number, number, OrbKind][], hands: Hand[], fill: (s: Score) => void): Level {
  const s = new Score(); fill(s);
  const count = new Map<number, number>();
  for (const b of s.b) if (b.r0 === BOSS_R) count.set(b.t0, (count.get(b.t0) ?? 0) + 1);
  return { name, hp, stars, volleys: [...count].filter(([, n]) => n >= 8).map(([t]) => t).sort((a, b) => a - b), hands, bullets: s.b.sort((a, b) => a.t0 - b.t0), orbs: orbs.map(([t0, turn, far, kind]) => ({ t0, x: MID + Math.cos(turn * TAU) * far, y: MID + Math.sin(turn * TAU) * far, kind })) };
}
const UP = -Math.PI / 2;
export const LEVELS: Level[] = [
  level("Alarm", 380, [2, 4], [[3, 0.05, 250, "triple"], [9, 0.55, 260, "shield"]], [],
    s => { s.ring(1, 9, 1.3, 14, 135); s.spiral(8, 20, 0.16, 2, 0.23, 150); s.ring(14, 20, 1.6, 12, 120); }),
  level("Cuckoo", 560, [4, 7], [[2, 0.3, 270, "triple"], [7, 0.8, 250, "rocket"], [12, 0.1, 260, "shield"]], [],
    s => { s.eggs(1, 19, 1.1, 10, 125); s.spiral(6, 20, 0.3, 2, 0.35, 130); }),
  level("Digit", 700, [4, 7], [[3, 0.6, 270, "triple"], [8, 0.15, 260, "shield"], [13, 0.4, 260, "rocket"]],
    [0, 1, 2, 3].map(i => ({ on: 7, angle: UP + i * Math.PI / 2, speed: 0.32, length: 600 })),
    s => { s.ring(1, 20, 1.5, 22, 165, 6); s.ring(12, 20, 2, 10, 110); }),
  level("Sir Tock", 760, [4, 7], [[2, 0.9, 260, "shield"], [5, 0.4, 270, "triple"], [11, 0.65, 260, "rocket"]], [],
    s => { s.yoyo(1, 18, 2.1, 9, 300, 4.2, 0.35); s.spiral(3, 20, 0.28, 3, 0.21, 140, 0.18); }),
  level("Grandpa", 950, [5, 10], [[2, 0.2, 260, "triple"], [6, 0.7, 260, "shield"], [10, 0.5, 260, "triple"], [14, 0, 260, "rocket"]],
    [{ on: 3, angle: Math.PI / 2, speed: 1.1, length: 600, swing: 1.15 }],
    s => { s.ring(1, 20, 1.7, 16, 125, 0, 0.28); s.eggs(8, 19, 1.9, 9, 135); s.spiral(12, 20, 0.35, 2, 0.4, 170); }),
  level("Midnight", 1300, [8, 15], [[2, 0.35, 260, "triple"], [5, 0.85, 260, "shield"], [9, 0.1, 260, "rocket"], [13, 0.6, 260, "shield"], [16, 0.25, 260, "rocket"]],
    [{ on: 4, angle: UP, speed: -0.5, length: 600 }, { on: 10, angle: -UP, speed: 0.9, length: 190 }],
    s => { s.spiral(1, 20, 0.22, 4, -0.16, 145); s.yoyo(6, 17, 3, 8, 280, 4, 0.3); s.ring(3, 20, 2.6, 18, 120, 5); s.eggs(12, 19, 2.2, 8, 130); }),
];

export function place(b: Bullet, t: number): [number, number] {
  const age = t - b.t0, far = b.back ? BOSS_R + b.back * Math.sin(Math.PI * age / (b.t1 - b.t0)) : b.r0 + b.speed * age;
  const r = b.hold ? Math.min(b.hold, far) : far, a = b.a + b.spin * age;
  return [b.ox + Math.cos(a) * r, b.oy + Math.sin(a) * r];
}
export const handAngle = (h: Hand, t: number) => h.swing ? h.angle + h.swing * Math.sin(h.speed * (t - h.on)) : h.angle + h.speed * (t - h.on);

/** What is touching (x, y), if anything. */
export function killer(l: Level, x: number, y: number, t: number, margin = 0): Bullet | Hand | null {
  for (const b of l.bullets) {
    if (b.t0 > t) break;
    if (b.t1 < t) continue;
    const [bx, by] = place(b, t), r = b.r + HIT_R + margin;
    if ((bx - x) ** 2 + (by - y) ** 2 < r * r) return b;
  }
  for (const h of l.hands) {
    if (t < h.on) continue;
    const a = handAngle(h, t), dx = x - MID, dy = y - MID, along = dx * Math.cos(a) + dy * Math.sin(a);
    if (along > 0 && along < h.length && Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) < 7 + HIT_R + margin) return h;
  }
  return null;
}
export const lethal = (l: Level, x: number, y: number, t: number, margin = 0) => killer(l, x, y, t, margin) !== null;
export const shielded = (s: Self, t: number) => s.shields.some(h => t >= h.up && t < h.broke + GRACE);

export class Fight {
  readonly level: Level;
  past: Self[] = [];
  me!: Self;
  tick = 0;
  won = false;
  /** all the damage past selves will do if you last the whole loop */
  promise = 0;
  private nextShot = 0;
  constructor(readonly index: number) { this.level = LEVELS[index]!; this.begin(); }

  get t() { return this.tick / HZ; }
  get everyone() { return [...this.past, this.me]; }

  /** Rewind to the start. The run just played joins the army. */
  again() { this.past.push(this.me); this.begin(); }
  private begin() {
    // Everyone starts somewhere new around the clock, so the army is easy to see.
    const a = Math.PI / 2 + this.past.length * 2.4;
    this.me = { x: [MID + Math.cos(a) * 310], y: [MID + Math.sin(a) * 310], shots: [], died: false, picks: [], claims: [], shields: [], triple: Infinity };
    this.promise = this.pastDamage(LOOP);
    this.tick = 0; this.nextShot = 0.3;
  }

  private sum(list: Self[], t: number) {
    let n = 0;
    for (const s of list) for (const shot of s.shots) { if (shot.t > t) break; if (shot.hit <= t) n += shot.power; }
    return n;
  }
  pastDamage(t: number) { return this.sum(this.past, t); }
  damage(t: number) { return this.pastDamage(t) + this.sum([this.me], t); }
  hp(t = this.t) { return Math.max(0, this.level.hp - this.damage(t)); }
  /** An orb is there until the first self to reach it, past or present, takes it. */
  orbThere(i: number, t: number) { return t >= this.level.orbs[i]!.t0 && !this.everyone.some(s => s.picks.some(p => p.orb === i && p.t <= t)); }

  /** The rockets on the floor at `t`, each from a fallen past self. */
  drops(t: number): { from: number; x: number; y: number; t0: number }[] {
    const out = [];
    for (let i = this.past.length - 1, n = 0; i >= 0 && n < DROPS; i--) {
      const s = this.past[i]!, t0 = (s.x.length - 1) / HZ;
      if (!s.died) continue;
      n++;
      if (t >= t0 && t < t0 + DROP_TIME && !this.everyone.some(o => o.claims.some(c => c.from === i && c.t <= t))) out.push({ from: i, x: s.x.at(-1)!, y: s.y.at(-1)!, t0 });
    }
    return out;
  }

  /** One tick towards (dx, dy), a vector of length 0 to 1. */
  step(dx: number, dy: number): "on" | "died" | "time" | "won" {
    const m = this.me, n = Math.hypot(dx, dy), k = n > 1 ? 1 / n : 1, d = SPEED / HZ;
    let x = Math.min(SIZE - 14, Math.max(14, m.x.at(-1)! + dx * k * d)), y = Math.min(SIZE - 14, Math.max(14, m.y.at(-1)! + dy * k * d));
    const away = Math.hypot(x - MID, y - MID), min = NEAR;
    if (away < min) { const s = min / (away || 1); x = MID + (x - MID) * s; y = MID + (y - MID) * s; if (!away) y = MID + min; }
    m.x.push(x); m.y.push(y); this.tick++;
    const t = this.t, far = Math.max(0, Math.hypot(x - MID, y - MID) - BOSS_R), hit = t + far / SHOT_SPEED;
    this.level.orbs.forEach((o, i) => {
      if (Math.hypot(o.x - x, o.y - y) > ORB_R || !this.orbThere(i, t)) return;
      m.picks.push({ orb: i, t });
      if (o.kind === "triple") m.triple = Math.min(m.triple, t);
      if (o.kind === "shield" && !m.shields.some(s => s.broke === Infinity)) m.shields.push({ up: t, broke: Infinity });
      if (o.kind === "rocket") m.shots.push({ t, hit, x, y, power: 40, kind: "rocket" });
    });
    for (const d of this.drops(t)) if (Math.hypot(d.x - x, d.y - y) <= ORB_R) { m.claims.push({ from: d.from, t }); m.shots.push({ t, hit, x, y, power: 20, kind: "drop" }); }
    if (t >= this.nextShot) {
      const triple = t >= m.triple;
      m.shots.push({ t, hit, x, y, power: triple ? 3 : 1, kind: triple ? "triple" : "shot" });
      this.nextShot = t + 0.08 + Math.min(1, far / 320) * 0.17; // closer means faster
    }
    if (this.hp() === 0) { this.won = true; return "won"; }
    if (t > SAFE && !m.shields.some(s => t >= s.broke && t < s.broke + GRACE) && lethal(this.level, x, y, t)) {
      const up = m.shields.find(s => s.broke === Infinity);
      if (up) up.broke = t;
      else { m.died = true; return "died"; }
    }
    return this.tick >= TICKS ? "time" : "on";
  }
}
