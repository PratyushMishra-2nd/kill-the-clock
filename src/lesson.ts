// How to play. A real fight on a gentle clock that waits for you: move, shoot, dodge, die on purpose, meet your past self, save him, win.
import { INK } from "./boss.ts";
import { words, type Ctx } from "./draw.ts";
import type { At } from "./act.ts";
import { Fight, HZ, MID, level, type Level } from "./sim.ts";

export type Step = "move" | "shoot" | "dodge" | "fall" | "past" | "save" | "finish";
const STEPS: Step[] = ["move", "shoot", "dodge", "fall", "past", "save", "finish"];
const TEXT: Record<Step, [string, string]> = {
  move: ["Move", "Use the mouse, the arrow keys or WASD. Go to the gold ring."],
  shoot: ["You shoot by yourself", "Get inside the ring and stay there. The closer you are, the faster you shoot."],
  dodge: ["Red hurts", "Dodge the bullets. The blue bubble protects you for now."],
  fall: ["Now let one hit you", "Yes, really. The bubble is gone, and dying is how you win."],
  past: ["That is past you", "He does it all again, and his shots count again. Now take the blue shield."],
  save: ["Save yourself", "Past you is about to die. Stand in the gold ring and take the bullet for him."],
  finish: ["Finish the clock", "Green is a triple shot. A fight lasts 20 seconds, then time rewinds and one more of you joins in."],
};
/** How long you dodge, how long you must stay close, how near a gold ring counts, and after how long the practice time starts over. */
const DODGE = 7, CLOSE = 2, REACHED = 40, WRAP = 16, NEVER = 1e4, RANGE = 200;
const SPOTS: [number, number][] = [[190, 560], [600, 230]];

export class Lesson {
  readonly fight: Fight; step: Step = "move";
  private readonly level: Level; private readonly full: Pick<Level, "bullets" | "volleys">; private spot = 0; private near = 0; private joins = false;
  /** what the screen says when a life ends */
  end: [string, string] = ["", ""];
  constructor(hard = 1) {
    // The same orbs in the same order as the first clock, because the 3D arena is built for that one.
    const l = this.level = level("Practice", 240, [3, 5], [[NEVER, 0.1, 250, "triple"], [NEVER, 0.72, 290, "shield"]], [], s => s.ring(1, 20, 1.3, 12, 125));
    this.full = { bullets: l.bullets, volleys: l.volleys }; l.bullets = [{ ...l.bullets[0]!, t0: NEVER, t1: NEVER + 1 }]; l.volleys = [];
    this.fight = new Fight(0, hard, l); this.fight.stormed = true; // no wall of bullets before you know what a bullet is
  }
  get text() { return TEXT[this.step]; }
  /** Where you should go: a place and a size. */
  get goal(): { x: number; y: number; r: number } | null {
    if (this.step === "move") { const [x, y] = SPOTS[this.spot]!; return { x, y, r: REACHED }; }
    if (this.step === "shoot") return { x: MID, y: MID, r: RANGE };
    if (this.step === "past") { const { x, y } = this.level.orbs[1]!; return { x, y, r: REACHED }; }
    if (this.step === "save") { const s = this.fight.past[0]!; return { x: s.x.at(-1)!, y: s.y.at(-1)!, r: 50 }; }
    return null;
  }
  /** Before each tick: keeps the bubble up while you may not die. */
  before() {
    const f = this.fight, m = f.me; if (this.step !== "dodge" && (this.step !== "save" || f.past[0]!.gold)) return;
    if (!m.shields.some(s => s.broke === Infinity)) m.shields.push({ up: f.t, broke: Infinity });
  }
  /** After each tick. "step" if you got further, "late" if past you died alone. */
  after(): "" | "step" | "late" {
    const f = this.fight, [x, y] = f.here, was = this.step, spot = this.spot;
    if (was === "move") { const g = this.goal!; if (Math.hypot(g.x - x, g.y - y) < g.r && ++this.spot === SPOTS.length) this.step = "shoot"; }
    else if (was === "shoot") {
      if (Math.hypot(x - MID, y - MID) < RANGE) this.near += 1 / HZ;
      if (this.near >= CLOSE) { f.skip(f.tick); Object.assign(this.level, this.full); this.step = "dodge"; }
    } else if (was === "dodge") { if (f.t >= DODGE) { f.me.shields = f.me.shields.filter(s => s.broke < Infinity); this.step = "fall"; } }
    else if (was === "past" || was === "save") {
      const him = f.past[0]!;
      if (him.gold) { this.step = "finish"; f.stormed = false; this.level.orbs[0]!.t0 = f.t + 1; }
      else if (f.rescue === null && f.tick > him.x.length + 10) return "late";
      else if (f.me.picks.some(p => p.orb === 1)) this.step = "save";
    }
    if ((this.step === "move" || this.step === "shoot") && f.tick >= WRAP * HZ) f.skip(WRAP * HZ);
    return this.step !== was || this.spot !== spot ? "step" : "";
  }
  /** A life is over. Decides whether it joins you or is played again. */
  over(how: "died" | "time") {
    this.joins = this.step === "finish" || (this.step === "fall" && how === "died");
    this.end = this.joins ? how === "died" ? ["You died. Good.", "One more of you is coming."] : ["You survived!", "All 20 seconds join the army."]
      : this.step === "fall" ? ["Too good!", "This time, let a bullet hit you."] : ["Once more", "Past you still needs your help."];
  }
  /** Time has gone back to the start. */
  rewound() {
    if (this.joins) this.fight.again(); else this.fight.retry();
    if (this.step === "fall" && !this.joins) this.step = "dodge";
    else if (this.step !== "finish") { this.step = "past"; this.level.orbs[1]!.t0 = 1; }
  }

  /** The ring to go to, and a card beside the arena so that it never hides a bullet. `side` is the free space to the left. */
  say(c: Ctx, at: At, side: number, now: number) {
    const g = this.goal, [head, body] = this.text;
    if (g) {
      const [x, y] = at(g.x, g.y), rx = Math.abs(at(g.x + g.r, g.y)[0] - x), ry = Math.abs(at(g.x, g.y + g.r)[1] - y), pulse = this.step === "shoot" ? 1 : 1 + Math.sin(now / 160) * 0.05;
      const ring = (color: string, w: number, part = 1) => { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.ellipse(x, y, rx * pulse, ry * pulse, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * part); c.stroke(); };
      c.lineCap = "round"; ring(INK, 11); ring(this.step === "shoot" ? "#8a6a3a" : "#ffd45e", 6); if (this.step === "shoot" && this.near) ring("#ffd45e", 6, Math.min(1, this.near / CLOSE));
    }
    if (side < 250) return words(c, head, wrap(c, body, 640), 110, 46);
    const w = Math.min(370, side - 28), left = -side + (side - w) / 2, pad = 26; c.font = '36px "Lilita One", sans-serif'; const big = wrap(c, head, w - pad * 2); c.font = '25px "Lilita One", sans-serif'; const small = wrap(c, body, w - pad * 2);
    const h = pad * 2 + 26 + big.length * 40 + 8 + small.length * 32, top = MID - h / 2;
    c.lineJoin = "round"; c.fillStyle = INK; c.beginPath(); c.roundRect(left, top + 8, w, h, 26); c.fill(); c.fillStyle = "#3a1550"; c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.roundRect(left, top, w, h, 26); c.fill(); c.stroke();
    const n = STEPS.indexOf(this.step); STEPS.forEach((_, i) => { c.fillStyle = i <= n ? "#ffd45e" : "#6b4a86"; c.beginPath(); c.arc(left + pad + 7 + i * 24, top + pad + 6, i === n ? 8 : 6, 0, 7); c.fill(); });
    c.textAlign = "left"; let y = top + pad + 56; c.fillStyle = "#fff"; c.font = '36px "Lilita One", sans-serif'; for (const s of big) { c.fillText(s, left + pad, y); y += 40; }
    y += 2; c.fillStyle = "#ffd98a"; c.font = '25px "Lilita One", sans-serif'; for (const s of small) { c.fillText(s, left + pad, y); y += 32; }
  }
}
/** Breaks `s` into lines no wider than `w` in the font that is set. */
function wrap(c: Ctx, s: string, w: number): string[] {
  const out = [""]; for (const word of s.split(" ")) { const more = out.at(-1) ? `${out.at(-1)} ${word}` : word; if (c.measureText(more).width > w && out.at(-1)) out.push(word); else out[out.length - 1] = more; } return out;
}
