// The six clocks. Each keeps the same rim (its health) and the same worried face when it is nearly dead.
import { BOSS_R, LOOP, YOU } from "./sim.ts";
import { youClock, type Ctx } from "./draw.ts";
export interface Look { arena: string; line: string; back: string; body: string; face: string; ink: string }
export const LOOKS: Look[] = [
  { arena: "#3a1550", line: "#54246f", back: "#2a0d3c", body: "#ffb62e", face: "#ffe9c9", ink: "#2a0c3b" },
  { arena: "#123c34", line: "#1f574b", back: "#0b2a24", body: "#c9793a", face: "#fff0d0", ink: "#3a1d10" },
  { arena: "#142a50", line: "#22427a", back: "#0d1d3a", body: "#4ff0c0", face: "#0c1a30", ink: "#4ff0c0" },
  { arena: "#48203a", line: "#663252", back: "#331528", body: "#ffd45e", face: "#fdf6e3", ink: "#33202a" },
  { arena: "#3b2512", line: "#583a1f", back: "#291809", body: "#e8a562", face: "#f5e3c3", ink: "#2c1a0c" },
  { arena: "#130f26", line: "#2c2454", back: "#0a0716", body: "#b98cff", face: "#251c47", ink: "#f1e9ff" },
  { arena: "#0f1030", line: "#2a2c66", back: "#070818", body: "#b98cff", face: "#251c47", ink: "#f1e9ff" },
  { arena: "#0f1030", line: "#2a2c66", back: "#070818", body: "#ffc93d", face: "#ffffff", ink: "#160a24" },
];
const TAU = Math.PI * 2;
export const INK = "#160a24";
const dot = (c: Ctx, x: number, y: number, r: number, f: string) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const inked = (c: Ctx, x: number, y: number, r: number, f: string) => { dot(c, x, y, r, f); c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); };
/** Jagged lines that spread over the face as it breaks. */
const CRACKS = [[8, -50, -2, -32, 9, -20, 2, -4], [-46, 18, -30, 14, -24, 26, -8, 22], [44, 24, 30, 22, 24, 34, 12, 32], [-30, -44, -26, -30, -36, -20], [34, -36, 26, -26, 34, -12], [2, -4, 12, 12, 4, 26, 14, 48], [2, -4, -14, 6, -12, 40]];
const poly = (c: Ctx, f: string, ...p: number[]) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!); c.closePath(); c.fill(); c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); };

export function boss(c: Ctx, index: number, x: number, y: number, size: number, hp: number, t: number, hurt: number, o: { locked?: boolean; army?: number; crack?: number } = {}) {
  if (index === YOU) return youClock(c, x, y, size, hp, t);
  const i = Math.min(index, 5), k = LOOKS[index]!, worried = hp < 0.35;
  c.save(); c.translate(x, y); c.scale(size, size); c.lineCap = "round"; c.lineJoin = "round";
  c.fillStyle = "rgba(0,0,0,.28)"; c.beginPath(); c.ellipse(0, 92, 84, 17, 0, 0, 7); c.fill();
  if (i === 0) { c.strokeStyle = INK; c.lineWidth = 17; c.beginPath(); c.moveTo(-42, 62); c.lineTo(-56, 90); c.moveTo(42, 62); c.lineTo(56, 90); c.moveTo(0, -80); c.lineTo(0, -98); c.stroke(); inked(c, -42, -72, 23, k.body); inked(c, 42, -72, 23, k.body); c.fillStyle = k.body; c.beginPath(); c.roundRect(-13, -108, 26, 14, 5); c.fill(); c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); }
  if (i === 1) { poly(c, "#7d4420", -96, -44, 0, -122, 96, -44, 78, -30, -78, -30); poly(c, "#5e3115", -70, -40, 70, -40, 84, 70, 50, 92, -50, 92, -84, 70); }
  if (i === 2) { c.fillStyle = "#0c1a30"; c.beginPath(); c.roundRect(-94, -84, 188, 168, 26); c.strokeStyle = INK; c.lineWidth = 8; c.stroke(); c.fillStyle = "#2b5a8c"; c.fill(); for (const [a, b] of [[-78, -68], [78, -68], [-78, 68], [78, 68]]) dot(c, a!, b!, 5, "#0c1a30"); c.lineWidth = 7; c.beginPath(); c.moveTo(-50, -88); c.lineTo(-64, -112); c.moveTo(50, -88); c.lineTo(64, -112); c.stroke(); inked(c, -64, -114, 8, k.body); inked(c, 64, -114, 8, k.body); }
  if (i === 3) { c.fillStyle = "#2b1a26"; c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.roundRect(-34, -128, 68, 46, 6); c.fill(); c.stroke(); c.fillStyle = "#c8475f"; c.fillRect(-31, -96, 62, 9); c.fillStyle = "#2b1a26"; c.beginPath(); c.roundRect(-54, -88, 108, 13, 6); c.fill(); c.stroke(); }
  if (i === 4) poly(c, "#7a4a24", -88, 88, -88, -62, -46, -80, 0, -116, 46, -80, 88, -62, 88, 88);
  if (i === 4) { const p = Math.sin(t * 1.1) * 26; c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(0, 70); c.lineTo(p, 108); c.stroke(); inked(c, p, 112, 13, "#ffd45e"); }
  if (i === 5) { poly(c, "#ffd45e", -56, -52, -70, -112, -34, -84, 0, -124, 34, -84, 70, -112, 56, -52); for (let j = 0; j < 12; j++) { const a = j * TAU / 12 + t * 0.4; dot(c, Math.cos(a) * 90, Math.sin(a) * 90, 5, "#6d4fc0"); } }

  dot(c, 0, 0, BOSS_R + 3, INK);
  c.strokeStyle = worried ? "#ffb62e" : k.body; c.lineWidth = 12; c.lineCap = "butt";
  if (hp > 0) { c.beginPath(); c.arc(0, 0, BOSS_R - 7, -Math.PI / 2, -Math.PI / 2 + TAU * hp); c.stroke(); }
  if (o.army && hp > 0) { // the part your past selves are about to remove
    const from = Math.max(0, hp - o.army); c.strokeStyle = "#fff"; c.beginPath(); c.arc(0, 0, BOSS_R - 7, -Math.PI / 2 + TAU * from, -Math.PI / 2 + TAU * hp); c.stroke();
    c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); for (let a = from; a < hp; a += 0.025) { const q = -Math.PI / 2 + TAU * a; c.moveTo(Math.cos(q) * 65, Math.sin(q) * 65); c.lineTo(Math.cos(q + 0.07) * 77, Math.sin(q + 0.07) * 77); } c.stroke();
  }
  c.lineCap = "round"; dot(c, 0, 0, BOSS_R - 15, k.face);
  c.strokeStyle = "rgba(0,0,0,.12)"; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 58, -0.2, 1.8); c.stroke();
  c.globalAlpha = Math.min(0.55, hurt * 0.55); dot(c, 0, 0, BOSS_R - 15, "#fff"); c.globalAlpha = 1;
  c.strokeStyle = k.ink; c.fillStyle = k.ink;
  if (i === 2) { // its screen counts the loop down
    c.font = '20px "Lilita One", sans-serif'; c.textAlign = "center"; c.fillText((LOOP - t).toFixed(1), 0, -34);
    c.fillRect(-32, -18, 18, 18); c.fillRect(14, -18, 18, 18);
    if (worried) c.fillRect(-9, 16, 18, 18); else { c.fillRect(-22, 22, 44, 7); c.fillRect(-29, 29, 8, 8); c.fillRect(21, 29, 8, 8); }
  } else {
    c.lineWidth = 3;
    for (let j = 0; j < 12; j++) { const a = j * TAU / 12; c.beginPath(); c.moveTo(Math.cos(a) * 53, Math.sin(a) * 53); c.lineTo(Math.cos(a) * 59, Math.sin(a) * 59); c.stroke(); }
    const a = -Math.PI / 2 + t / LOOP * TAU;
    c.strokeStyle = i === 5 ? "#7a5fd0" : "#c58a5a"; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 46, Math.sin(a) * 46); c.stroke();
    const eye = i === 5 ? "#ff4d6d" : k.ink;
    dot(c, -19, -8, 9, eye); dot(c, 19, -8, 9, eye); dot(c, -17, -10, 3, "#fff"); dot(c, 21, -10, 3, "#fff");
    c.strokeStyle = i === 4 ? "#fff" : k.ink; c.lineWidth = i === 4 ? 9 : 6; c.beginPath();
    const [o, n] = worried ? [-18, -26] : [-28, -18];
    c.moveTo(-32, o); c.lineTo(-9, n); c.moveTo(32, o); c.lineTo(9, n); c.stroke();
    c.strokeStyle = k.ink; c.lineWidth = 5; c.beginPath();
    if (worried) c.arc(0, 26, 9, 0, 7); else c.arc(0, 36, 15, Math.PI * 1.15, Math.PI * 1.85);
    c.stroke();
    if (i === 1) { poly(c, "#ff8a3d", -9, 4, 9, 4, 0, 17); }
    if (i === 3) { c.strokeStyle = "#c79a2a"; c.lineWidth = 3; c.beginPath(); c.arc(19, -8, 15, 0, 7); c.moveTo(32, 0); c.lineTo(42, 24); c.stroke(); c.strokeStyle = k.ink; c.lineWidth = 7; c.beginPath(); c.moveTo(0, 15); c.quadraticCurveTo(-16, 8, -28, 19); c.moveTo(0, 15); c.quadraticCurveTo(16, 8, 28, 19); c.stroke(); }
    if (i === 4) { c.strokeStyle = "#fff"; c.lineWidth = 9; c.beginPath(); c.moveTo(-2, 17); c.quadraticCurveTo(-18, 12, -28, 24); c.moveTo(2, 17); c.quadraticCurveTo(18, 12, 28, 24); c.stroke(); }
  }
  if (i !== 2) { c.strokeStyle = "rgba(255,255,255,.55)"; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, 50, 3.6, 4.35); c.stroke(); }
  const lines = Math.round(Math.max(o.crack ?? 0, hp < 0.33 ? 0.43 : hp < 0.66 ? 0.15 : 0) * CRACKS.length);
  c.strokeStyle = i === 2 || i === 5 ? "#fff" : INK; c.lineWidth = 3.5;
  for (const l of CRACKS.slice(0, lines)) { c.beginPath(); for (let j = 0; j < l.length; j += 2) c.lineTo(l[j]!, l[j + 1]!); c.stroke(); }
  if (o.locked) { // a sticker until you get there
    dot(c, 0, 0, 84, INK); c.strokeStyle = "#8f7fae"; c.lineWidth = 10; c.beginPath(); c.arc(0, -12, 18, Math.PI, 0); c.stroke(); c.fillStyle = "#8f7fae"; c.beginPath(); c.roundRect(-29, -12, 58, 44, 9); c.fill(); dot(c, 0, 8, 7, INK);
  }
  c.restore();
}
