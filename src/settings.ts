// What the player has chosen. Kept on this device.
const KEY = "kill-the-clock-settings";
export interface Settings { music: number; effects: number; shake: number; hard: number; sound: boolean }
export const settings: Settings = { music: 0.7, effects: 0.8, shake: 1, hard: 1, sound: true };
try {
  const s = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>, part = (v: unknown, d: number) => typeof v === "number" && v >= 0 && v <= 1 ? v : d;
  settings.music = part(s.music, 0.7); settings.effects = part(s.effects, 0.8); settings.shake = part(s.shake, 1); settings.hard = s.hard === 0 || s.hard === 2 ? s.hard : 1; settings.sound = s.sound !== false;
} catch { /* storage may be off or damaged: the defaults are fine */ }
export function set(change: Partial<Settings>) { Object.assign(settings, change); try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* storage may be off */ } }
