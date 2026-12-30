import { expect, test } from "bun:test";
import type { Act } from "../src/act.ts";
import { COUNT, Cinema, HOT, SHOW, SIDE } from "../src/cinema.ts";
import { Fx } from "../src/fx.ts";
import { Hole } from "../src/hole.ts";
import { Mutiny } from "../src/mutiny.ts";
import { Fight, MID } from "../src/sim.ts";
import { Wreck } from "../src/wreck.ts";
import { bot } from "./bot.ts";
/** Plays until the clock is nearly beaten, and stops there. */
export function brink(level: number, lives = 3) { const f = new Fight(level); f.level.hp = 90; for (;;) { if (f.brink && f.past.length >= lives) return f; bot(f, 0.6, () => f.brink && f.past.length >= lives); if (f.brink && f.past.length >= lives) return f; f.won = false; f.stormed = false; f.me.died = true; f.again(); if (f.past.length >= lives) f.level.hp = 400; } }
const run = (a: Act, steer: (a: any) => [number, number], limit = 40) => { let s = 0; while (!a.over && !a.lost && s < limit) { a.update(1 / 60, () => steer(a)); s += 1 / 60; } return s; };
test("the black hole is grabbed, eats everything and gives it back", () => {
  const a = new Hole(brink(1), new Fx(), () => {}), took = run(a, a => a.phase === "offer" ? [a.orb.x - a.x, a.orb.y - a.y] : [(a.x - a.sky.x) / 9, (a.y - a.sky.y) / 9]);
  expect(a.lost).toBe(false); expect(a.over).toBe(true); expect(a.part).toBeGreaterThan(0.2); expect(took).toBeLessThan(13); expect(a.eaten).toBe(8600);
  const b = new Hole(brink(1), new Fx(), () => {}); b.fight.me.shields = []; run(b, b => [b.sky.x - b.x, b.sky.y - b.y]); expect(b.lost || b.phase === "offer").toBe(true); // it wants you too
});
test("the film shows three, two, one and your death, and can be lived through", () => {
  let lived = 0; for (let n = 0; n < 4; n++) {
    const a = new Cinema(brink(2, 2 + n), new Fx(), () => {}); a.fight.me.shields = [];
    const ahead = (a: Cinema, x: number, y: number) => { let worst = 0; for (const t of [0.1, 0.25, 0.4]) for (const [u, v] of [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10]] as const) worst = Math.max(worst, a.shine(x + u - MID, y + v - MID, a.film + t)[0]); for (const [u, v] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]] as const) worst = Math.max(worst, a.glow[Math.floor((y + v) / (800 / SIDE)) * SIDE + Math.floor((x + u) / (800 / SIDE))] ?? 0); return worst; };
    let last: [number, number] = [0, 0]; run(a, a => { let best: [number, number] = [0, 0], low = 1e9; for (let k = 0; k < 17; k++) { const q = k * Math.PI / 8, d: [number, number] = k ? [Math.cos(q), Math.sin(q)] : [0, 0], x = Math.min(780, Math.max(20, a.x + d[0] * 60)), y = Math.min(780, Math.max(20, a.y + d[1] * 60)), s = ahead(a, x, y) + Math.hypot(x - MID, y - MID - 330) / 9000 + Math.hypot(d[0] - last[0], d[1] - last[1]) / 30; if (s < low) { low = s; best = d; } } return last = best; });
    if (a.over) { lived++; expect(a.part).toBe(0.25); }
  }
  expect(lived).toBeGreaterThan(1);
  const a = new Cinema(brink(2), new Fx(), () => {}), count = (f: number) => { let n = 0; for (let x = -390; x < 400; x += 10) for (let y = -390; y < 400; y += 10) if (a.shine(x, y, f)[0] > HOT) n++; return n; };
  expect(count(0.1)).toBe(0); expect(count(0.6)).toBeGreaterThan(300); expect(count(COUNT * 3 + SHOW - 0.05)).toBeGreaterThan(80); // it never lights up without a warning
});
test("the mutiny is won by standing where he is about to hit", () => {
  const f = brink(4, 5), a = new Mutiny(f, new Fx(), () => {}, true); f.me.shields = []; run(a, () => [Math.sin(a.clock * 3), Math.cos(a.clock * 2.2)], 60); expect(a.over || a.lost).toBe(true);
});
test("the wreckage gets up, is taken apart, and what is left can be switched off", () => {
  const f = brink(6, 4), a = new Wreck(f, new Fx(), () => {}), seen = new Set<string>(), top = () => { let n = 0; for (let i = 1; i < a.rubble.p.length; i += 6) if (a.rubble.p[i]! > 90) n++; return n; }; let tall = 0, low = 1e9, t0 = performance.now(), frames = 0;
  const took = run(a, a => { seen.add(a.phase); frames++; if (a.phase === "fight" && a.clock > 0.5 && a.hp > 0.9) tall = Math.max(tall, top()); if (a.phase === "tiny") { low = Math.min(low, top()); return [a.him.x - a.x, a.him.y - a.y]; } return [Math.cos(a.clock * 1.3), Math.sin(a.clock * 1.3)]; }, 70);
  console.log(`giant: ${took.toFixed(1)} s, ${((performance.now() - t0) / frames).toFixed(2)} ms a frame, ${tall} pieces up high, ${low} at the end`);
  expect([...seen]).toEqual(["pile", "rise", "fight", "crumble", "tiny", "off"]); expect(a.over).toBe(true); expect(a.lost).toBe(false); expect(tall).toBeGreaterThan(5000); expect(low).toBeLessThan(400); expect(took).toBeLessThan(45);
});
