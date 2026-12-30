import { expect, test } from "bun:test";
import { Fight, HZ, TURN, TURNER } from "../src/sim.ts";
import { bot } from "./bot.ts";

/** Plays until Sir Tock is about to turn time round. */
function ready() { const f = new Fight(TURNER); for (let n = 0; n < 40; n++) { if (bot(f, 0.6, () => f.turning) === "on") return f; f.again(); } throw new Error("never"); }
test("time turns round once: one life becomes three selves, and each is replayed exactly", () => {
  const f = ready(), before = f.past.length, at = f.tick, lives = f.lives; f.turn(); expect(f.dir).toBe(-1); expect(f.turning).toBe(false);
  let low = at; while (f.dir < 0) { const r = f.step(Math.sin(f.tick / 9), -1); low = Math.min(low, f.tick); if (r === "died") break; }
  if (!f.me.died) {
    expect(at - low).toBe(TURN * HZ); expect(f.past.length).toBe(before + 2); expect(f.lives).toBe(lives);
    expect(f.me.x.length).toBe(f.tick + 1); expect(f.me.born).toBe(f.t);
  }
  const back = f.me.died ? f.me : f.past.at(-1)!; expect(back.back).toBe(true); expect(back.x.length).toBe(at + 1); expect(back.shots.length).toBeGreaterThan(3);
  for (let i = 1; i < back.shots.length; i++) expect(back.shots[i]!.t).toBeGreaterThanOrEqual(back.shots[i - 1]!.t);
  if (!f.me.died) bot(f, 1); const dealt = f.damage(20), copy = JSON.stringify(f.everyone); f.again();
  expect(f.pastDamage(20)).toBe(dealt); expect(JSON.stringify(f.past)).toBe(copy); expect(f.lives).toBe(lives + 1);
});
test("walking into the self you were ends the life", () => {
  const f = ready(); f.turn(); const old = f.past.at(-1)!; let r = "on";
  for (let k = 0; k < 600 && r === "on" && f.dir < 0; k++) { const [x, y] = f.here; r = f.step((old.x[f.tick - 1]! - x) / 7, (old.y[f.tick - 1]! - y) / 7); }
  expect(r).toBe("died"); expect(f.paradox || f.me.died).toBe(true); f.again(); expect(f.paradox).toBe(false); expect(f.dir).toBe(1);
});
