import { Fight, HZ, MID, SPEED, lethal } from "../src/sim.ts";
const DIRS: [number, number][] = [[0, 0], ...Array.from({ length: 8 }, (_, i): [number, number] => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)])];
/** Dodges by looking ahead. `skill` 1 thinks 12 times a second; low skill looks less often and closer. */
export function bot(f: Fight, skill: number, stop?: () => boolean) {
  const think = Math.round(5 + (1 - skill) * 22), look = 0.25 + skill * 0.65, want = 330 - skill * 130; let dir: [number, number] = [0, 0];
  for (;;) {
    if (f.tick % think === 0) {
      const [x, y] = f.here; let best = -1e9;
      for (const d of DIRS) {
        let score = 0;
        for (let u = 1 / 15; u <= look; u += 1 / 15) {
          const m = Math.min(u, 0.3) * SPEED, px = Math.min(786, Math.max(14, x + d[0] * m)), py = Math.min(786, Math.max(14, y + d[1] * m));
          if (lethal(f.level, px, py, f.t + u * f.dir, 6)) { score -= 1000 * (1.2 - u); break; }
        }
        const m = 0.3 * SPEED, o = f.level.orbs.find((_, i) => f.orbThere(i, f.t)); if (o && skill > 0.2) score -= Math.hypot(o.x - x - d[0] * m, o.y - y - d[1] * m) * 0.5; else score -= Math.abs(Math.hypot(x + d[0] * m - MID, y + d[1] * m - MID) - want) * 0.3;
        if (score > best) { best = score; dir = d; }
      }
    }
    if (stop?.()) return "on";
    if (f.brink) f.throw(); if (f.turning) f.turn(); if (f.opening) f.open();
    const r = f.step(...dir); if (r !== "on") return r;
  }
}
export function selves(level: number, skill: number, limit = 60, hard = 1) {
  const f = new Fight(level, hard), lives: number[] = [];
  while (f.lives <= limit) { const r = bot(f, skill); lives.push(f.tick / HZ); if (r === "won") return { n: f.lives, lives, f }; f.again(); }
  return { n: Infinity, lives, f };
}
/** Plays until the clock is nearly beaten, and stops there. */
export function brink(level: number, lives = 3) { const f = new Fight(level); f.level.hp = 90; for (;;) { if (f.brink && f.past.length >= lives) return f; bot(f, 0.6, () => f.brink && f.past.length >= lives); if (f.brink && f.past.length >= lives) return f; f.won = false; f.stormed = false; f.me.died = true; f.again(); if (f.past.length >= lives) f.level.hp = 400; } }
