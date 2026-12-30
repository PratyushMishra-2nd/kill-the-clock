// The title attacks. You press Play, and the clock that was the O in the logo tears itself out, eats the
// button and becomes the first fight. Every moment is a function of `clock`, so the drawing can ask for any of them.
import type { Fx } from "./fx.ts";
import { MID } from "./sim.ts";
import { sound, voice } from "./sound.ts";

/** when it tears loose, bites once, bites twice, jumps, and lands */
export const RIP = 0.95, CHOMP = 2.15, SWALLOW = 2.75, LEAP = 3.55, LAND = 4.15;
/** where the Play sign stands, in arena units from the middle */
export const SIGN = { x: 0, z: 285 };
const ease = (k: number) => { const q = Math.min(1, Math.max(0, k)); return q * q * (3 - 2 * q); };
export class Bite {
  clock = 0;
  constructor(private who: number, private fx: Fx, private bump: (n: number) => void) { sound("hush"); }
  get over() { return this.clock >= LAND; }
  update(dt: number) {
    const was = this.clock, now = this.clock += dt, at = (t: number) => was < t && now >= t, y = MID + SIGN.z;
    for (const t of [0.35, 0.55, 0.75]) if (at(t)) sound("tick");
    if (at(RIP)) { sound("crack"); sound("boom"); voice(this.who, "scream"); this.bump(0.8); this.fx.ring(MID, MID, 420, "#fff"); this.fx.burst(MID, MID, 40, ["#ff5d73", "#fff"], 520, { shape: "strip", life: 1, size: 10 }); }
    for (const t of [CHOMP, SWALLOW]) if (at(t)) { sound("chomp"); this.bump(0.9); this.fx.burst(MID, y, 45, ["#ffd45e", "#ffe9a8", "#ffb62e"], 460, { life: 0.8, size: 9 }); }
    for (const t of [SWALLOW + 0.25, SWALLOW + 0.45, SWALLOW + 0.65]) if (at(t)) sound("munch");
    if (at(LEAP)) voice(this.who, "taunt");
    if (at(LAND)) { sound("slam"); this.bump(1); this.fx.ring(MID, MID, 520, "#fff", 0.7); }
  }
  /** Where the clock is: floor place, height above its usual one, size, how wide its mouth is, how squashed it is. */
  get pose() {
    const t = this.clock, go = ease((t - RIP) / 0.95), back = ease((t - LEAP) / (LAND - LEAP)), bite = (at: number) => Math.max(0, 1 - Math.abs(t - at + 0.16) / 0.26);
    const chew = t > SWALLOW && t < LEAP ? Math.sin((t - SWALLOW) * 31) * 0.13 : 0, hop = Math.sin(go * Math.PI) * 210 + Math.sin(back * Math.PI) * 260;
    return { z: (SIGN.z - 75) * go * (1 - back) + (t > CHOMP - 0.2 && t < LEAP ? 25 : 0), up: hop, size: 1.15 + go * 0.25 - back * 0.4, maw: t < LEAP ? Math.max(bite(CHOMP), bite(SWALLOW)) : 0, squash: chew, shiver: t < RIP ? ease((t - 0.45) / 0.5) : 0, stand: 1 - back };
  }
  /** How far letter `i` of four has fallen, and how high it bounces. */
  letter(i: number) {
    const t = this.clock - RIP - Math.abs(i - 1.5) * 0.13; if (t <= 0) return { fall: 0, up: 0, slide: 0 };
    const k = Math.min(1, t / 0.42), after = t - 0.42;
    return { fall: k * k + (after > 0 ? Math.max(0, 0.16 - after * 0.3) * Math.abs(Math.sin(after * 11)) * -1 : 0), up: after > 0 ? Math.abs(Math.sin(after * 9)) * 40 * Math.exp(-after * 5) : 0, slide: ease(t / 0.8) };
  }
  /** 0 whole, 1 half eaten, 2 gone */
  get sign() { return this.clock < CHOMP ? 0 : this.clock < SWALLOW ? 1 : 2; }
}
