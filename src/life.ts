// Every life you play is kept on this device: ten steps a second, two bytes a step. They all come back at the end.
import { HZ, LAYERS, SIZE, type Self } from "./sim.ts";
const KEY = "kill-the-clock-lives", MOST = 600, EVERY = HZ / 10;
const byte = (v: number) => Math.min(255, Math.max(0, Math.round(v / SIZE * 256)));

export function pack(s: Self): string {
  let out = ""; for (let i = 0; i < s.x.length; i += EVERY) out += String.fromCharCode(byte(s.x[i]!), byte(s.y[i]!));
  return btoa(out);
}
export function lives(): string[] { try { return (localStorage.getItem(KEY) ?? "").split(",").filter(Boolean); } catch { return []; } }
/** Keeps the very first life for ever, and the newest of the rest. */
export function keep(s: Self) {
  const all = [...lives(), pack(s)], list = all.length > MOST ? [all[0]!, ...all.slice(1 - MOST)] : all;
  try { localStorage.setItem(KEY, list.join(",")); } catch { /* storage may be off or full */ }
}
/** Where you aimed each time you were the clock, a byte for each shot. */
const AIMS = "kill-the-clock-you", TURN = Math.PI * 2;
export function aims(): number[][] { try { return (localStorage.getItem(AIMS) ?? "").split(",").filter(Boolean).map(s => Array.from(atob(s), c => c.charCodeAt(0) / 256 * TURN)).filter(a => a.length > 20); } catch { return []; } }
export function keepAims(list: number[]) {
  const all = [...aims(), list.slice(0, 160)].slice(-LAYERS); if (list.length < 21) return;
  try { localStorage.setItem(AIMS, all.map(a => btoa(String.fromCharCode(...a.map(v => Math.floor(((v / TURN) % 1 + 1) % 1 * 256) & 255)))).join(",")); } catch { /* storage may be off */ }
}
/** Unpacks lives for the crowd engine, skipping any too short to walk or damaged. */
export function paths(list: string[]): { bytes: Uint8Array; start: number[]; steps: number[] } {
  const all: number[] = [], start: number[] = [], steps: number[] = [];
  for (const l of list) {
    let s = ""; try { s = atob(l); } catch { continue; }
    if (s.length < 10 || s.length % 2) continue;
    start.push(all.length); steps.push(s.length / 2); for (let i = 0; i < s.length; i++) all.push(s.charCodeAt(i));
  }
  return { bytes: Uint8Array.from(all), start, steps };
}
