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
