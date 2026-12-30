// Midnight is beaten, and will not have it: he climbs out of the page into a window of his own.
import { Act, ease, type At, type Steer } from "./act.ts";
import { INK, LOOKS, boss } from "./boss.ts";
import { Den } from "./den.ts";
import { BULLET, circle, hat, hue, words, type Ctx } from "./draw.ts";
import type { Fx } from "./fx.ts";
import { MID, type Fight } from "./sim.ts";
import { sound, voice } from "./sound.ts";

/** Turns arena places into page pixels and back. */
export interface Eye { project(x: number, y: number): [number, number]; pick(x: number, y: number): { x: number; y: number } }
interface Bit { x: number; y: number; vx: number; vy: number; age: number; color: string }
const LAST = 13, R = 11; // how long he lasts against everyone, in seconds
export class Escape extends Act {
  den: Den | null = null; hp = 1; hot: Bit[] = []; shots: Bit[] = []; crew: { a: number; far: number; taken: boolean }[] = [];
  /** where he is, in arena units */
  him = { x: MID, y: MID }; closed = false; time = 0;
  private goal = { x: 0, y: 0 }; private think = 0; private fire = 1; private shoot = 0; private shiver = 0; private spin = 0; private helped = 0;
  constructor(fight: Fight, fx: Fx, bump: (n: number) => void, private eye: Eye) {
    super(fight, fx, bump); this.go("button"); this.crew = Array.from({ length: Math.min(9, Math.max(4, fight.past.length)) }, (_, i) => ({ a: i * 2.4, far: 190 + (i % 3) * 70, taken: false })); voice(5, "taunt");
  }
  get people() { return this.crew.filter(c => !c.taken).length + 1; }
  /** A click or a key. Browsers only open a window for one of those. */
  press() {
    if (this.phase !== "button" || this.clock < 0.5) return; const [px, py] = this.eye.project(MID, MID); this.goal = { x: px - 170, y: py - 170 };
    this.den = new Den("Midnight", innerWidth * 0.62, 90, () => this.poke()); this.goal = { x: this.den.x, y: this.den.y }; this.go("climb"); sound("window"); voice(5, "scream"); this.bump(1);
  }
  /** You hit his window: whoever he stole gets out. */
  private poke() { const c = this.crew.find(c => c.taken); this.shiver = 1; if (c) { c.taken = false; this.helped++; sound("pick"); } }
  spot(i: number) { const c = this.crew[i]!, a = c.a + this.time * (i % 2 ? 0.7 : -0.6); return { x: MID + Math.cos(a) * c.far, y: MID + Math.sin(a) * c.far * 0.95 }; }
  protected run(dt: number, steer: Steer) {
    this.time += dt; this.selves = false; this.shiver = Math.max(0, this.shiver - dt * 4);
    if (this.phase === "button") return; this.walk(dt, steer);
    const d = this.den!; if (this.phase === "climb") { this.drift(dt); if (this.clock > 1.2) { this.go("loose"); sound("slam"); this.bump(0.6); } this.paint(); return; }
    if (this.phase === "loose") {
      if (d.gone) { this.closed = true; this.hp = 0; } else this.drift(dt);
      this.brawl(dt); if (this.hp <= 0) { this.go("caught"); voice(5, "scream", 1.2); this.hot = []; } else this.paint(); return;
    }
    // caught: the window shakes, shrinks and shuts, and he falls out of the sky
    if (!d.gone) { this.shiver = 1; d.size(340 - ease(this.clock / 0.9) * 200); this.drift(dt, true); this.paint(); if (this.clock > 0.95) { d.close(); sound("glass"); this.bump(0.8); this.go("fall"); } }
    else if (this.phase === "caught") this.go("fall");
    if (this.phase === "fall") { if (this.at(0.7, dt)) { sound("slam"); this.bump(1); this.fx.ring(MID, MID, 420, "#fff", 0.6); this.fx.burst(MID, MID, 50, [LOOKS[5]!.body, "#fff"], 620, { life: 0.8 }); } if (this.clock > 1.3) this.over = true; }
  }
  private drift(dt: number, still = false) {
    const d = this.den!, r = d.room(); this.think -= dt;
    if (this.think <= 0 && !still) { // never far from the page, so that there is always something to shoot at
      this.think = 1.5 + Math.random() * 1.1; const side = Math.floor(Math.random() * 4), near = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), W = innerWidth, H = innerHeight;
      const at = [[W * Math.random() * 0.8, -60], [W - d.w * 0.7, H * Math.random() * 0.7], [W * Math.random() * 0.8, H - d.h * 0.7], [-d.w * 0.3, H * Math.random() * 0.7]][side]!; this.goal = { x: near(at[0]!, r.left, r.right), y: near(at[1]!, r.top, r.bottom) };
    }
    const k = still ? 0 : Math.min(1, dt * 2.6), s = this.shiver * 14; d.move(d.x + (this.goal.x - d.x) * k + Math.sin(this.time * 80) * s * 0.4, d.y + (this.goal.y - d.y) * k + Math.cos(this.time * 67) * s * 0.4, dt);
    const p = this.eye.pick(d.x + d.w / 2, d.y + d.h / 2); this.him = { x: Math.min(3200, Math.max(-2400, p.x)), y: Math.min(2400, Math.max(-3200, p.y)) };
  }
  private brawl(dt: number) {
    const { x: hx, y: hy } = this.him; this.fire -= dt; this.shoot -= dt;
    if (this.fire <= 0) {
      const wild = this.hp < 0.5; this.fire = wild ? 0.75 : 1.05; this.spin += 0.13; const to = Math.atan2(this.y - hy, this.x - hx), n = wild ? 9 : 7;
      for (let i = 0; i < n; i++) { const a = to + (i - (n - 1) / 2) * 0.17 + Math.sin(this.spin * 9) * 0.05; this.hot.push({ x: hx, y: hy, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, age: 0, color: BULLET }); }
    }
    if (this.shoot <= 0) {
      this.shoot = 0.13; const all = [{ x: this.x, y: this.y, c: "#ffffff" }, ...this.crew.flatMap((c, i) => c.taken ? [] : [{ ...this.spot(i), c: hue(i) }])], who = all.filter((_, i) => i === 0 || (i + Math.floor(this.time * 7.7)) % 3 === 0);
      for (const p of who) { const dx = hx - p.x, dy = hy - p.y, l = Math.hypot(dx, dy) || 1; this.shots.push({ x: p.x, y: p.y, vx: dx / l * 1300, vy: dy / l * 1300, age: 0, color: p.c }); }
    }
    for (const list of [this.hot, this.shots]) for (const b of list) { b.x += b.vx * dt; b.y += b.vy * dt; b.age += dt; }
    this.hot = this.hot.filter(b => b.age < 7 && Math.abs(b.x - MID) < 3400 && Math.abs(b.y - MID) < 3400);
    this.shots = this.shots.filter(b => {
      if ((b.x - hx) * b.vx + (b.y - hy) * b.vy < 0 && Math.hypot(b.x - hx, b.y - hy) > 60) return b.age < 3;
      const white = b.color === "#ffffff"; this.hp -= (white ? 0.45 : 0.55 / (Math.max(1, this.crew.length) / 3)) * 0.13 / LAST; this.shiver = Math.min(1, this.shiver + 0.12); return false;
    });
    for (const c of this.crew.filter(c => !c.taken).slice(0, this.hp < 0.66 && this.helped + this.crew.filter(c => c.taken).length < 2 && this.time % 4 < dt ? 1 : 0)) { c.taken = true; sound("window"); }
    if (!this.safe) for (const b of this.hot) if (this.touches(b.x, b.y, R)) {
      this.safe = 1.6; this.crew.push({ a: Math.atan2(this.y - MID, this.x - MID), far: 260, taken: false }); sound("died"); this.bump(0.8); this.fx.ring(this.x, this.y, 170, "#fff"); this.fx.burst(this.x, this.y, 30, "#fff", 420); this.fx.pop(this.x, this.y, "One more of you!"); break;
    }
  }
  private paint() {
    const d = this.den!; if (d.gone) return; const c = d.begin(), { w, h } = d, look = LOOKS[5]!, z = w / 340, t = this.time;
    c.fillStyle = look.arena; c.fillRect(0, 0, w, h); c.strokeStyle = look.line; c.lineWidth = 3; for (let r = 60; r < 300; r += 45) { c.beginPath(); c.arc(w / 2, h / 2, r * z + Math.sin(t * 4) * 3, 0, 7); c.stroke(); }
    const s = this.shiver * 7; boss(c, 5, w / 2 + Math.sin(t * 91) * s, h / 2 + 8 + Math.cos(t * 77) * s, z * (1 + Math.sin(t * 6) * 0.02), Math.max(0, this.hp), t * 1.3 % 20, this.shiver * 0.5, { crack: 1 - this.hp });
    const local = (x: number, y: number): [number, number] => { const [px, py] = this.eye.project(x, y); return [px - d.x, py - d.y]; }, inside = (x: number, y: number) => x > -20 && y > -20 && x < w + 20 && y < h + 20;
    for (const b of this.shots) { const [x, y] = local(b.x, b.y); if (!inside(x, y)) continue; const [u, v] = local(b.x - b.vx * 0.02, b.y - b.vy * 0.02); c.strokeStyle = b.color; c.lineWidth = 6; c.lineCap = "round"; c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.stroke(); }
    for (const b of this.hot) { const [x, y] = local(b.x, b.y); if (!inside(x, y)) continue; circle(c, x, y, 13, INK); circle(c, x, y, 10.5, BULLET); circle(c, x, y, 5.5, "#fff1e8"); }
    const got = this.crew.map((m, i) => ({ m, i })).filter(q => q.m.taken); got.forEach(({ i }, n) => { const x = 46 + n * 60, y = h - 40 - Math.abs(Math.sin(t * 9 + n)) * 14; circle(c, x, y, 21, INK); circle(c, x, y, 17, hue(i)); circle(c, x - 6, y - 3, 3.4, INK); circle(c, x + 6, y - 3, 3.4, INK); c.save(); c.translate(x, y); c.scale(1.3, 1.3); hat(c, i % 5, t); c.restore(); });
    c.textAlign = "center"; c.lineJoin = "round"; c.strokeStyle = INK; c.fillStyle = "#fff"; c.lineWidth = 7;
    const say = (s: string, x: number, y: number, size: number) => { c.font = `${size}px "Lilita One", "Arial Black", sans-serif`; c.strokeText(s, x, y); c.fillText(s, x, y); };
    if (got.length) say("Help! Click!", w / 2, 40, 26); else if (d.real && this.time > 6 && this.hp > 0.2 && Math.floor(t / 3) % 2) { c.textAlign = "right"; say("Not that button!", w - 14, 34, 22); }
  }
  override say(c: Ctx, _at: At) {
    if (this.phase === "button") { // one big button, and it is a mistake
      const k = 1 + Math.sin(this.time * 7) * 0.04; c.save(); c.translate(MID, 640); c.scale(k, k); c.fillStyle = INK; c.beginPath(); c.roundRect(-208, -58, 416, 122, 60); c.fill(); c.fillStyle = "#ff3d57"; c.beginPath(); c.roundRect(-198, -50, 396, 96, 48); c.fill(); c.textAlign = "center"; c.lineJoin = "round"; c.font = '62px "Lilita One", sans-serif'; c.strokeStyle = INK; c.lineWidth = 12; c.strokeText("Finish him!", 0, 20); c.fillStyle = "#fff"; c.fillText("Finish him!", 0, 20); c.restore();
    }
    if (this.phase === "climb" || (this.phase === "loose" && this.clock < 2.6)) words(c, "He got out!", this.clock < 2.6 && this.phase === "loose" ? ["Keep shooting. Dodge what comes back."] : [], 130, 92);
    if (this.phase === "fall") words(c, this.closed ? "You closed him. Good." : "Got him!", [], 130, 84);
  }
  override end() { this.den?.close(); }
}
