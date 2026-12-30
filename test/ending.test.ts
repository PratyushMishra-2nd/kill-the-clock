import { expect, test } from "bun:test";
import { createCanvas } from "@napi-rs/canvas";
import { Crown, ZOOM } from "../src/crown.ts";
import { Fx } from "../src/fx.ts";
// The real page needs far too long to win seven fights, so the last scene is only drawn here, from start to end.
test("the ending draws at every moment without trouble", () => {
  globalThis.OffscreenCanvas = function (w: number, h: number) { return createCanvas(w, h); } as any;
  const c = createCanvas(800, 800).getContext("2d") as any, k = new Crown([], new Fx());
  while (k.after < ZOOM + 3) { for (let i = 0; i < 30; i++) k.update(1 / 60, { x: 700, y: 300 }, 0); k.draw(c, false); }
  expect(k.dead).toBe(true);
}, 60000);
test("what you aimed as the clock comes back as a clock of its own, one layer for each crown", async () => {
  const saved: Record<string, string> = {}; Object.assign(globalThis, { localStorage: { getItem: (k: string) => saved[k] ?? null, setItem: (k: string, v: string) => { saved[k] = v; } } });
  const { aims, keepAims } = await import("../src/life.ts"), { LAYERS, mine } = await import("../src/sim.ts"), spin = (s: number) => Array.from({ length: 200 }, (_, i) => i * s);
  expect(aims()).toEqual([]); keepAims([1, 2, 3]); expect(aims()).toEqual([]); // too short to be worth anything
  for (let i = 0; i < 5; i++) keepAims(spin(-0.1 * i));
  const all = aims(); expect(all.length).toBe(LAYERS); expect(all[2]![1]!).toBeCloseTo(Math.PI * 2 - 0.4, 1);
  expect(mine(all).bullets.length).toBeGreaterThan(mine(all.slice(2)).bullets.length); for (const b of mine(all).bullets) expect(b.t0).toBeGreaterThanOrEqual(1);
});
