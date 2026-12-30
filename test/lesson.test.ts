import { expect, test } from "bun:test";
import { Lesson } from "../src/lesson.ts";
import { Futures } from "../src/save.ts";
import { LEVELS } from "../src/sim.ts";
/** Plays the lesson until `stop`, going to `to` or standing still. */
function run(l: Lesson, stop: () => boolean, to = () => l.goal as { x: number; y: number } | null) {
  for (let i = 0; i < 60 * 60 && !stop(); i++) {
    const [x, y] = l.fight.here, g = to(); l.before(); const r = g ? l.fight.step((g.x - x) / 8, (g.y - y) / 8) : l.fight.step(0, 0);
    if (r === "won") return "won"; if (r !== "on") { l.over(r); return r; }
    const now = l.after(); if (now === "late") { l.over("died"); return "late"; }
    if (l.fight.rescue !== null) { const s = l.fight.past[0]!, all = new Futures(l.fight.level, s.x.at(-1)!, s.y.at(-1)!, l.fight.tick); while (!all.done) all.step(); l.fight.extend(all.path); }
    if (l.fight.brink) l.fight.throw();
  }
  return "stopped";
}
const toPast = () => { const l = new Lesson(); run(l, () => l.step === "fall"); expect(run(l, () => false)).toBe("died"); l.rewound(); return l; };
test("the lesson goes from the first move to a win, and past you is saved on the way", () => {
  const before = JSON.stringify(LEVELS[0]), l = new Lesson(), met = new Set<string>(); let r = "";
  for (let i = 0; i < 12 && r !== "won"; i++) { r = run(l, () => { met.add(l.step); return false; }); if (r !== "won") l.rewound(); }
  expect(r).toBe("won"); expect([...met]).toEqual(["move", "shoot", "dodge", "fall", "past", "save", "finish"]); expect(l.fight.past[0]!.gold).toBe(true);
  expect(JSON.stringify(LEVELS[0])).toBe(before);
}, 60000);
test("you can take all the time you want before the bullets start", () => {
  const l = new Lesson(); run(l, () => false, () => null); expect(l.step).toBe("move"); expect(l.fight.t).toBeLessThan(16.1); expect(l.fight.hp()).toBeGreaterThan(100);
});
test("nothing kills you while you learn to dodge", () => {
  const l = new Lesson(); run(l, () => l.step === "dodge"); const r = run(l, () => l.step === "fall", () => ({ x: 400, y: 400 })); expect(r).toBe("stopped"); expect(l.fight.t).toBeGreaterThanOrEqual(7);
});
test("if past you dies alone, you get the same life again and nobody is added", () => {
  const l = toPast(); expect(l.step).toBe("past"); const r = run(l, () => l.step === "save"); expect(r).toBe("stopped");
  expect(run(l, () => false, () => { const g = l.goal!; return { x: 800 - g.x, y: 800 - g.y }; })).toBe("late"); l.rewound();
  expect(l.fight.past).toHaveLength(1); expect(l.step).toBe("past"); expect(l.fight.orbThere(1, 1.5)).toBe(true);
});
