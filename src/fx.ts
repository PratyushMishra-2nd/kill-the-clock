// Sparks and debris. Decoration only: the fight never reads any of this.
import type { Ctx } from "./draw.ts";
interface Bit { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; color: string; shape: "dot" | "gear" | "strip"; turn: number }
interface Pop { x: number; y: number; text: string; age: number }
/** A ring that races outwards from a hit. */
interface Ring { x: number; y: number; age: number; life: number; size: number; color: string }
export class Fx {
  bits: Bit[] = []; pops: Pop[] = []; rings: Ring[] = [];
  clear() { this.bits = []; this.pops = []; this.rings = []; }
  ring(x: number, y: number, size: number, color: string, life = 0.45, late = 0) { if (this.rings.length < 24) this.rings.push({ x, y, size, color, life, age: -late }); }
  burst(x: number, y: number, n: number, color: string | string[], speed: number, o: Partial<Bit> = {}) {
    for (let i = 0; i < n && this.bits.length < 500; i++) {
      const a = Math.random() * 7, v = speed * (0.3 + Math.random() * 0.7);
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 0.25 + Math.random() * 0.4, size: 3 + Math.random() * 4, color: typeof color === "string" ? color : color[i % color.length]!, shape: "dot", turn: Math.random() * 7, ...o });
    }
  }
  pop(x: number, y: number, text: string) { this.pops.push({ x, y, text, age: 0 }); }
  update(dt: number, gravity = 0) {
    for (const b of this.bits) { b.age += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += gravity * dt; b.vx *= 1 - dt; b.turn += dt * 5; }
    this.bits = this.bits.filter(b => b.age < b.life);
    for (const r of this.rings) r.age += dt;
    this.rings = this.rings.filter(r => r.age < r.life);
    for (const p of this.pops) p.age += dt;
    this.pops = this.pops.filter(p => p.age < 1);
  }
  sparks(c: Ctx) {
    for (const r of this.rings) if (r.age > 0) { const k = r.age / r.life; c.globalAlpha = 0.7 * (1 - k); c.strokeStyle = r.color; c.lineWidth = 12 * (1 - k); c.beginPath(); c.arc(r.x, r.y, r.size * (1 - (1 - k) ** 3), 0, 7); c.stroke(); } c.globalAlpha = 1;
    for (const b of this.bits) {
      const k = 1 - b.age / b.life; c.fillStyle = b.color; c.save(); c.translate(b.x, b.y); c.rotate(b.turn);
      if (b.shape === "dot") { c.beginPath(); c.arc(0, 0, b.size * k, 0, 7); c.fill(); }
      else if (b.shape === "strip") { c.globalAlpha = Math.min(1, k * 3); c.fillRect(-b.size, -b.size / 3, b.size * 2, b.size / 1.5); }
      else { c.globalAlpha = Math.min(1, k * 3); for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 4); c.fillRect(-b.size, -b.size / 4, b.size * 2, b.size / 2); } c.beginPath(); c.arc(0, 0, b.size * 0.7, 0, 7); c.arc(0, 0, b.size * 0.3, 0, 7, true); c.fill(); }
      c.restore();
    }
  }
  /** `at` says where an arena point is on the canvas. */
  words(c: Ctx, at = (x: number, y: number): [number, number] => [x, y]) {
    c.textAlign = "center"; c.lineJoin = "round"; c.font = '30px "Lilita One", sans-serif';
    for (const p of this.pops) { const [x, y] = at(p.x, p.y); c.globalAlpha = Math.min(1, (1 - p.age) * 3); c.strokeStyle = "#160a24"; c.lineWidth = 9; c.strokeText(p.text, x, y - 34 - p.age * 40); c.fillStyle = "#fff"; c.fillText(p.text, x, y - 34 - p.age * 40); }
    c.globalAlpha = 1;
  }
}
