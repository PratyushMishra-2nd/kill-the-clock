import { expect, test } from "bun:test";
import { BACK, CROWD, Crown } from "../src/crown.ts";
import { Fx } from "../src/fx.ts";
import { pack, paths } from "../src/life.ts";
import { BRINK, Fight, LEVELS, STORM } from "../src/sim.ts";
import { Wall, worth } from "../src/wall.ts";
import { bot } from "./bot.ts";

const brink = (level: number) => { const f = new Fight(level); for (;;) { bot(f, 1); if (f.stormed) return f; f.again(); } };
test("the wall comes once, its hit repeats in every later loop, and it cannot be used twice", () => {
  const f = brink(0), all = f.everyone.flatMap(s => s.shots).filter(s => s.kind === "storm");
  expect(all).toHaveLength(1); expect(all[0]!.power).toBe(Math.round(f.level.hp * STORM)); expect(f.brink).toBe(false);
  const by = f.everyone.find(s => s.shots.includes(all[0]!))!; if (by === f.me) f.again();
  expect(f.pastDamage(all[0]!.t) - f.pastDamage(all[0]!.t - 0.001)).toBeGreaterThanOrEqual(all[0]!.power);
  expect(BRINK).toBeGreaterThan(STORM); // an ordinary throw never kills by itself; the best one does
  expect(worth(0)).toBeLessThan(worth(0.2)); expect(worth(0.2)).toBeLessThan(worth(0.4)); expect(worth(1)).toBeGreaterThanOrEqual(BRINK);
});
test("the dash lasts four seconds wherever you stand, smashing more is worth more, and nothing smashed still ends well", () => {
  for (const l of [LEVELS[0]!, LEVELS[6]!]) for (const [x, y] of [[400, 710], [14, 14], [786, 400], [400, 270], [14, 786], [690, 400], [400, 560]] as const) {
    const w = new Wall(l, x, y), seen: string[] = []; expect(w.n).toBeGreaterThan(6500);
    let went = 0;
    for (let i = 0; i < 60 * 30 && w.phase !== "over"; i++) { const lazy = x === 14, p = w.update(1 / 60, lazy ? 0 : Math.cos(i / 9), lazy ? 0 : Math.sin(i / 23)); if (w.phase === "dash") went += 1 / 60; if (p) seen.push(p); }
    expect(seen).toEqual(["dash", "wind", "fly", "impact", "over"]); expect(Math.hypot(w.x - x, w.y - y)).toBeLessThan(2); expect(went).toBeGreaterThan(3.9); expect(went).toBeLessThan(5.4);
    if (x === 14) expect(w.caught).toBe(0); else { expect(w.caught).toBeGreaterThan(500); console.log(`smashed ${w.caught} of ${w.n}, worth ${(w.part * 100).toFixed(0)}%`); }
    expect(w.part).toBeGreaterThan(0.05);
  }
});
test("a life survives being saved, and broken ones are skipped", () => {
  const f = new Fight(0); bot(f, 0.6); const p = paths([pack(f.me), "%%%", "", btoa("abc")]);
  expect(p.start).toEqual([0]); expect(p.steps[0]).toBe(Math.ceil(f.me.x.length / 6));
  for (let i = 0; i < p.steps[0]!; i++) expect(Math.abs(p.bytes[i * 2]! * 3.125 - f.me.x[i * 6]!)).toBeLessThan(3.2);
});
test("as the clock you always die in the end, but not before everyone has come", () => {
  const f = new Fight(0); bot(f, 0.6);
  for (const spin of [0, 1]) for (const saved of [[], [pack(f.me)]]) {
    const k = new Crown(saved, new Fx()); let most = 0;
    while (!k.dead && k.t < 90) { k.update(1 / 60, null, spin); most = Math.max(most, k.here); }
    expect(k.dead).toBe(true); expect(k.t).toBeGreaterThan(25); expect(k.t).toBeLessThan(75); expect(most).toBeGreaterThan(CROWD / 3);
    console.log(`spin ${spin}, ${saved.length} saved: died at ${k.t.toFixed(1)} s, most at once ${most}`);
  }
  expect(BACK).toBeGreaterThan(0);
});
