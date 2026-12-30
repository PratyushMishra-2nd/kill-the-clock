// The crowd engine. `blood/storm.blood` is the fast copy, compiled to WebAssembly; the functions here are
// the same sums in TypeScript, used until it loads or if it cannot. A test keeps the two identical.
declare const STORM_WASM: string; // filled in by tools/build.ts
type Data = Float32Array | Uint8Array;
const f = Math.fround;

/** The floor for `pile`: this many squares each way. */
export const SQUARES = 54;
function square(x: number, z: number) { const part = (v: number) => { const a = f(f(v + 416) / 16); return a < 1 ? 1 : a > 52 ? 52 : Math.floor(a); }; return part(z) * SQUARES + part(x); }
const near = (dx: number, dy: number) => f(f(dx * dx) + f(dy * dy));

export const plain = {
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
  /** Drops pieces (x, y up, z, vx, vy, vz) on the floor, where they bounce, pile up and slide off steep heaps. You plough through them. */
  pile(p: Float32Array, heap: Float32Array, rank: Float32Array, px: number, pz: number, plough: number, dt: number): number {
    px = f(px); pz = f(pz); plough = f(plough); dt = f(dt); heap.fill(0); let still = 0; const fall = f(1100 * dt), slow = f(0.86), wide = f(plough * plough);
    for (let i = 0, k = 0; k < p.length; i++, k += 6) { const c = square(p[k]!, p[k + 2]!); rank[i] = heap[c]!; heap[c] = heap[c]! + 1; }
    for (let i = 0, k = 0; k < p.length; i++, k += 6) {
      const x = p[k]!, z = p[k + 2]!; let y = p[k + 1]!, vx = p[k + 3]!, vy = f(p[k + 4]! - fall), vz = p[k + 5]!;
      const ground = x > -404 && x < 404 && z > -404 && z < 404 ? f(5 + f(Math.min(40, rank[i]!) * f(1.6))) : -9000;
      if (f(y + f(vy * dt)) <= ground) {
        vy = vy < -160 ? f(-vy * f(0.36)) : 0; y = ground; vx = f(vx * slow); vz = f(vz * slow); const c = square(x, z), own = f(rank[i]! - 5);
        if (own > heap[c - 1]!) vx = f(vx - 26); if (own > heap[c + 1]!) vx = f(vx + 26); if (own > heap[c - SQUARES]!) vz = f(vz - 26); if (own > heap[c + SQUARES]!) vz = f(vz + 26);
        if (vy === 0) still++;
      }
      const dx = f(x - px), dz = f(z - pz);
      if (near(dx, dz) < wide && y < 70) { vx = f(vx + f(dx * 7)); vz = f(vz + f(dz * 7)); if (vy < 90) vy = f(vy + 110); }
      p[k] = f(x + f(vx * dt)); p[k + 1] = f(y + f(vy * dt)); p[k + 2] = f(z + f(vz * dt)); p[k + 3] = vx; p[k + 4] = vy; p[k + 5] = vz;
    }
    return still;
  },
  /** Pulls bodies (x, y, vx, vy) into a hole while they swirl around it. One that is eaten gets x = -9999. */
  hole(p: Float32Array, hx: number, hy: number, pull: number, spin: number, drag: number, eat: number, dt: number): number {
    hx = f(hx); hy = f(hy); pull = f(pull); spin = f(spin); drag = f(drag); dt = f(dt); let gone = 0; const wide = f(f(eat) * f(eat));
    for (let k = 0; k < p.length; k += 4) {
      if (p[k]! < -9000) { gone++; continue; }
      const dx = f(hx - p[k]!), dy = f(hy - p[k + 1]!), d2 = near(dx, dy); if (d2 < wide) { p[k] = -9999; gone++; continue; }
      const g = f(f(pull / f(d2 + 2500)) * dt), vx = f(f(p[k + 2]! + f(f(dx - f(dy * spin)) * g)) * drag), vy = f(f(p[k + 3]! + f(f(dy + f(dx * spin)) * g)) * drag);
      p[k + 2] = vx; p[k + 3] = vy; p[k] = f(p[k]! + f(vx * dt)); p[k + 1] = f(p[k + 1]! + f(vy * dt));
    }
    return gone;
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
  return { pile: (...a) => run("pile", ...a), hole: (...a) => run("hole", ...a), swarm: (...a) => run("swarm", ...a), crowd: (...a) => run("crowd", ...a), strike: (...a) => run("strike", ...a) };
}
let fast: Storm | null = null;
if (typeof STORM_WASM === "string") load(Uint8Array.from(atob(STORM_WASM), c => c.charCodeAt(0))).then(s => { fast = s; }, () => { /* the plain copy does the same work */ });
/** Uses the compiled engine when it is there. If it ever fails, the plain one takes over for good. */
const pick = <K extends keyof Storm>(k: K): Storm[K] => ((...a: any[]) => {
  if (fast) try { return (fast[k] as any)(...a); } catch { fast = null; }
  return (plain[k] as any)(...a);
}) as Storm[K];
export const storm: Storm = { pile: pick("pile"), hole: pick("hole"), swarm: pick("swarm"), crowd: pick("crowd"), strike: pick("strike") };
