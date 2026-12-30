import { expect, test } from "bun:test";
import { Fight, HZ, LEVELS, MID, lethal } from "../src/sim.ts";
import { bot, selves } from "./bot.ts";

test("a past self does exactly the same damage every loop", () => {
  const f = new Fight(0); bot(f, 0.6);
  const end = f.t, dealt = f.damage(end), hits = f.me.shots.filter(s => s.hit <= end).reduce((n, s) => n + s.power, 0);
  expect(dealt).toBe(hits); expect(dealt).toBeGreaterThan(20);
  f.again();
  expect(f.hp(0)).toBe(f.level.hp);
  expect(f.damage(end)).toBe(dealt);
});
test("nothing hurts in the first second, and bullets start at the clock", () => {
  for (const l of LEVELS) { for (const b of l.bullets) { expect(b.t0).toBeGreaterThanOrEqual(1); expect(b.t1).toBeGreaterThan(b.t0); } expect(lethal(l, MID, 710, 0.9)).toBe(false); }
});
test("you stay in the arena and out of the clock, and moving diagonally is not faster", () => {
  const f = new Fight(0); let far = 0;
  for (let i = 0; i < 50; i++) { f.step(i % 2 ? 1 : -1, -1); const n = f.me.x.length; far = Math.max(far, Math.hypot(f.me.x[n - 1]! - f.me.x[n - 2]!, f.me.y[n - 1]! - f.me.y[n - 2]!)); }
  expect(far).toBeLessThan(430 / HZ + 0.01);
  const g = new Fight(0); for (let i = 0; i < 59; i++) g.step(0, 1);
  expect(g.me.y.at(-1)).toBe(786);
});
test("every clock is beatable by good and clumsy players, and harder than the last", () => {
  const good = LEVELS.map((_, l) => selves(l, 0.6).n), clumsy = LEVELS.map((_, l) => selves(l, 0).n);
  expect(good[0]!).toBeGreaterThan(1); expect(good.at(-1)!).toBeGreaterThan(good[0]!);
  for (const n of [...good, ...clumsy]) expect(n).toBeLessThan(61);
}, 240000);
test("an orb goes to whoever gets there first, and a shield survives exactly one hit", () => {
  const f = new Fight(0), o = f.level.orbs[1]!; let saved = false;
  const chase = () => { for (;;) { const x = f.me.x.at(-1)!, y = f.me.y.at(-1)!, r = f.step((o.x - x) / 8, (o.y - y) / 8); if (f.me.shields.some(s => s.broke < Infinity)) saved = true; if (r !== "on") return r; } };
  const r = chase(), pick = f.me.picks.find(p => p.orb === 1);
  if (pick) { f.again(); expect(f.orbThere(1, pick.t)).toBe(false); expect(f.orbThere(1, o.t0 - 0.1)).toBe(false); if (r === "died") expect(saved).toBe(true); }
  expect(pick).toBeDefined();
  const g = new Fight(0); expect(g.orbThere(1, o.t0)).toBe(true); expect(g.orbThere(1, o.t0 - 0.1)).toBe(false);
});
test("a second shield does not erase the first", () => {
  const f = new Fight(5); f.me.shields.push({ up: 2, broke: 3 }); const o = f.level.orbs[3]!;
  f.tick = o.t0 * HZ; f.me.x.push(o.x); f.me.y.push(o.y); f.step(0, 0);
  expect(f.me.shields.map(s => s.broke)).toEqual([3, Infinity]);
});
test("a fallen self leaves one rocket for five seconds, and taking it hits the clock without changing the past", () => {
  const f = new Fight(0); while (f.step(0, 0) === "on"); expect(f.me.died).toBe(true);
  const past = f.me, end = f.t, copy = JSON.stringify(past); f.again();
  expect(f.drops(end - 0.1)).toHaveLength(0); expect(f.drops(end + 0.1)).toHaveLength(1); expect(f.drops(end + 5.1)).toHaveLength(0);
  f.tick = Math.round(end * HZ); f.me.x.push(past.x.at(-1)!); f.me.y.push(past.y.at(-1)!); f.step(0, 0);
  expect(f.me.claims).toHaveLength(1); expect(f.me.shots.some(s => s.kind === "drop" && s.power === 20)).toBe(true);
  expect(f.drops(f.t)).toHaveLength(0); expect(JSON.stringify(past)).toBe(copy);
});
test("the white slice is exactly what past selves go on to do", () => {
  const f = new Fight(1); bot(f, 0.6); f.again(); bot(f, 0.3); f.again();
  expect(f.promise).toBe(f.pastDamage(20)); expect(f.promise).toBeGreaterThan(50);
});
test("steering straight at the clock is survivable at first on every clock", () => {
  for (let i = 0; i < 6; i++) { const f = new Fight(i); while (f.step((MID - f.me.x.at(-1)!) / 50, (MID - f.me.y.at(-1)!) / 50) === "on"); expect(f.t).toBeGreaterThan(1.04); }
});
