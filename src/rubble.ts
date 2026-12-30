// Thousands of loose pieces that bounce, pile up and get out of your way.
import { SQUARES, storm } from "./storm.ts";
import { dice } from "./wall.ts";
/** When the floor is clean again. */
export const SWEPT = 3.4;
export class Rubble {
  /** x, height, z and their speeds, measured from the middle of the arena */
  readonly p: Float32Array; private heap = new Float32Array(SQUARES * SQUARES); private rank: Float32Array; private owed = 0;
  age = 0;
  /** They fly out of (x, z), as fast as `force`. */
  constructor(readonly n: number, x: number, z: number, force = 420, high = 60) {
    this.p = new Float32Array(n * 6); this.rank = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = dice(i, 1) * 6.2832, v = force * Math.sqrt(dice(i, 2)), r = 60 * Math.sqrt(dice(i, 4)); this.p.set([x + Math.cos(a) * r, high + dice(i, 5) * 60, z + Math.sin(a) * r, Math.cos(a) * v, 150 + dice(i, 3) * 850, Math.sin(a) * v], i * 6); }
  }
  /** (x, z) is where you are; you push aside whatever is within `plough`. */
  update(dt: number, x = 9999, z = 9999, plough = 1) { this.age += dt; for (this.owed = Math.min(0.1, this.owed + dt); this.owed >= 1 / 60; this.owed -= 1 / 60) storm.pile(this.p, this.heap, this.rank, x, z, plough, 1 / 60); }
}
