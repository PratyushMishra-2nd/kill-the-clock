// All sound is synthesised. The army is the band: each new self adds a part.
import { set, settings } from "./settings.ts";
let ctx: AudioContext | null = null, out: GainNode, band: GainNode, effects: GainNode, hiss: AudioBuffer, lastHit = 0;
/** Sliders feel even when loudness grows with the square. The defaults leave everything as it was composed. */
const loud = (v: number, normal: number) => (v / normal) ** 2;
export function volumes() { if (!ctx) return; out.gain.value = settings.sound ? 1 : 0; band.gain.value = loud(settings.music, 0.7); effects.gain.value = loud(settings.effects, 0.8); }
export const STEP = 0.125; // sixteenth notes at 120 beats a minute, so one loop is ten bars
function ready(): boolean {
  if (typeof AudioContext === "undefined") return false;
  if (!ctx) { // browsers allow this only after a press
    ctx = new AudioContext(); const squash = ctx.createDynamicsCompressor(); out = ctx.createGain(); band = ctx.createGain(); effects = ctx.createGain();
    band.connect(out); effects.connect(out); out.connect(squash).connect(ctx.destination);
    hiss = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    volumes();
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
export function sound(kind: "wake" | "hit" | "tick" | "bell" | "star" | "boom" | "died" | "rewind" | "won" | "pick" | "crack" | "guard" | "scream" | "hush" | "chime" | "slam" | "low" | "chomp" | "munch" | "smash" | "gather" | "whoosh" | "impact" | "heart" | "suck" | "wrench" | "paradox", power = 0) {
  if (!ready() || !settings.sound) return;
  if (kind === "hit") { if (ctx!.currentTime - lastHit < 0.07) return; lastHit = ctx!.currentTime; tone("square", 420 + power * 380, 240, 0, 0.045, 0.028); }
  if (kind === "tick") tone("square", 1300, 1200, 0, 0.04, 0.05);
  if (kind === "bell") for (const n of [76, 83, 88]) tone("sine", hz(n), hz(n), 0, 1.3, 0.15);
  if (kind === "star") tone("triangle", hz(79 + power * 5), hz(79 + power * 5), 0, 0.4, 0.2);
  if (kind === "pick") [0, 4, 7, 12].forEach((n, i) => tone("triangle", hz(76 + n), hz(76 + n), i * 0.05, 0.2, 0.13));
  if (kind === "guard") { noise(0, 0.25, 0.35, 3000); tone("triangle", 900, 200, 0, 0.3, 0.12); }
  if (kind === "boom") { noise(0, 0.4, 0.6, 400); tone("sine", 160, 35, 0, 0.45, 0.4); }
  if (kind === "died") { tone("sawtooth", 300, 50, 0, 0.45, 0.14); noise(0, 0.3, 0.4, 700); }
  if (kind === "rewind") { tone("sawtooth", 90, 1400, 0, power, 0.05); tone("triangle", 60, 900, 0, power, 0.08); }
  if (kind === "crack") { tone("sine", 60, 420, 0, 1.4, 0.2); noise(0, 0.5, 0.3, 2500); }
  if (kind === "scream") { tone("sawtooth", 220, 1500, 0, 1.3, 0.12); tone("square", 90, 700, 0, 1.3, 0.06); noise(0, 0.5, 0.5, 2400); noise(0.45, 0.5, 0.5, 3400); noise(0.9, 0.5, 0.5, 4600); }
  if (kind === "hush") tone("sine", hz(88), hz(88), 0, 1.6, 0.1);
  if (kind === "chime") { const n = 48 + [0, 2, 4, 7, 9][power % 5]! + 12 * Math.floor(power / 5); tone("sine", hz(n), hz(n), 0, 0.35, 0.2); tone("sine", hz(n + 24), hz(n + 24), 0, 0.09, 0.09); }
  if (kind === "slam") { noise(0, 0.5, 0.9, 260); tone("sine", 120, 24, 0, 1, 0.55); for (const n of [60, 67, 72, 79]) tone("triangle", hz(n), hz(n), 0.03, 0.9, 0.1); }
  if (kind === "low") { tone("sawtooth", 45, 420, 0, 1.6, 0.12); tone("triangle", 30, 300, 0, 1.6, 0.16); }
  if (kind === "chomp") { noise(0, 0.12, 0.8, 900); tone("square", 190, 60, 0, 0.13, 0.2); tone("sine", 90, 38, 0.02, 0.2, 0.5); }
  if (kind === "smash") { const now = ctx!.currentTime; if (now - lastHit < 0.045) return; lastHit = now; const n = 60 + Math.floor(power * 44); tone("triangle", hz(n), hz(n + 12), 0, 0.09, 0.13); noise(0, 0.05, 0.22, 2600 + power * 6000); }
  if (kind === "heart") { tone("sine", 72 + power * 30, 38, 0, 0.16, 0.6); tone("sine", 60 + power * 30, 34, 0.14, 0.18, 0.45); }
  if (kind === "suck") { tone("sawtooth", 70, 1700, 0, power, 0.05); tone("triangle", 40, 1300, 0, power, 0.12); for (let i = 0; i < 24; i++) tone("sine", hz(90 - i), hz(96 - i), power * (1 - (1 - i / 24) ** 2), 0.1, 0.05); }
  if (kind === "wrench") { for (let i = 0; i < 9; i++) noise(i * 0.085, 0.05, 0.5, 2600 - i * 180); tone("sawtooth", 420, 48, 0, 1.1, 0.16); tone("triangle", 600, 60, 0.1, 1, 0.16); }
  if (kind === "paradox") { tone("sine", 1800, 40, 0, 0.9, 0.4); tone("sine", 40, 1800, 0, 0.5, 0.12); noise(0, 0.5, 0.8, 500); }
  if (kind === "gather") { tone("sawtooth", 60, 900, 0, 0.95, 0.1); tone("sine", 110, 1500, 0, 0.95, 0.12); }
  if (kind === "whoosh") { noise(0, 0.42, 0.7, 900); tone("sine", 900, 90, 0, 0.42, 0.2); }
  if (kind === "impact") { noise(0, 0.9, 1, 180); noise(0, 0.35, 0.9, 1200); tone("sine", 150, 20, 0, 1.6, 0.8); tone("square", 70, 24, 0, 0.6, 0.18); for (const n of [48, 60, 67, 72, 79]) tone("triangle", hz(n), hz(n), 0.13, 1.1, 0.09); }
  if (kind === "munch") { noise(0, 0.09, 0.4, 1400); tone("square", 130, 80, 0, 0.07, 0.08); }
  if (kind === "won") { noise(0, 0.5, 0.9, 300); tone("sine", 140, 28, 0, 0.9, 0.5); [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => tone("triangle", hz(n), hz(n), 0.15 + i * 0.09, 0.6, 0.14)); }
}
