// Recorded sounds: a voice for every clock, and things that break. All of them are CC0; see README.md.
declare const SOUNDS: Record<string, string>; // name to base64 mp3, filled in by tools/build.ts
const ready = new Map<string, AudioBuffer>(); let asked = false;
/** Unpacks everything once, after the first press. */
export function unpack(ctx: AudioContext) {
  if (asked || typeof SOUNDS !== "object") return; asked = true;
  for (const [name, data] of Object.entries(SOUNDS)) ctx.decodeAudioData(Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer).then(b => { ready.set(name, b); }, () => { /* the made sounds still play */ });
}
export interface Way { gain?: number; rate?: number; at?: number; /** rate at the end, for a sound that slides */ to?: number }
/** Plays a recording. Returns false if it is not there, so that a made sound can stand in. */
export function sample(ctx: AudioContext, out: AudioNode, name: string, { gain = 1, rate = 1, at = 0, to }: Way = {}): boolean {
  const b = ready.get(name); if (!b) return false;
  const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime + at; s.buffer = b; s.playbackRate.setValueAtTime(rate, t); if (to) s.playbackRate.linearRampToValueAtTime(to, t + b.duration / rate);
  g.gain.value = gain; s.connect(g).connect(out); s.start(t); return true;
}
