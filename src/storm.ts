// The crowd engine. `blood/storm.blood` is the fast copy, compiled to WebAssembly; the functions here are
// the same sums in TypeScript, used until it loads or if it cannot. A test keeps the two identical.
declare const STORM_WASM: string; // filled in by tools/build.ts
type Data = Float32Array | Uint32Array | Uint8Array;
const f = Math.fround, NONE = 0xffffffff, NEVER = 1e6;

function chance(a: number, b: number, seed: number) {
  let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(seed, 83492791);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 16) / 65536;
}
const cell = (v: number, size: number, cols: number) => v <= 0 ? 0 : Math.min(cols - 1, Math.floor(f(v / size)));
const near = (dx: number, dy: number) => f(f(dx * dx) + f(dy * dy));

export const plain = {
  /** Spreads a hit from `start` through neighbours within `reach`. `hit` gets times, `from` who lit whom. */
  chain(xy: Float32Array, hit: Float32Array, from: Uint32Array, start: number, reach: number, seed: number): number {
    reach = f(reach);
    const n = xy.length / 2, cols = Math.floor(f(800 / reach)) + 1, head = new Uint32Array(cols * cols).fill(NONE), next = new Uint32Array(n);
    hit.fill(NEVER); from.fill(NONE);
    for (let i = 0; i < n; i++) { const c = cell(xy[i * 2 + 1]!, reach, cols) * cols + cell(xy[i * 2]!, reach, cols); next[i] = head[c]!; head[c] = i; }
    if (start >= n) return 0;
    const queue = new Uint32Array(n + 1), waiting = new Uint8Array(n), far = f(reach * reach);
    let first = 0, last = 1; queue[0] = start; hit[start] = 0;
    while (first !== last) {
      const i = queue[first]!; first = first === n ? 0 : first + 1; waiting[i] = 0;
      const x = xy[i * 2]!, y = xy[i * 2 + 1]!, cx = cell(x, reach, cols), cy = cell(y, reach, cols);
      for (let gy = Math.max(0, cy - 1); gy < Math.min(cols, cy + 2); gy++) for (let gx = Math.max(0, cx - 1); gx < Math.min(cols, cx + 2); gx++)
        for (let j = head[gy * cols + gx]!; j !== NONE; j = next[j]!) {
          if (near(f(xy[j * 2]! - x), f(xy[j * 2 + 1]! - y)) > far) continue;
          const r = chance(i, j, seed), t = f(hit[i]! + f(f(0.02) + f(f(r * r) * f(0.09))));
          if (t >= hit[j]!) continue;
          hit[j] = t; from[j] = i;
          if (!waiting[j]) { waiting[j] = 1; queue[last] = j; last = last === n ? 0 : last + 1; }
        }
    }
    let reached = 0; for (const t of hit) if (t < NEVER) reached++;
    return reached;
  },
  /** Pulls each piece (x, y, vx, vy) on a spring towards its own point in a shape. */
  swarm(p: Float32Array, shape: Float32Array, ox: number, oy: number, size: number, pull: number, drag: number, dt: number): number {
    ox = f(ox); oy = f(oy); size = f(size); pull = f(pull); drag = f(drag); dt = f(dt);
    for (let k = 0, i = 0; k < p.length; k += 4, i += 2) for (let d = 0; d < 2; d++) {
      const want = f(f((d ? oy : ox) + f(shape[i + d]! * size)) - p[k + d]!);
      p[k + 2 + d] = f(f(p[k + 2 + d]! + f(f(want * pull) * dt)) * drag); p[k + d] = f(p[k + d]! + f(p[k + 2 + d]! * dt));
    }
    return p.length / 4;
  },
  /** Replays saved lives. Each self: where its path starts, how many steps, cosine and sine of its turn, arrival time. */
  crowd(paths: Uint8Array, selves: Float32Array, xy: Float32Array, t: number): number {
    let here = 0; t = f(t);
    for (let i = 0, k = 0; k < selves.length; i += 2, k += 5) {
      const age = f(f(t - selves[k + 4]!) * 10);
      if (age < 0) { xy[i] = xy[i + 1] = -9999; continue; }
      const start = selves[k]!, steps = selves[k + 1]!, co = selves[k + 2]!, si = selves[k + 3]!, whole = Math.floor(age), part = f(age - whole), span = (steps - 1) * 2;
      const a = whole % span, b = (whole + 1) % span, ia = start + (a < steps ? a : span - a) * 2, ib = start + (b < steps ? b : span - b) * 2;
      const mix = (d: number) => f(f(f(paths[ia + d]! + f((paths[ib + d]! - paths[ia + d]!) * part)) * 3.125) - 400), x = mix(0), y = mix(1);
      xy[i] = f(400 + f(f(x * co) - f(y * si))); xy[i + 1] = f(400 + f(f(x * si) + f(y * co))); here++;
    }
    return here;
  },
  /** Knocks out every standing self that a bullet (x, y, radius) touches. */
  strike(xy: Float32Array, standing: Uint8Array, bullets: Float32Array): number {
    let fell = 0;
    for (let i = 0; i < standing.length; i++) if (standing[i]) for (let j = 0; j < bullets.length; j += 3) {
      if (near(f(xy[i * 2]! - bullets[j]!), f(xy[i * 2 + 1]! - bullets[j + 1]!)) < f(bullets[j + 2]! * bullets[j + 2]!)) { standing[i] = 0; fell++; break; }
    }
    return fell;
  },
};
export type Storm = typeof plain;

/** Wraps the compiled engine. Data is copied in and out, so callers never touch its memory. */
export async function load(bytes: ArrayBuffer | Uint8Array<ArrayBuffer>): Promise<Storm> {
  const x = new WebAssembly.Instance(await WebAssembly.compile(bytes), {}).exports as Record<string, any>, spots: { at: number; size: number }[] = [];
  x.__wasm_call_ctors?.();
  const run = (name: string, ...args: (Data | number)[]): number => {
    const data = args.filter((a): a is Data => typeof a !== "number"), nums: number[] = [];
    data.forEach((d, i) => { if ((spots[i]?.size ?? 0) < d.byteLength) spots[i] = { at: x.blood_alloc(d.byteLength, 16), size: d.byteLength }; });
    const bytesOf = (d: Data) => new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
    data.forEach((d, i) => new Uint8Array(x.memory.buffer).set(bytesOf(d), spots[i]!.at));
    let i = 0; for (const a of args) if (typeof a === "number") nums.push(a); else nums.push(spots[i++]!.at, a.length);
    const out = x[`ktc_${name}`](...nums) >>> 0;
    data.forEach((d, i) => bytesOf(d).set(new Uint8Array(x.memory.buffer, spots[i]!.at, d.byteLength)));
    return out;
  };
  return { chain: (...a) => run("chain", ...a), swarm: (...a) => run("swarm", ...a), crowd: (...a) => run("crowd", ...a), strike: (...a) => run("strike", ...a) };
}
let fast: Storm | null = null;
if (typeof STORM_WASM === "string") load(Uint8Array.from(atob(STORM_WASM), c => c.charCodeAt(0))).then(s => { fast = s; }, () => { /* the plain copy does the same work */ });
/** Uses the compiled engine when it is there. If it ever fails, the plain one takes over for good. */
const pick = <K extends keyof Storm>(k: K): Storm[K] => ((...a: any[]) => {
  if (fast) try { return (fast[k] as any)(...a); } catch { fast = null; }
  return (plain[k] as any)(...a);
}) as Storm[K];
export const storm: Storm = { chain: pick("chain"), swarm: pick("swarm"), crowd: pick("crowd"), strike: pick("strike") };
