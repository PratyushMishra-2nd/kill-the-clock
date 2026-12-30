// The music is made here, note by note. The army is the band: each new self adds a part. Effects mix made and recorded sounds.
import { sample, unpack, type Way } from "./samples.ts";
import { set, settings } from "./settings.ts";
let ctx: AudioContext | null = null, out: GainNode, band: GainNode, effects: GainNode, hiss: AudioBuffer;
/** Sliders feel even when loudness grows with the square. The defaults leave everything as it was composed. */
const loud = (v: number, normal: number) => (v / normal) ** 2;
export function volumes() { if (!ctx) return; out.gain.value = settings.sound ? 1 : 0; band.gain.value = loud(settings.music, 0.7); effects.gain.value = loud(settings.effects, 0.8); }
export const STEP = 0.125; // sixteenth notes at 120 beats a minute, so one loop is ten bars
function ready(): boolean {
  if (typeof AudioContext === "undefined") return false;
  if (!ctx) { // browsers allow this only after a press
    ctx = new AudioContext(); const squash = ctx.createDynamicsCompressor(); out = ctx.createGain(); band = ctx.createGain(); effects = ctx.createGain();
    band.connect(out); effects.connect(out); const wall = ctx.createDynamicsCompressor(), end = ctx.createGain(); wall.threshold.value = -5; wall.ratio.value = 20; wall.knee.value = 0; wall.attack.value = 0.001; wall.release.value = 0.12; end.gain.value = 0.8; // nothing may ever crackle
    out.connect(squash).connect(wall).connect(end).connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    volumes(); unpack(ctx);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return true;
}
export function toggleSound() { set({ sound: !settings.sound }); if (ready()) volumes(); return settings.sound; }
function tone(type: OscillatorType, from: number, to: number, at: number, length: number, volume: number, to2: GainNode = effects) {
  const o = ctx!.createOscillator(), g = ctx!.createGain(), t = ctx!.currentTime + Math.max(0, at);
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(to2); o.start(t); o.stop(t + length + 0.02);
}
function noise(at: number, length: number, volume: number, pitch: number, to2: GainNode = effects) {
  const n = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain(), t = ctx!.currentTime + Math.max(0, at);
  n.buffer = hiss; f.type = "bandpass"; f.frequency.value = pitch; g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  n.connect(f).connect(g).connect(to2); n.start(t); n.stop(t + length);
}
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** Plays one sixteenth backwards: every note swells up and stops dead. */
export function yalp(step: number, key: number) {
  if (!settings.sound || !ready() || ctx!.state !== "running") return;
  const s = step % 16, chord = CHORDS[Math.floor(step / 16) % 4]!.map(n => n + [0, 2, -2, 3, -4, 1, -1, 0][key]!), t = ctx!.currentTime;
  const swell = (type: OscillatorType, f: number, length: number, v: number) => { const o = ctx!.createOscillator(), g = ctx!.createGain(); o.type = type; o.frequency.setValueAtTime(f * 0.97, t); o.frequency.linearRampToValueAtTime(f * 1.02, t + length); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + length); o.connect(g).connect(band); o.start(t); o.stop(t + length); };
  if (s % 4 === 3) swell("sine", 62, 0.13, 0.5);
  if ([15, 12, 9, 7, 4, 1].includes(s)) swell("sawtooth", hz(chord[0]! - 24), 0.12, 0.1);
  if (s % 2) swell("triangle", hz(chord[step % 3]! + 12), 0.12, 0.09);
  if (s % 8 === 7) for (const n of chord) swell("triangle", hz(n), 0.8, 0.05);
}
/** Plays one sixteenth, `at` seconds from now, for an army of `size`, in the key of clock `key`. */
export function play(step: number, at: number, size: number, key: number) {
  if (!settings.sound || !ready() || ctx!.state !== "running") return; // or notes pile up and all play at once
  const s = step % 16, chord = CHORDS[Math.floor(step / 16) % 4]!.map(n => n + [0, 2, -2, 3, -4, 1, -1, 0][key]!), root = chord[0]! - 24;
  if (s % 4 === 0) tone("sine", 150, 42, at, 0.2, 0.4, band);
  if (s % 4 === 2) noise(at, 0.05, 0.13, 9000, band);
  if (size > 1 && [0, 3, 6, 8, 11, 14].includes(s)) tone("sawtooth", hz(root), hz(root), at, 0.17, 0.11, band);
  if (size > 2 && s % 8 === 4) noise(at, 0.16, 0.4, 1800, band);
  if (size > 3) tone("square", hz(chord[step % 3]! + 12), hz(chord[step % 3]! + 12), at, 0.1, 0.035, band);
  if (size > 4 && s % 8 === 0) for (const n of chord) tone("triangle", hz(n), hz(n), at, 0.85, 0.055, band);
  if (size > 5 && [0, 3, 6, 10, 12].includes(s)) { const n = chord[(s + Math.floor(step / 16)) % 3]! + 24; tone("triangle", hz(n), hz(n), at, 0.3, 0.09, band); }
  if (size > 7) noise(at, 0.03, 0.07, 11000, band);
  if (step >= 128 && s % 2) noise(at, 0.04, 0.12, 6000, band); // the last bars get nervous
}
type Kind = "wake" | "hit" | "tick" | "bell" | "star" | "boom" | "died" | "rewind" | "won" | "pick" | "crack" | "guard" | "scream" | "hush" | "slam" | "low" | "chomp" | "munch" | "smash" | "gather" | "whoosh" | "impact" | "heart" | "suck" | "wrench" | "paradox" | "press" | "graze" | "fire" | "stomp" | "window" | "static" | "glass" | "gears";
const vary = (a: number) => 1 - a + Math.random() * a * 2, last: Record<string, number> = {};
/** True if `what` has not been heard for `gap` seconds. Keeps a busy fight from becoming noise. */
function rested(what: string, gap: number) { const now = ctx!.currentTime; if (now - (last[what] ?? -9) < gap) return false; last[what] = now; return true; }
export function sound(kind: Kind, power = 0) {
  if (!ready() || !settings.sound) return;
  const rec = (name: string, way?: Way) => sample(ctx!, effects, name, way);
  switch (kind) {
    case "hit": if (rested("hit", 0.07)) { tone("square", 420 + power * 380, 240, 0, 0.045, 0.02); rec("hit", { gain: 0.22, rate: vary(0.15) + power * 0.3 }); } break;
    case "tick": tone("square", 1300, 1200, 0, 0.04, 0.05); break;
    case "press": rec("pop", { gain: 0.6, rate: 0.9 }) || tone("square", 500, 700, 0, 0.05, 0.06); break;
    case "bell": rec("bell", { gain: 0.6 }); for (const n of [76, 83, 88]) tone("sine", hz(n), hz(n), 0, 1.3, 0.12); break;
    case "star": tone("triangle", hz(79 + power * 5), hz(79 + power * 5), 0, 0.4, 0.2); rec("pickup", { gain: 0.5, rate: 0.9 + power * 0.15 }); break;
    case "pick": rec("pickup", { gain: 0.7 }); [0, 4, 7, 12].forEach((n, i) => tone("triangle", hz(76 + n), hz(76 + n), i * 0.05, 0.2, 0.1)); break;
    case "guard": rec("shield", { gain: 0.9 }); tone("triangle", 900, 200, 0, 0.3, 0.1); break;
    case "boom": rec("boom", { gain: 0.75, rate: vary(0.12) }) || noise(0, 0.4, 0.6, 400); tone("sine", 160, 35, 0, 0.45, 0.35); break;
    case "died": rec("glass", { gain: 0.55, rate: 1.25 }); rec("pop", { gain: 0.8, rate: 0.6 }); tone("sawtooth", 300, 50, 0, 0.45, 0.12); noise(0, 0.3, 0.3, 700); break;
    case "rewind": tone("sawtooth", 90, 1400, 0, power, 0.05); tone("triangle", 60, 900, 0, power, 0.08); rec("suck", { gain: 0.45, rate: 1.8 / Math.max(0.35, power) }); break;
    case "crack": rec("crack", { gain: 0.9 }); tone("sine", 60, 420, 0, 1.4, 0.16); break;
    case "scream": noise(0, 0.5, 0.3, 2400); noise(0.45, 0.5, 0.35, 3400); noise(0.9, 0.5, 0.35, 4600); tone("square", 90, 700, 0, 1.3, 0.04); break; // the bullets; the voice is `voice`
    case "hush": tone("sine", hz(88), hz(88), 0, 1.6, 0.1); break;
    case "slam": rec("slam", { gain: 0.9, rate: vary(0.08) }); rec("boom", { gain: 0.5, rate: 1.3 }); tone("sine", 120, 24, 0, 1, 0.5); break;
    case "stomp": rec("stomp", { gain: 1, rate: vary(0.1) * 0.8 }); rec("boom", { gain: 0.45, rate: 1.4 }); tone("sine", 110, 28, 0, 0.5, 0.5); break;
    case "low": tone("sawtooth", 45, 420, 0, 1.6, 0.12); tone("triangle", 30, 300, 0, 1.6, 0.16); break;
    case "chomp": rec("chomp", { gain: 1.1, rate: 0.85 }); tone("square", 190, 60, 0, 0.13, 0.14); tone("sine", 90, 38, 0.02, 0.2, 0.45); break;
    case "munch": if (rested("munch", 0.9)) rec("munch", { gain: 0.9 }) || noise(0, 0.09, 0.4, 1400); break;
    case "smash": if (rested("smash", 0.05)) { const n = 60 + Math.floor(power * 44); tone("triangle", hz(n), hz(n + 12), 0, 0.09, 0.12); rec(["smash", "smash2", "smash3"][Math.floor(Math.random() * 3)]!, { gain: 0.5, rate: 0.9 + power * 1.4 + Math.random() * 0.2 }); } break;
    case "gather": tone("sawtooth", 60, 900, 0, 0.95, 0.08); tone("sine", 110, 1500, 0, 0.95, 0.1); rec("suck", { gain: 0.6, rate: 1.9 }); break;
    case "whoosh": rec("whoosh", { gain: 1, rate: vary(0.12) }); noise(0, 0.42, 0.5, 900); tone("sine", 900, 90, 0, 0.42, 0.16); break;
    case "graze": if (rested("graze", 0.22)) rec("whoosh", { gain: 0.3, rate: 1.9 * vary(0.15) }); break;
    case "fire": if (rested("fire", 0.12)) rec("pop", { gain: 0.16, rate: 0.55 * vary(0.1) }); break;
    case "impact": rec("boom", { gain: 1.2, rate: 0.75 }); rec("slam", { gain: 1.1, rate: 0.8, at: 0.02 }); rec("glass", { gain: 0.7, at: 0.05 }); rec("gears", { gain: 0.6, at: 0.3 }); noise(0, 0.35, 0.7, 1200); tone("sine", 150, 20, 0, 1.6, 0.8); for (const n of [48, 60, 67, 72, 79]) tone("triangle", hz(n), hz(n), 0.13, 1.1, 0.08); break;
    case "heart": rec("heartbeat", { gain: 1.2, rate: 1 + power * 0.5 }) || tone("sine", 72, 38, 0, 0.16, 0.6); tone("sine", 60 + power * 30, 34, 0, 0.18, 0.4); break;
    case "suck": rec("suck", { gain: 0.7, rate: 1.8 / Math.max(0.4, power) }); tone("triangle", 40, 1300, 0, power, 0.1); for (let i = 0; i < 24; i++) tone("sine", hz(90 - i), hz(96 - i), power * (1 - (1 - i / 24) ** 2), 0.1, 0.05); break;
    case "wrench": for (let i = 0; i < 9; i++) noise(i * 0.085, 0.05, 0.4, 2600 - i * 180); rec("gears", { gain: 0.7, rate: 1.2, to: 0.5 }); tone("sawtooth", 420, 48, 0, 1.1, 0.12); break;
    case "paradox": rec("glass", { gain: 0.9, rate: 0.5 }); tone("sine", 1800, 40, 0, 0.9, 0.35); tone("sine", 40, 1800, 0, 0.5, 0.12); noise(0, 0.5, 0.7, 500); break;
    case "window": rec("window", { gain: 0.9 }) || tone("square", 600, 900, 0, 0.1, 0.08); break;
    case "static": rec("static", { gain: 0.5, rate: vary(0.1) }) || noise(0, 0.5, 0.3, 5000); break;
    case "glass": rec("glass", { gain: 0.9, rate: vary(0.1) }); break;
    case "gears": rec("gears", { gain: 0.9, rate: vary(0.08) }); break;
    case "won": rec("boom", { gain: 1, rate: 0.85 }); rec("gears", { gain: 0.9, at: 0.25 }); rec("glass", { gain: 0.6 }); tone("sine", 140, 28, 0, 0.9, 0.45); [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone("triangle", hz(n), hz(n), 0.15 + i * 0.09, 0.6, 0.13)); break;
  }
}
/** What a clock says: each of the seven has a voice of its own. It never talks over itself, but a scream comes first. */
export function voice(clock: number, what: "scream" | "hurt" | "taunt" | "die", rate = 1) {
  if (!ready() || !settings.sound || clock > 6) return; const big = what === "scream" || what === "die";
  if (!big && !rested("voice", what === "hurt" ? 0.9 : 1.6)) return; if (big) last.voice = ctx!.currentTime + 0.6;
  sample(ctx!, effects, `${clock}-${what === "hurt" ? `hurt${1 + Math.floor(Math.random() * 2)}` : what}`, { gain: big ? 1.5 : 0.85, rate: rate * vary(0.04) });
  if (!big) return; const t = ctx!.currentTime, full = loud(settings.music, 0.7); band.gain.cancelScheduledValues(t); band.gain.setValueAtTime(full * 0.3, t); band.gain.linearRampToValueAtTime(full, t + 1.8); // the music makes room
}
