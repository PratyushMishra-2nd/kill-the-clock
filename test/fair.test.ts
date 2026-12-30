// Things that once killed players unfairly, or went wrong between two scenes.
import { expect, test } from "bun:test";
import { Cinema, COUNT, HOT, SHOW } from "../src/cinema.ts";
import { Fx } from "../src/fx.ts";
import { BOSS_R, Fight, HAND_R, LEVELS, ME_R, toHand } from "../src/sim.ts";
import { bot, brink } from "./bot.ts";
test("an easy clock keeps every egg, so shards never come out of nothing", () => {
  for (let i = 0; i < 7; i++) { const l = new Fight(i, 0).level, eggs = l.bullets.filter(b => b.r === 17); expect(eggs.length).toBe(LEVELS[i]!.bullets.filter(b => b.r === 17).length); for (const b of l.bullets) if (b.r0 === 6) expect(eggs.some(e => Math.abs(e.t1 - b.t0) < 1e-6)).toBe(true); }
});
test("a hand ends where its picture ends", () => {
  expect(toHand(300, 0, 0, BOSS_R, 290, HAND_R)).toBe(10); expect(toHand(200, HAND_R, 0, BOSS_R, 290, HAND_R)).toBeLessThan(1e-9); expect(toHand(290 + ME_R + 0.1, HAND_R, 0, BOSS_R, 290, HAND_R)).toBeGreaterThan(ME_R); expect(toHand(0, 200, Math.PI / 2, BOSS_R, 290, HAND_R)).toBeLessThan(1e-9);
});
test("nothing in the film goes from dark to deadly without a warning", () => {
  for (let n = 0; n < 3; n++) {
    const a = new Cinema(brink(2, 2 + n), new Fx(), () => {}), dt = 1 / 60; let bad = 0; /* how long each spot has been at least dim */ const dim = new Map<number, number>();
    for (let f = COUNT * 3 + 0.6; f < COUNT * 3 + SHOW - 0.02; f += dt) for (let x = -380, i = 0; x < 390; x += 20) for (let y = -380; y < 390; y += 20, i++) {
      let most = 0; const b = a.shine(x, y, f)[0]; if (b <= HOT) { dim.set(i, 0); continue; } if (dim.get(i) !== 0) continue; dim.set(i, 1); /* newly bright: something near it was already lit */
      for (const [u, v] of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30], [22, 22], [-22, 22], [22, -22], [-22, -22]] as const) most = Math.max(most, a.shine(x + u, y + v, f - dt)[0]); if (most < 0.4) bad++;
    }
    expect(bad).toBe(0);
  }
});
test("Midnight gives you a rest between the floor and the wall", () => {
  let rested = 0; for (let n = 0; n < 4; n++) { const f = new Fight(5); for (let k = 0; k < 30 && !f.opened; k++) { bot(f, 0.5 + n * 0.1, () => f.opening); if (f.opening) { f.open(0.1); expect(f.brink).toBe(false); rested++; } else { if (f.won) break; f.again(); } } }
  expect(rested).toBeGreaterThan(2);
});
