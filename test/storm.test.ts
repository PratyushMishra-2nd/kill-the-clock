import { expect, test } from "bun:test";
import { SQUARES, load, plain } from "../src/storm.ts";
const fast = await load(await Bun.file("src/storm.wasm").arrayBuffer());
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Runs both engines on copies of the same data, a few times over, and wants every byte equal. */
function same(name: keyof typeof plain, make: () => any[]) {
  for (let i = 0; i < 5; i++) {
    const a = make(), b = a.map(v => typeof v === "number" ? v : v.slice());
    const start = performance.now(), slow = (plain[name] as any)(...a), mid = performance.now(), quick = (fast[name] as any)(...b), end = performance.now();
    if (i === 4) console.log(`${name}: TypeScript ${(mid - start).toFixed(2)} ms, Blood ${(end - mid).toFixed(2)} ms`);
    expect(quick).toBe(slow); a.forEach((v, j) => { if (typeof v !== "number") expect(Buffer.compare(Buffer.from(v.buffer), Buffer.from(b[j].buffer))).toBe(0); });
  }
}
const spread = (n: number, size = 800) => Float32Array.from({ length: n }, () => rnd() * size);
const piece = (i: number) => [rnd() * 840 - 420, rnd() * 300, rnd() * 840 - 420, rnd() * 600 - 300, rnd() * 600 - 300, rnd() * 600 - 300][i % 6]!;
test("pile matches", () => same("pile", () => { const p = Float32Array.from({ length: 72000 }, (_, i) => piece(i)), h = new Float32Array(SQUARES * SQUARES), r = new Float32Array(12000); for (let k = 0; k < 40; k++) plain.pile(p, h, r, 30, 40, 60, 1 / 60); return [p, h, r, 30, 40, 60, 1 / 60]; }));
test("hole matches", () => same("hole", () => [spread(40000), 300, 500, 90000, 0.8, 0.99, 20, 1 / 60]));
test("pieces come to rest in heaps, and none are lost", () => {
  const p = Float32Array.from({ length: 24000 }, (_, i) => [0, 100, 0, rnd() * 500 - 250, rnd() * 500, rnd() * 500 - 250][i % 6]!), h = new Float32Array(SQUARES * SQUARES), r = new Float32Array(4000); let still = 0;
  for (let k = 0; k < 400; k++) still = plain.pile(p, h, r, 9999, 9999, 1, 1 / 60);
  expect(still).toBeGreaterThan(3400); expect(p.every(Number.isFinite)).toBe(true); expect(Math.max(...h)).toBeGreaterThan(3);
});
test("swarm matches", () => same("swarm", () => [spread(32000), spread(16000, 2), 400, 400, 300, 60, 0.9, 1 / 60]));
test("crowd matches", () => same("crowd", () => [Uint8Array.from({ length: 4000 }, () => rnd() * 256), Float32Array.from({ length: 15000 }, (_, i) => [Math.floor(rnd() * 900) * 2, 2 + Math.floor(rnd() * 190), Math.cos(i), Math.sin(i), rnd() * 20][i % 5]!), new Float32Array(6000), 15.37]));
test("strike matches", () => same("strike", () => [spread(6000), new Uint8Array(3000).fill(1), Float32Array.from({ length: 600 }, (_, i) => i % 3 === 2 ? 14 : rnd() * 800)]));
