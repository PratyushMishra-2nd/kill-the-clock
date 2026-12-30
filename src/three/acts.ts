// How each act looks. What happens in it is decided in the act itself.
import type { Act } from "../act.ts";
import { INK } from "../boss.ts";
import { hue, type Scene as Look } from "../draw.ts";
import { MID } from "../sim.ts";
import { ALL, BODY, FIST, GIANT, HAND, Mutiny } from "../mutiny.ts";
import { dice } from "../wall.ts";
import type { Pose } from "./clock.ts";
import { HIGH, TAU, V, ease } from "./kit.ts";
import type { Stage } from "./stage.ts";

/** What the camera and the clock should do in this act. */
export interface Direction { from?: ReturnType<typeof V>; to?: ReturnType<typeof V>; speed?: number; pose?: Partial<Pose>; hideClock?: boolean }
export function direct(s: Stage, a: Act, look: Look): Direction {
  const w = s.wide; void look;
  if (a instanceof Mutiny) {
    const pose = { hp: 0.3, scream: a.phase === "quiet" ? 0 : 0.12 };
    if (a.phase === "quiet") return { from: V(0, 700 * w, 760 * w), to: V(0, 0, 0), speed: 2, pose };
    return { from: V(0, 960 * w, 1040 * w), to: V(0, 95, -95), speed: 3, pose };
  }
  return {};
}
export function perform(s: Stage, a: Act, look: Look) {
  if (a instanceof Mutiny) mutiny(s, a, look.calm);
}

function mutiny(s: Stage, a: Mutiny, calm: boolean) {
  if (a.phase === "quiet") return;
  const glow = a.phase === "fight" ? 0.75 + Math.sin(a.clock * 7) * 0.25 : a.phase === "melt" ? ease(a.clock - 0.9) : Math.max(0, 1 - a.clock * 2);
  if (glow > 0.02) for (const [x, y] of a.hot) for (const f of [-1, 1]) { const u = x - MID + f * 7, v = y - MID + f * 8; s.prints.add(u, 2, v, 1.2, 0.25 * f, s.tint.set("#ff9d2e").multiplyScalar(glow)); }
  for (const b of a.blows) { const k = Math.min(1, 1 - (b.at - a.clock) / 0.85); s.danger.add(b.x - MID, 4, b.y - MID, FIST, 0, s.tint.set("#ff3d57").multiplyScalar(0.35 + k * 0.65)); s.halos.add(b.x - MID, 3, b.y - MID, FIST * 3 * k, 0, "#ff3d57"); }
  const back = a.phase === "back" ? a.clock : -1;
  for (let i = 0; i < ALL; i++) {
    const hand = i < BODY ? -1 : i < BODY + HAND ? 0 : 1, fist = hand < 0 ? null : a.fists[hand]!, r = hand < 0 ? GIANT.r : FIST - 10, home = (fist ? fist.z : GIANT.z) + a.deep[i]! * r, k = a.joined(i);
    const x = a.p[i * 4]!, h = a.p[i * 4 + 1]!, z = a.start[i]! + (home - a.start[i]!) * k, off = a.loose[i]! < 0 ? -1 : a.time - a.loose[i]!;
    if (off < 0) { s.crowdies.add(x, Math.max(HIGH, h), z, hand < 0 ? 1.15 : 1, 0, hue(i)); continue; }
    const side = Math.floor(dice(i, 6) * 4), along = dice(i, 7) * 800 - 400, rim = 400 - dice(i, 9) ** 1.5 * 75, in2 = back > 0 ? 1 - ease((back - 0.2) / 0.5) * 0.42 : 1, tx = (side === 0 ? -rim : side === 1 ? rim : along) * in2, tz = (side === 2 ? -rim : side === 3 ? rim : along) * in2, q = ease(off / 0.8), y = off < 0.8 ? h * (1 - q) + HIGH * q + Math.sin(q * Math.PI) * 130 : HIGH + (calm ? 0 : Math.abs(Math.sin(a.time * 9 + i)) * 11);
    const u = x * (1 - q) + tx * q, v = z * (1 - q) + tz * q; s.crowdies.add(u, y, v, 0.85, 0, hue(i));
    if (back > 0.5 && back < 1.5 && i % 5 === 0) { const f = (back * 3 + dice(i, 8)) % 1; s.shots.add(u * (1 - f), HIGH + f * 30, v * (1 - f), 1, -Math.atan2(-v, -u), hue(i)); }
  }
  if (a.phase !== "back") { const o = ease((a.clock + (a.phase === "melt" ? -1 : 9)) * 2); for (const e of [-1, 1]) s.lumps.add(GIANT.x + e * 62 + (a.x - MID) * 0.05, GIANT.h + 40, GIANT.z + GIANT.r * 0.93, 31 * o, 0, INK), s.lumps.add(GIANT.x + e * 62 + 9 + (a.x - MID) * 0.05, GIANT.h + 52, GIANT.z + GIANT.r * 0.93 + 26, 9 * o, 0, "#fff"); }
}
