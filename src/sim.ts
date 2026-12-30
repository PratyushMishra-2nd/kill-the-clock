// The fight. Everything here is a function of time, so time can run backwards and past selves replay exactly.
export const SIZE = 800, MID = SIZE / 2, HZ = 60, LOOP = 20, TICKS = LOOP * HZ;
export const BOSS_R = 78, SPEED = 430, SHOT_SPEED = 900, SAFE = 1, ORB_R = 36, NEAR = 112, GRACE = 1.2;
/** Everything is drawn at exactly the size that counts: a bullet is `r` wide from its middle, a hand HAND_R, and you ME_R. You are hit when the pictures touch. */
export const ME_R = 12, HAND_R = 9;
/** A fallen past self leaves a small rocket for this long. Only the newest few do. */
/** How near you must be to a dying past self to take its bullet. */
export const SAVE = 50;
export const DROP_TIME = 5, DROPS = 3;
/** Sir Tock turns time round when half his health is gone, for this long. */
export const TURNER = 3, TURN = 6;
/** The clock whose floor is a clock. */
export const UNDER = 5;
/** Below this share of health a clock fills the arena with bullets, once per fight. An ordinary answer costs it STORM of its health. */
export const BRINK = 0.4, STORM = 0.22;

/** Moves in polar form around (ox, oy). `hold` stops it at that radius; `back` sends it out that far and home again. */
export interface Bullet { t0: number; t1: number; ox: number; oy: number; r0: number; a: number; speed: number; spin: number; hold: number; back: number; r: number }
/** A clock hand that burns. `on` is when it starts to hurt; it is shown faintly for a second before. */
export interface Hand { x: number; y: number; on: number; angle: number; speed: number; length: number; swing?: number }
export type OrbKind = "triple" | "shield" | "rocket";
export interface Orb { t0: number; x: number; y: number; kind: OrbKind }
/** `stars` is the most selves allowed for three and for two stars; `volleys` is when rings fire, so the rim can warn. */
/** `x`, `y` is the clock you shoot. `ghost` is one you cannot hurt, there until `gone`. */
export interface Level { name: string; hp: number; x: number; y: number; ghost?: { x: number; y: number; gone: number }; stars: [number, number]; volleys: { t: number; x: number; y: number }[]; bullets: Bullet[]; hands: Hand[]; orbs: Orb[] }
export interface Shot { t: number; hit: number; x: number; y: number; power: number; kind: "shot" | "triple" | "rocket" | "drop" | "storm"; /** fired while time ran backwards: it flies from the clock into the gun */ back?: boolean }
export interface Self {
  x: number[]; y: number[]; shots: Shot[]; died: boolean;
  picks: { orb: number; t: number }[];
  /** rockets taken from fallen past selves, by index */
  claims: { from: number; t: number }[];
  /** each shield: when it went up, and when it broke */
  shields: { up: number; broke: number }[];
  triple: number;
  /** Not there before this moment of the loop. Set for the selves that The Turn makes. */
  born?: number;
  /** walks its path from the end to the start */
  back?: boolean;
  /** died once, and was saved by you */
  gold?: boolean;
}

const TAU = Math.PI * 2;
/** The size of an egg. An easy clock keeps all of them, or shards would burst out of nothing. */
const EGG = 17;
class Score {
  b: Bullet[] = [];
  /** the clock that fires */
  x = MID; y = MID;
  add(t0: number, a: number, speed: number, o: Partial<Bullet> = {}) {
    const r0 = o.r0 ?? BOSS_R, reach = o.ox === undefined && this.x === MID ? 585 : 1000;
    this.b.push({ t0, t1: t0 + (reach - r0) / speed, ox: this.x, oy: this.y, r0, a, speed, spin: 0, hold: 0, back: 0, r: 11, ...o });
  }
  ring(from: number, to: number, every: number, count: number, speed: number, gap = 0, spin = 0) {
    for (let t = from, k = 0; t < to; t += every, k++)
      for (let i = gap; i < count; i++) this.add(t, (i + (k % 2) / 2) / count * TAU + (gap ? k * 0.9 : 0), speed, { spin: k % 2 ? -spin : spin });
  }
  spiral(from: number, to: number, every: number, arms: number, turn: number, speed: number, spin = 0) {
    for (let t = from, k = 0; t < to; t += every, k++) for (let i = 0; i < arms; i++) this.add(t, i / arms * TAU + k * turn, speed, { r: 10, spin });
  }
  /** Big eggs that fly out, stop, and burst. */
  eggs(from: number, to: number, every: number, shards: number, speed: number) {
    for (let t = from, k = 0; t < to; t += every, k++) {
      const a = k * 2.4 + 0.5, far = 200 + (k % 3) * 60, land = t + 1.6;
      this.add(t, a, (far - BOSS_R) / 0.9, { hold: far, t1: land, r: EGG });
      for (let i = 0; i < shards; i++) this.add(land, i / shards * TAU + k, speed, { ox: this.x + Math.cos(a) * far, oy: this.y + Math.sin(a) * far, r0: 6, r: 10 });
    }
  }
  /** Goes out and comes home. */
  yoyo(from: number, to: number, every: number, count: number, far: number, time: number, spin: number) {
    for (let t = from, k = 0; t < to; t += every, k++) for (let i = 0; i < count; i++) this.add(t, (i + k * 0.37) / count * TAU, 1, { back: far, t1: t + time, spin: k % 2 ? -spin : spin, r: 11 });
  }
  /** A turning circle of beads with doors in it. */
  orbit(from: number, to: number, count: number, doors: number, radius: number, spin: number) {
    for (let i = 0; i < count; i++) if (i % Math.floor(count / doors) > 2) this.add(from, i / count * TAU, 140, { hold: radius, t1: to, spin, r: 11 });
  }
}
export function level(name: string, hp: number, stars: [number, number], orbs: [number, number, number, OrbKind][], hands: Omit<Hand, "x" | "y">[], fill: (s: Score) => void, two: Partial<Pick<Level, "x" | "ghost">> = {}): Level {
  const s = new Score(); fill(s);
  const x = two.x ?? MID, y = MID, rings = new Map<string, { t: number; x: number; y: number; n: number }>();
  for (const b of s.b) if (b.r0 === BOSS_R) { const k = `${b.t0} ${b.ox}`, r = rings.get(k); if (r) r.n++; else rings.set(k, { t: b.t0, x: b.ox, y: b.oy, n: 1 }); }
  return { name, hp, stars, x, y, ghost: two.ghost, volleys: [...rings.values()].filter(r => r.n >= 8), hands: hands.map(h => ({ x, y, ...h })), bullets: s.b.sort((a, b) => a.t0 - b.t0), orbs: orbs.map(([t0, turn, far, kind]) => ({ t0, x: MID + Math.cos(turn * TAU) * far, y: MID + Math.sin(turn * TAU) * far, kind })) };
}
/** How hard it is: the share of its health a clock has, how fast it fires, and how many of its bullets it keeps. */
export const MODES = [{ name: "Easy", hp: 0.65, speed: 0.84, keep: 0.7 }, { name: "Normal", hp: 1, speed: 1, keep: 1 }, { name: "Hard", hp: 1.3, speed: 1.22, keep: 1 }] as const;
/** The same clock for another kind of player. Bullets that stop or come home keep their timing. */
function tuned(l: Level, hard: number): Level {
  const { hp, speed, keep } = MODES[hard]!; if (hard === 1) return l;
  return { ...l, hp: Math.round(l.hp * hp), hands: l.hands.map(h => ({ ...h, speed: h.speed * speed })), bullets: l.bullets.filter((b, i) => b.r === EGG || i * 0.618 % 1 < keep).map(b => b.hold || b.back ? b : { ...b, speed: b.speed * speed, t1: b.t0 + (b.t1 - b.t0) / speed }) };
}
const UP = -Math.PI / 2;
export const LEVELS: Level[] = [
  level("Alarm", 470, [2, 4], [[3, 0.05, 250, "triple"], [9, 0.55, 260, "shield"]], [],
    s => { s.ring(1, 9, 1.3, 14, 135); s.spiral(8, 20, 0.16, 2, 0.23, 150); s.ring(14, 20, 1.6, 12, 120); }),
  level("Cuckoo", 660, [4, 7], [[2, 0.3, 270, "triple"], [7, 0.8, 250, "rocket"], [12, 0.1, 260, "shield"]], [],
    s => { s.eggs(1, 19, 1.1, 10, 125); s.spiral(6, 20, 0.3, 2, 0.35, 130); }),
  level("Digit", 860, [4, 7], [[3, 0.6, 270, "triple"], [8, 0.15, 260, "shield"], [13, 0.4, 260, "rocket"]],
    [0, 1, 2, 3].map(i => ({ on: 7, angle: UP + i * Math.PI / 2, speed: 0.32, length: 600 })),
    s => { s.ring(1, 20, 1.5, 22, 165, 6); s.ring(12, 20, 2, 10, 110); }),
  level("Sir Tock", 920, [4, 7], [[2, 0.9, 260, "shield"], [5, 0.4, 270, "triple"], [11, 0.65, 260, "rocket"]], [],
    s => { s.yoyo(1, 18, 2.1, 8, 300, 4.2, 0.35); s.spiral(3, 20, 0.34, 3, 0.21, 140, 0.18); }),
  level("Grandpa", 1130, [5, 10], [[2, 0.2, 260, "triple"], [6, 0.7, 260, "shield"], [10, 0.5, 260, "triple"], [14, 0, 260, "rocket"]],
    [{ on: 3, angle: Math.PI / 2, speed: 1.1, length: 600, swing: 1.15 }],
    s => { s.ring(1, 20, 1.8, 14, 125, 0, 0.28); s.eggs(8, 19, 1.9, 9, 135); s.spiral(12, 20, 0.35, 2, 0.4, 170); }),
  level("Midnight", 1420, [8, 15], [[2, 0.35, 260, "triple"], [5, 0.85, 260, "shield"], [9, 0.1, 260, "rocket"], [13, 0.6, 260, "shield"], [16, 0.25, 260, "rocket"]],
    [{ on: 4, angle: UP, speed: -0.5, length: 600 }, { on: 10, angle: -UP, speed: 0.9, length: 190 }],
    s => { s.spiral(1, 20, 0.29, 4, -0.16, 145); s.yoyo(6, 17, 3, 8, 280, 4, 0.3); s.ring(3, 20, 2.6, 16, 120, 5); s.eggs(12, 19, 2.2, 8, 130); }),
  // The one you killed plays its old tune again, and nothing can stop it. The living one answers.
  level("Two Midnights", 1150, [8, 15], [[2, 0.25, 260, "triple"], [5, 0.75, 260, "shield"], [9, 0.25, 300, "rocket"], [13, 0.75, 300, "shield"]],
    [{ on: 7, angle: 0, speed: 0.55, length: 230 }],
    s => { s.ring(1.4, 20, 2, 14, 125, 0, 0.2); s.spiral(9, 20, 0.3, 3, 0.27, 150); s.x = 230; s.spiral(1, 14, 0.3, 3, -0.16, 140); s.ring(4, 14, 2.6, 14, 115); },
    { x: 570, ghost: { x: 230, y: MID, gone: 16 } }),
];
/** The clock that is you, open once you have worn the crown. */
export const YOU = 7, AIMED = 0.13, LAYERS = 3;
/** Every aim you took as the clock comes back at you: `layers` holds one list of angles for each time you wore the crown, eight a second. */
export function mine(layers: number[][]): Level {
  return level("You", 1180 + layers.length * 90, [6, 12], [[2, 0.3, 260, "triple"], [5, 0.8, 260, "shield"], [9, 0.05, 270, "rocket"], [13, 0.55, 260, "shield"], [16, 0.3, 260, "rocket"]], [], s => {
    s.ring(2.2, 20, 2.6, 13, 118);
    layers.slice(-LAYERS).forEach((aims, j) => {
      for (let i = j; i < aims.length; i += j ? 4 : 3) {
        const t = 1 + i * AIMED, n = j ? 3 : 4; if (t > 19.5) break; // slower than you fired it, or nobody could live through it
        for (let k = 0; k < n; k++) s.add(t, aims[i]! + (k - (n - 1) / 2) * 0.2, 165 - j * 18, { r: 10 });
        if (!j) for (const k of [-0.5, 0.5]) s.add(t, aims[i]! + Math.PI + k * 0.24, 140, { r: 10 });
      }
    });
  });
}
/** For anyone who wore the crown before their aim was kept. */
LEVELS[YOU] = mine([Array.from({ length: 146 }, (_, i) => i * 0.09 + Math.sin(i * 0.11) * 1.3)]);

export function place(b: Bullet, t: number): [number, number] {
  const age = t - b.t0, far = b.back ? BOSS_R + b.back * Math.sin(Math.PI * age / (b.t1 - b.t0)) : b.r0 + b.speed * age;
  const r = b.hold ? Math.min(b.hold, far) : far, a = b.a + b.spin * age;
  return [b.ox + Math.cos(a) * r, b.oy + Math.sin(a) * r];
}
export const handAngle = (h: Hand, t: number) => h.swing ? h.angle + h.swing * Math.sin(h.speed * (t - h.on)) : h.angle + h.speed * (t - h.on);

/** How far a point is from a hand: a bar with flat ends that points along `a`. */
export function toHand(dx: number, dy: number, a: number, from: number, to: number, half: number) { const c = Math.cos(a), s = Math.sin(a), u = dx * c + dy * s, v = Math.abs(dy * c - dx * s); return Math.hypot(Math.max(0, from - u, u - to), Math.max(0, v - half)); }
/** What is touching (x, y), if anything. */
export function killer(l: Level, x: number, y: number, t: number, margin = 0): Bullet | Hand | null {
  for (const b of l.bullets) {
    if (b.t0 > t) break;
    if (b.t1 < t) continue;
    const [bx, by] = place(b, t), r = b.r + ME_R + margin;
    if ((bx - x) ** 2 + (by - y) ** 2 < r * r) return b;
  }
  for (const h of l.hands) {
    if (t < h.on) continue;
    if (toHand(x - h.x, y - h.y, handAngle(h, t), BOSS_R, h.length, HAND_R) < ME_R + margin) return h;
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
  /** true once the clock has thrown its wall of bullets */
  stormed = false;
  /** true once the floor has fallen in */
  opened = false;
  /** all the damage past selves will do if you last the whole loop */
  promise = 0;
  private nextShot = 0;
  /** 1 while time runs forwards, -1 while it runs backwards */
  dir: 1 | -1 = 1;
  /** true once the clock has turned time round */
  turned = false;
  /** selves that The Turn made, which did not cost a life */
  extra = 0;
  /** you walked into yourself */
  paradox = false;
  /** the past self whose bullet you have just taken, until `extend` gives it a future */
  rescue: number | null = null;
  private from = 0; private until = 0; private safe = 0; private spare = false;
  /** `own` is a fight that is not one of the clocks: the lesson. */
  constructor(readonly index: number, readonly hard = 1, own?: Level) { this.level = own ?? tuned(LEVELS[index]!, hard); this.begin(); }

  get t() { return this.tick / HZ; }
  get everyone() { return [...this.past, this.me]; }
  /** How many lives you have used, this one included. */
  get lives() { return this.past.length + 1 - this.extra; }
  /** Where you are now. */
  get here(): [number, number] { const { x, y } = this.me, k = this.dir > 0 ? x.length - 1 : this.tick; return [x[k]!, y[k]!]; }

  /** Rewind to the start. The run just played joins the army. */
  again() { this.past.push(this.me); this.begin(); }
  /** Rewind to the start, and let the run just played be forgotten. */
  retry() { this.begin(); }
  /** Forgets the first `n` ticks of this life, as if it had begun later. Only for a level with nothing out yet. */
  skip(n: number) {
    const m = this.me, s = n / HZ; m.x.splice(0, n); m.y.splice(0, n); this.tick -= n; this.nextShot -= s;
    m.shots = m.shots.map(q => ({ ...q, t: q.t - s, hit: q.hit - s })).filter(q => q.hit > 0);
  }
  private begin() {
    // Everyone starts somewhere new around the clock, so the army is easy to see.
    const a = Math.PI / 2 + this.past.length * 2.4;
    this.me = { x: [MID + Math.cos(a) * 310], y: [MID + Math.sin(a) * 310], shots: [], died: false, picks: [], claims: [], shields: [], triple: Infinity };
    this.promise = this.pastDamage(LOOP);
    this.tick = 0; this.nextShot = 0.3; this.dir = 1; this.paradox = false; this.rescue = null;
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

  /** The next past self to die, while you hold the shield that could save it. */
  doomed(t = this.t): { from: number; x: number; y: number; t: number } | null {
    if (this.dir < 0 || !this.me.shields.some(s => t >= s.up && s.broke === Infinity)) return null;
    const all = this.past.map((s, from) => ({ from, x: s.x.at(-1)!, y: s.y.at(-1)!, t: (s.x.length - 1) / HZ })).filter(d => d.t >= t && this.past[d.from]!.died && !this.past[d.from]!.back); return all.sort((a, b) => a.t - b.t)[0] ?? null;
  }
  /** The saved self lives on along `path`, twenty points a second, and shoots until the end of the loop. */
  extend(path: [number, number][]) {
    if (this.rescue === null) return; const s = this.past[this.rescue]!, l = this.level, from = s.x.length - 1; let next = Math.max(this.t, (s.shots.filter(q => q.kind === "shot" || q.kind === "triple").at(-1)?.t ?? 0) + 0.2);
    for (let k = from + 1; k <= TICKS; k++) {
      const u = Math.min(path.length - 1.001, (k - from) / 3), i = Math.floor(u), a = path[i]!, b = path[i + 1] ?? a, x = a[0] + (b[0] - a[0]) * (u - i), y = a[1] + (b[1] - a[1]) * (u - i), t = k / HZ; s.x.push(x); s.y.push(y);
      if (t < next) continue; const far = Math.max(0, Math.hypot(x - l.x, y - l.y) - BOSS_R), triple = t >= s.triple; s.shots.push({ t, hit: t + far / SHOT_SPEED, x, y, power: triple ? 3 : 1, kind: triple ? "triple" : "shot" }); next = t + 0.08 + Math.min(1, far / 320) * 0.17;
    }
    s.died = false; s.gold = true; this.rescue = null; this.promise = this.pastDamage(LOOP);
  }

  /** The clock is about to throw everything it has. Time should stop until `throw`. */
  get brink() { return this.dir > 0 && !this.stormed && !this.won && !this.me.died && this.t > SAFE && this.tick < TICKS && this.hp() <= this.level.hp * (this.index === TURNER ? BRINK / 2 : this.index === UNDER ? BRINK * 0.75 : BRINK); }
  /** Everything you smashed lands on the clock and takes `part` of its health. The hit is yours, so it happens again in every loop. */
  throw(part = STORM) {
    const t = this.t, m = this.me; this.stormed = true;
    m.shots.push({ t, hit: t, x: m.x.at(-1)!, y: m.y.at(-1)!, power: Math.round(this.level.hp * part), kind: "storm" });
    if (!m.shields.some(s => s.broke === Infinity)) m.shields.push({ up: t, broke: t }); // a moment to find your feet
  }

  /** Midnight at half health: the floor itself is about to wake. */
  get opening() { return this.index === UNDER && !this.opened && !this.won && !this.me.died && this.t > SAFE && this.tick < TICKS && this.hp() <= this.level.hp / 2; }
  /** The floor has fallen in, and everyone is one world further down. The hit is yours, in every loop. */
  open(part = 0.1) {
    const t = this.t, m = this.me; this.opened = true; m.shots.push({ t, hit: t, x: m.x.at(-1)!, y: m.y.at(-1)!, power: Math.round(this.level.hp * part), kind: "storm" });
    if (!m.shields.some(s => s.broke === Infinity)) m.shields.push({ up: t, broke: t });
  }

  /** Sir Tock is about to wrench his hands round. */
  get turning() { return this.index === TURNER && this.dir > 0 && !this.turned && !this.won && !this.me.died && this.t > 5 && this.tick < TICKS && this.hp() <= this.level.hp / 2; }
  /** Time runs backwards. The self you were stays in the past, and you go back through everything it did. */
  turn() {
    const was = this.me, [x, y] = this.here; this.turned = true; this.dir = -1; this.from = this.tick; this.until = Math.max(90, this.tick - TURN * HZ);
    this.spare = was.shields.some(s => s.broke === Infinity); for (const s of was.shields) if (s.broke === Infinity) s.broke = this.t;
    this.past.push(was); this.extra++; this.safe = this.t - 0.7; this.nextShot = this.t - 0.1;
    this.me = { x: Array(this.tick + 1).fill(x), y: Array(this.tick + 1).fill(y), shots: [], died: false, picks: [], claims: [], shields: [], triple: was.triple <= this.t ? 0 : Infinity, back: true };
  }
  /** The self that went backwards is complete, so that it can be replayed forwards. */
  private settle() { const m = this.me; m.born = this.t; m.shots.sort((a, b) => a.t - b.t); }
  private stepBack(dx: number, dy: number): "on" | "died" {
    const m = this.me, [x, y] = this.walk(this.here, dx, dy); this.tick--; const t = this.t; for (let k = this.tick; k >= 0 && k > this.tick - 2; k--) { m.x[k] = x; m.y[k] = y; }
    const l = this.level, far = Math.max(0, Math.hypot(x - l.x, y - l.y) - BOSS_R);
    if (t <= this.nextShot) { const triple = m.triple === 0; m.shots.push({ t: Math.max(0, t - far / SHOT_SPEED), hit: t, x, y, power: triple ? 3 : 1, kind: triple ? "triple" : "shot", back: true }); this.nextShot = t - 0.08 - Math.min(1, far / 320) * 0.17; }
    const old = this.past.at(-1)!, met = this.from - this.tick > 0.9 * HZ && Math.hypot(old.x[this.tick]! - x, old.y[this.tick]! - y) < ME_R * 2;
    if (met || (t < this.safe && lethal(l, x, y, t))) {
      if (!met && this.spare) { this.spare = false; this.safe = t - GRACE; }
      else { this.paradox = met; m.died = true; this.settle(); return "died"; }
    }
    if (this.tick <= this.until) { // forwards again: one life has become three
      this.settle(); this.past.push(m); this.extra++; this.dir = 1; this.promise = this.pastDamage(LOOP); this.nextShot = t + 0.2;
      this.me = { x: Array(this.tick + 1).fill(x), y: Array(this.tick + 1).fill(y), shots: [], died: false, picks: [], claims: [], shields: [{ up: t, broke: t }, ...(this.spare ? [{ up: t, broke: Infinity }] : [])], triple: m.triple, born: t };
    }
    return "on";
  }
  /** Where a step takes you: not out of the arena, and not into a clock. */
  private walk([px, py]: [number, number], dx: number, dy: number): [number, number] {
    const n = Math.hypot(dx, dy), k = n > 1 ? 1 / n : 1, d = SPEED / HZ;
    let x = Math.min(SIZE - 14, Math.max(14, px + dx * k * d)), y = Math.min(SIZE - 14, Math.max(14, py + dy * k * d));
    const l = this.level;
    for (const o of l.ghost && this.t < l.ghost.gone ? [l, l.ghost] : [l]) {
      const away = Math.hypot(x - o.x, y - o.y); if (away >= NEAR) continue;
      const s = NEAR / (away || 1); x = o.x + (x - o.x) * s; y = away ? o.y + (y - o.y) * s : o.y + NEAR;
    }
    return [x, y];
  }

  /** Something outside the 20 seconds got you. */
  fall() { this.me.died = true; }
  /** One tick towards (dx, dy), a vector of length 0 to 1. */
  step(dx: number, dy: number): "on" | "died" | "time" | "won" {
    if (this.dir < 0) return this.stepBack(dx, dy);
    const m = this.me, l = this.level, [x, y] = this.walk(this.here, dx, dy);
    m.x.push(x); m.y.push(y); this.tick++;
    const t = this.t, far = Math.max(0, Math.hypot(x - l.x, y - l.y) - BOSS_R), hit = t + far / SHOT_SPEED;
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
    const shield = m.shields.find(s => s.broke === Infinity), him = shield ? this.past.findIndex(s => s.died && !s.back && s.x.length - 1 === this.tick && Math.hypot(s.x.at(-1)! - x, s.y.at(-1)! - y) < SAVE) : -1;
    if (shield && him >= 0) { shield.broke = t; this.rescue = him; }
    if (t > SAFE && !m.shields.some(s => t >= s.broke && t < s.broke + GRACE) && lethal(this.level, x, y, t)) {
      const up = m.shields.find(s => s.broke === Infinity);
      if (up) up.broke = t;
      else { m.died = true; return "died"; }
    }
    return this.tick >= TICKS ? "time" : "on";
  }
}
