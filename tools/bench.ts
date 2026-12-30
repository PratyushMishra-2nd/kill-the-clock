// Races the crowd engine in Blood, C and TypeScript on the jobs the game gives it. Run: bun run bench
// It runs in Node, which has the same JavaScript engine as Chrome and Edge. Every result must match byte for byte.
import { readFileSync } from "node:fs";
import { SQUARES, load, plain } from "../src/storm.ts";
const file = (path: string) => load(new Uint8Array(readFileSync(path))), engines: Record<string, any> = { Blood: await file("src/storm.wasm"), C: await file("bench/storm.wasm"), TypeScript: plain }, names = Object.keys(engines);
for (const path of process.argv.slice(2)) engines[path] = await file(path), names.push(path);
let seed = 7; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647, fill = (n: number, g: (i: number) => number) => Float32Array.from({ length: n }, (_, i) => g(i));
/** Each job is about as big as the biggest one in the game. */
const jobs: Record<string, [string, () => any[]]> = {
  strike: ["4,000 futures against 100 bullets", () => [fill(8000, () => r() * 800), new Uint8Array(4000).fill(1), fill(300, i => i % 3 === 2 ? 26 : r() * 800)]],
  swarm: ["7,200 bullets fly into a ball", () => [fill(28800, () => r() * 800), fill(14400, () => r() * 2), 400, 400, 300, 60, 0.9, 1 / 60]],
  hole: ["8,600 leaves and bullets fall into a black hole", () => [fill(34400, i => i % 4 < 2 ? r() * 800 : r() * 200 - 100), 300, 500, 90000, 0.8, 0.99, 20, 1 / 60]],
  crowd: ["3,000 saved lives replay", () => [Uint8Array.from({ length: 4000 }, () => r() * 256), fill(15000, i => [Math.floor(r() * 900) * 2, 2 + Math.floor(r() * 190), Math.cos(i), Math.sin(i), r() * 20][i % 5]!), new Float32Array(6000), 12]],
  pile: ["11,000 pieces drop into heaps", () => { const p = fill(66000, i => [r() * 840 - 420, r() * 300, r() * 840 - 420, r() * 600 - 300, r() * 600 - 300, r() * 600 - 300][i % 6]!), heap = new Float32Array(SQUARES * SQUARES), rank = new Float32Array(11000); for (let k = 0; k < 30; k++) plain.pile(p, heap, rank, 30, 40, 60, 1 / 60); return [p, heap, rank, 30, 40, 60, 1 / 60]; }],
};
const ROUNDS = 600, WARM = 200, copy = (a: any[]) => a.map(v => typeof v === "number" ? v : v.slice()), middle = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1]!;
console.log(`Node ${process.versions.node}, V8 ${process.versions.v8}. Milliseconds for one step, middle of ${ROUNDS - WARM} runs.\n\n| Job | ${names.join(" | ")} |\n| --- | ${names.map(() => "---").join(" | ")} |`);
for (const [job, [what, make]] of Object.entries(jobs)) {
  const start = make(), times = names.map(() => [] as number[]);
  for (let k = 0; k < ROUNDS; k++) {
    let first: any[] | null = null, count = 0;
    for (let i = 0; i < names.length; i++) { // a new order each round, so nobody always goes first
      const who = (i + k) % names.length, a = copy(start), t = performance.now(), n = engines[names[who]!][job](...a), took = performance.now() - t; if (k >= WARM) times[who]!.push(took);
      if (k % 100) continue; if (!first) { first = a; count = n; } else if (n !== count || a.some((v, j) => typeof v !== "number" && Buffer.compare(Buffer.from(v.buffer), Buffer.from(first![j].buffer)))) throw new Error(`${names[who]} disagrees on ${job}`);
    }
  }
  console.log(`| ${what} | ${times.map(t => middle(t).toFixed(3)).join(" | ")} |`);
}
