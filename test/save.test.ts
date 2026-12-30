import { expect, test } from "bun:test";
import { Futures } from "../src/save.ts";
import { Fight, LOOP, TICKS, lethal } from "../src/sim.ts";
/** Stands still until it dies, then comes back to that spot with a shield. */
function rescued(level: number) {
  const f = new Fight(level); let r; while ((r = f.step(0, 0)) === "on"); expect(r).toBe("died"); const [x, y] = f.here, at = f.tick; f.again();
  f.me.shields.push({ up: 0, broke: Infinity }); expect(f.doomed()).toEqual({ from: 0, x, y, t: at / 60 });
  while (f.rescue === null && f.tick < TICKS) { const [px, py] = f.here; expect(f.step((x - px) / 8, (y - py) / 8)).toBe("on"); } expect(f.tick).toBe(at); return { f, x, y, at };
}
test("a shield in the right place takes the bullet that killed you, and he lives to the end", () => {
  for (const level of [0, 2, 4]) {
    const { f, x, y, at } = rescued(level), before = f.promise, all = new Futures(f.level, x, y, at), t0 = performance.now(); while (!all.done) all.step();
    const cost = performance.now() - t0, path = all.path; let hits = 0; path.forEach(([px, py], i) => { const t = at / 60 + i / 20; if (i > 14 && t < LOOP && lethal(f.level, px, py, t)) hits++; });
    console.log(`clock ${level + 1}: ${all.left} of ${all.first.length} futures never died, ${Math.round(cost)} ms`); expect(hits).toBe(0);
    f.extend(path); const s = f.past[0]!; expect(s.died).toBe(false); expect(s.gold).toBe(true); expect(s.x.length).toBe(TICKS + 1); expect(f.promise).toBeGreaterThan(before + 20); expect(f.rescue).toBeNull(); expect(f.doomed()).toBeNull();
    let far = 0; for (let k = at + 1; k <= TICKS; k++) far = Math.max(far, Math.hypot(s.x[k]! - s.x[k - 1]!, s.y[k]! - s.y[k - 1]!)); expect(far).toBeLessThan(8);
    expect(f.step(0, 0)).toBe("on"); // and the shield still covers you for a moment
  }
});
test("nobody is saved without a shield, or from the wrong place", () => {
  const f = new Fight(0); while (f.step(0, 0) === "on"); f.again(); expect(f.doomed()).toBeNull(); const end = f.past[0]!.x.length; f.me.shields.push({ up: 0, broke: Infinity });
  while (f.tick < end + 3 && f.step(1, 0) === "on"); expect(f.rescue).toBeNull(); expect(f.past[0]!.died).toBe(true);
});
