import { BOSS_R, DROP_TIME, GRACE, HAND_R, HZ, LOOP, ME_R, MID, SHOT_SPEED, SIZE, handAngle, place, type Bullet, type Fight, type Hand, type OrbKind, type Self } from "./sim.ts";
import { INK, LOOKS, boss } from "./boss.ts";
import type { Fx } from "./fx.ts";

export const BULLET = "#ff5d73", HAND = "#ff3d57", BEAT = 0.5;
// Never white (that is you) and never pink or red (that is danger).
const COLORS = ["#5ce1e6", "#ffe45c", "#b69cff", "#8cf07a", "#6fa8ff", "#ffb066"];
export const hue = (i: number) => COLORS[i % COLORS.length]!;
export type Ctx = CanvasRenderingContext2D;
export interface Scene { t: number; hurt: number; shake: number; dead: boolean; rewinding: boolean; calm: boolean; title?: boolean; gone?: boolean; fx?: Fx; killer?: Bullet | Hand | null; crack?: number; wall?: { dx: number; dy: number }; alone?: boolean }

export function circle(c: Ctx, x: number, y: number, r: number, fill: string) { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }

export function orb(c: Ctx, kind: OrbKind, x: number, y: number, t: number) {
  c.save(); c.translate(x, y); const s = 1 + Math.sin(t * 6) * 0.07; c.scale(s, s);
  circle(c, 0, 0, 25, "#fff"); circle(c, 0, 0, 21, kind === "triple" ? "#1fae7a" : kind === "shield" ? "#2f8df0" : "#f08a1d");
  c.fillStyle = "#fff"; c.strokeStyle = "#fff";
  if (kind === "triple") for (const d of [-9, 0, 9]) { c.beginPath(); c.arc(d, d ? 5 : -6, 4.5, 0, 7); c.fill(); }
  if (kind === "shield") { c.beginPath(); c.moveTo(0, -12); c.lineTo(11, -7); c.quadraticCurveTo(10, 8, 0, 13); c.quadraticCurveTo(-10, 8, -11, -7); c.fill(); }
  if (kind === "rocket") { c.rotate(0.7); c.beginPath(); c.moveTo(0, -15); c.quadraticCurveTo(8, -5, 5, 8); c.lineTo(-5, 8); c.quadraticCurveTo(-8, -5, 0, -15); c.fill(); c.fillRect(-9, 4, 18, 4); }
  c.restore();
}

/** 0 none, 1 party cone, 2 bow, 3 propeller, 4 bandana; 9 is the crown of someone who lasted all 20 seconds. */
export function hat(c: Ctx, kind: number, t: number) {
  c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = "round";
  const shape = (f: string, ...p: number[]) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!); c.closePath(); c.stroke(); c.fill(); };
  if (kind === 1) { shape("#ff8a3d", -8, -11, 8, -11, 0, -31); circle(c, 0, -31, 4, "#fff"); }
  if (kind === 2) { shape("#e06bff", 0, -14, -13, -22, -13, -7); shape("#e06bff", 0, -14, 13, -22, 13, -7); }
  if (kind === 3) { const w = Math.cos(t * 22) * 14; shape("#ff8a3d", -9, -10, 9, -10, 6, -17, -6, -17); c.lineWidth = 7; c.beginPath(); c.moveTo(-w, -22); c.lineTo(w, -22); c.stroke(); c.strokeStyle = "#fff"; c.lineWidth = 3; c.stroke(); }
  if (kind === 4) shape("#3f7bff", -14, -10, 14, -10, 13, -5, -13, -5);
  if (kind === 9) shape("#ffd45e", -11, -10, -13, -25, -5, -18, 0, -28, 5, -18, 13, -25, 11, -10);
}
export const hatOf = (s: Self, i: number) => s.died ? i % 5 : 9;

function hero(c: Ctx, s: Self, i: number, t: number, me: boolean, at: { x: number; y: number }) {
  const now = t * HZ, k = Math.floor(now), last = s.x.length - 1;
  if ((s.born ?? 0) > t) return;
  if (now > last + 0.01) { // a small burst where this self died
    const age = (k - last) / HZ;
    if (s.died && age < 0.4) { c.strokeStyle = hue(i); c.lineWidth = 5 * (1 - age / 0.4); c.beginPath(); c.arc(s.x[last]!, s.y[last]!, 10 + age * 110, 0, 7); c.stroke(); }
    return;
  }
  const next = Math.min(last, k + 1), part = now - k, x = s.x[k]! + (s.x[next]! - s.x[k]!) * part, y = s.y[k]! + (s.y[next]! - s.y[k]!) * part, a = Math.atan2(at.y - y, at.x - x), color = me ? "#fff" : hue(i);
  for (let j = 1; j < 6; j++) { const q = k + (s.back ? j : -j) * 3; if (q < 0 || q > last) break; c.globalAlpha = 0.3 - j * 0.05; circle(c, s.x[q]!, s.y[q]!, 12 - j * 1.6, color); }
  c.globalAlpha = 1;
  c.save(); c.translate(x, y); c.scale(ME_R / 14, ME_R / 14); c.rotate(a);
  if (me) { c.strokeStyle = "#fff"; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 25, 0, 7); c.stroke(); }
  const body = () => { c.beginPath(); c.arc(0, 0, 12, 0, 7); if (t >= s.triple) for (const d of [-9, 0, 9]) c.rect(4, d - 3, 18, 6); else c.rect(6, -5, 17, 10); };
  c.strokeStyle = INK; c.lineWidth = 4; c.lineJoin = "round"; body(); c.stroke(); c.fillStyle = color; body(); c.fill();
  c.rotate(-a);
  circle(c, -5, -2, 2.6, INK); circle(c, 5, -2, 2.6, INK);
  if (!me) hat(c, hatOf(s, i), t);
  const shield = s.shields.find(h => t >= h.up && t < h.broke + GRACE);
  if (shield) {
    const breaking = t >= shield.broke;
    c.strokeStyle = "#7cc4ff"; c.lineWidth = 5; c.globalAlpha = breaking ? 1 - (t - shield.broke) / GRACE : 0.95;
    if (breaking) c.setLineDash([8, 9]);
    c.beginPath(); c.arc(0, 0, breaking ? 32 + (t - shield.broke) * 16 : 32, 0, 7); c.stroke();
  }
  c.restore();
}

/** Quiet shapes near the edge that give each arena a place. */
export function floor(c: Ctx, i: number, color: string) {
  c.strokeStyle = c.fillStyle = color; c.lineWidth = 5; c.lineCap = c.lineJoin = "round";
  if (i === 4) { for (let y = 50; y < SIZE; y += 100) { c.beginPath(); c.moveTo(0, y); c.lineTo(SIZE, y); for (let x = (y % 200) * 1.7 + 40; x < SIZE; x += 330) { c.moveTo(x, y); c.lineTo(x, y + 100); } c.stroke(); } return; }
  for (let n = 0; n < 34; n++) {
    const a = n * 2.4, r = 300 + (n * 61) % 240, x = MID + Math.cos(a) * r, y = MID + Math.sin(a) * r; c.save(); c.translate(x, y); c.beginPath();
    if (i === 0) { const z = 8 + n % 3 * 4; c.moveTo(-z, -z); c.lineTo(z, -z); c.lineTo(-z, z); c.lineTo(z, z); c.stroke(); }
    if (i === 1) { c.moveTo(0, -28); c.lineTo(17, 6); c.lineTo(-17, 6); c.closePath(); c.moveTo(0, -8); c.lineTo(22, 26); c.lineTo(-22, 26); c.closePath(); c.fill(); }
    if (i === 2) { c.rect(-7, -7, 14, 14); c.fill(); c.beginPath(); c.moveTo(0, 0); c.lineTo(n % 2 ? 46 : -46, 0); c.lineTo(n % 2 ? 66 : -66, n % 4 < 2 ? 20 : -20); c.stroke(); }
    if (i === 3) { c.moveTo(0, -20); c.lineTo(13, 0); c.lineTo(0, 20); c.lineTo(-13, 0); c.closePath(); c.stroke(); }
    if (i > 4) { star(c, 0, 0, 5 + n % 4 * 4); c.fill(); }
    c.restore();
  }
}
export function star(c: Ctx, x: number, y: number, r: number) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); }
export function stars(c: Ctx, n: number, x: number, y: number, r: number, gap: number) {
  for (let i = 0; i < 3; i++) { star(c, x + (i - 1) * gap, y, r); c.lineJoin = "round"; c.strokeStyle = INK; c.lineWidth = r * 0.5; c.stroke(); c.fillStyle = i < n ? "#ffd45e" : "#6b5a80"; c.fill(); }
}

export function draw(c: Ctx, f: Fight, s: Scene) {
  const { t } = s, l = f.level, look = LOOKS[f.index]!, hp = f.hp(t) / l.hp;
  const beat = s.calm || s.title ? 0 : (1 - (t % BEAT) / BEAT) ** 3;
  c.save();
  if (!s.calm && s.shake > 0) c.translate(Math.sin(t * 91 + s.shake * 40) * s.shake * 12, Math.cos(t * 77 + s.shake * 50) * s.shake * 12);
  c.fillStyle = look.arena; c.beginPath(); c.roundRect(0, 0, SIZE, SIZE, 28); c.fill();
  c.save(); c.clip();
  floor(c, f.index, look.line);
  for (let r = 160; r < 400; r += 90) { c.strokeStyle = look.line; c.lineWidth = 2 + beat * 5; c.beginPath(); c.arc(MID, MID, r + beat * 5, 0, 7); c.stroke(); }

  if (!s.title) for (const d of f.drops(t)) {
    const left = d.t0 + DROP_TIME - t; if (left < 1.5 && Math.floor(left * 8) % 2) continue;
    c.save(); c.translate(d.x, d.y + Math.sin(t * 7) * 3); circle(c, 0, 0, 21, INK); circle(c, 0, 0, 18, hue(d.from)); c.rotate(0.7); c.fillStyle = INK; c.beginPath(); c.moveTo(0, -13); c.quadraticCurveTo(7, -4, 4, 7); c.lineTo(-4, 7); c.quadraticCurveTo(-7, -4, 0, -13); c.fill(); c.fillRect(-8, 4, 16, 3); c.restore();
  }
  if (!s.title) l.orbs.forEach((o, i) => { if (f.orbThere(i, t)) orb(c, o.kind, o.x, o.y, t); });
  f.everyone.forEach((self, i) => {
    const color = self === f.me ? "#fff" : hue(i);
    for (const shot of self.shots) {
      if (shot.t > t) { if (self.back) continue; break; } // a run backwards is stored newest first
      if (shot.hit < t) continue;
      const dx = l.x - shot.x, dy = l.y - shot.y, d = Math.hypot(dx, dy) || 1, k = (shot.back ? shot.hit - t : t - shot.t) * SHOT_SPEED / d, x = shot.x + dx * k, y = shot.y + dy * k;
      if (shot.kind === "rocket" || shot.kind === "drop") { const z = shot.kind === "drop" ? 0.7 : 1; circle(c, x - dx / d * 22 * z, y - dy / d * 22 * z, 9 * z, "#ff9d2e"); circle(c, x - dx / d * 11 * z, y - dy / d * 11 * z, 12 * z, "#ffd45e"); circle(c, x, y, 14 * z, "#fff"); }
      else { c.strokeStyle = color; c.lineWidth = 6; c.lineCap = "round"; c.beginPath(); for (const side of shot.kind === "triple" ? [-10, 0, 10] : [0]) { const sx = x - dy / d * side, sy = y + dx / d * side; c.moveTo(sx, sy); c.lineTo(sx - dx / d * 10, sy - dy / d * 10); } c.stroke(); }
    }
  });
  if (!s.gone && !s.title && !s.alone) {
    const j = s.calm ? 0 : s.hurt * 5;
    for (const v of l.volleys) if (t < v.t && t > v.t - 0.4) { const w = 1 - (v.t - t) / 0.4; c.strokeStyle = `rgba(255,93,115,${0.25 + w * 0.6})`; c.lineWidth = 4 + w * 10; c.beginPath(); c.arc(v.x, v.y, BOSS_R + 22 - w * 10, 0, 7); c.stroke(); }
    if (l.ghost && t < l.ghost.gone) { c.globalAlpha = 0.45 * Math.min(1, l.ghost.gone - t); boss(c, f.index, l.ghost.x, l.ghost.y, 1 + beat * 0.05, 0, t, 0); c.globalAlpha = 1; }
    boss(c, f.index, l.x + Math.sin(t * 91) * j, l.y + Math.cos(t * 77) * j, 1 + beat * 0.05 - s.hurt * 0.03, hp, t, s.hurt, { army: Math.max(0, f.promise - f.pastDamage(t)) / l.hp, crack: s.crack });
  }
  if (!s.title) f.past.forEach((self, i) => hero(c, self, i, t, false, l));
  s.fx?.sparks(c);
  if (!s.title && (!s.dead || s.rewinding)) { c.save(); if (s.wall) c.translate(s.wall.dx, s.wall.dy); hero(c, f.me, f.past.length, t, true, l); c.restore(); }
  if (!s.gone && !s.title && !s.wall && !s.alone) danger(c, f, s);
  s.fx?.words(c);
  if (s.rewinding && !s.calm) { c.fillStyle = "rgba(255,255,255,.10)"; for (let y = (t * 900) % 44; y < SIZE; y += 44) c.fillRect(0, y, SIZE, 14); }
  c.restore();
  c.strokeStyle = INK; c.lineWidth = 10; c.beginPath(); c.roundRect(0, 0, SIZE, SIZE, 28); c.stroke();
  if (!s.title && !s.gone) { // the edge drains as the 20 seconds run out
    const left = Math.max(0, 1 - t / LOOP), late = t > LOOP - 5, side = SIZE - 8, all = side * 4 - 8 * 24 + Math.PI * 48;
    c.strokeStyle = late && Math.floor(t * 4) % 2 && !s.calm ? "#fff" : late ? "#ffd45e" : "#fff0d0"; c.lineWidth = 6; c.lineCap = "butt"; c.setLineDash([all * left, all]);
    c.beginPath(); c.roundRect(4, 4, side, side, 24); c.stroke(); c.setLineDash([]);
  }
  c.restore();
}

function danger(c: Ctx, f: Fight, s: Scene) {
  const { t } = s, l = f.level, pulse = s.dead && !s.rewinding;
  for (const h of l.hands) {
    if (t < h.on - 1) continue;
    const a = handAngle(h, t), warn = t < h.on, x = h.x + Math.cos(a) * h.length, y = h.y + Math.sin(a) * h.length, sx = h.x + Math.cos(a) * BOSS_R, sy = h.y + Math.sin(a) * BOSS_R;
    const line = (color: string, w: number) => { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(sx, sy); c.lineTo(x, y); c.stroke(); };
    c.lineCap = "round";
    if (warn) { c.setLineDash([14, 14]); line("rgba(255,93,115,.75)", 5); c.setLineDash([]); }
    else { line(INK, HAND_R * 2); line(pulse && s.killer === h ? "#fff" : HAND, 13); line("#ffe1e5", 4); }
  }
  for (const b of l.bullets) {
    if (b.t0 > t) break;
    if (b.t1 < t) continue;
    const [x, y] = place(b, t), hit = pulse && s.killer === b, r = b.r * (b.r > 12 ? 0.96 + Math.sin(t * 25) * 0.04 : hit ? 1.8 : 1);
    c.globalAlpha = pulse && !hit ? 0.4 : 1;
    circle(c, x, y, r, INK); circle(c, x, y, r * 0.82, hit ? "#fff" : BULLET); circle(c, x, y, r * 0.45, hit ? BULLET : "#fff1e8");
  }
  c.globalAlpha = 1;
}

export function words(c: Ctx, big: string, small: string[], y: number, size = 64) {
  c.textAlign = "center"; c.lineJoin = "round"; c.strokeStyle = INK; c.fillStyle = "#fff";
  c.font = `${size}px "Lilita One", sans-serif`; c.lineWidth = size / 4; if (big) { c.strokeText(big, MID, y); c.fillText(big, MID, y); }
  c.font = '28px "Lilita One", sans-serif'; c.lineWidth = 9; c.fillStyle = "#ffd98a";
  small.forEach((s, i) => { c.strokeText(s, MID, y + 48 + i * 37); c.fillText(s, MID, y + 48 + i * 37); });
}

/** Where clock `i` of `n` stands on the title. */
export const PICK_Y = 704, pickX = (i: number, n: number) => MID + (i - (n - 1) / 2) * Math.min(120, 740 / n);
/** The title: a poster that acts out the idea, and the clocks to choose from. With a `crown`, you are the clock. `best` is the fewest selves per clock, 0 if not beaten. */
export function title(c: Ctx, best: number[], won: number[], open: number, t: number, crown = false, deep = false) {
  // One hero, then two, then three: the whole game without a word.
  const n = deep ? 0 : 1 + Math.floor(t / 1.3) % 6, cy = 368; // in 3D the poster is alive behind the words
  for (let i = 0; i < n; i++) {
    const a = [0.45, 2.75, 0, 3.3, -0.4, 2.3][i]! + Math.sin(t * 1.3 + i) * 0.07, x = MID + Math.cos(a) * 235, y = cy + Math.sin(a) * 125, me = i === n - 1, pop = me ? Math.min(1, (t % 1.3) * 5) : 1, k = (t * 2.2 + i * 0.37) % 1;
    c.strokeStyle = me ? "#fff" : hue(i); c.lineWidth = 6; c.lineCap = "round"; c.beginPath(); const sx = x + (MID - x) * k * 0.68, sy = y + (cy - y) * k * 0.4; c.moveTo(sx, sy); c.lineTo(sx + Math.cos(a) * 10, sy + Math.sin(a) * 6); c.stroke();
    c.save(); c.translate(x, y); c.scale(1.5 * pop, 1.5 * pop); circle(c, 0, 0, 17, INK); circle(c, 0, 0, 14, me ? "#fff" : hue(i)); circle(c, -5, -2, 2.6, INK); circle(c, 5, -2, 2.6, INK); if (!me) hat(c, i % 5, t); c.restore();
  }
  if (!deep) if (crown) youClock(c, MID, cy, 0.95, 1, t); else boss(c, open, MID, cy, 0.95, 1, t % 20, 0);
  c.save(); c.translate(MID, 134); c.rotate(-0.06); c.textAlign = "center"; c.lineJoin = "round";
  const put = (s: string, x: number, y: number, size: number) => { c.font = `${size}px "Lilita One", sans-serif`; c.strokeStyle = INK; c.lineWidth = size * 0.24; c.strokeText(s, x, y + 8); c.strokeText(s, x, y); c.fillStyle = "#ff5d73"; c.fillText(s, x, y + 8); c.fillStyle = "#fff"; c.fillText(s, x, y); };
  if (!deep) { put("Cl", -132, 66, 150); put("ck", 118, 66, 150); boss(c, 0, -14, 22, 0.56, 1, t % 20, 0); put("Kill the", -150, -62, 58); } else put("Kill the", 0, 22, 92); c.restore(); // in 3D the big word stands on the floor
  words(c, "", ["Die. Rewind. Fight beside yourself."], deep ? 590 : 470);
  if (!deep) { c.lineJoin = "round"; const bob = Math.sin(t * 4) * 3; c.fillStyle = INK; c.beginPath(); c.roundRect(MID - 125, 546, 250, 76, 38); c.fill(); c.fillStyle = "#ffd45e"; c.beginPath(); c.roundRect(MID - 119, 552 + bob, 238, 62, 31); c.fill();
  c.fillStyle = INK; c.font = '40px "Lilita One", sans-serif'; c.fillText("Play", MID, 597 + bob); }
  for (let i = 0; i < best.length; i++) {
    const locked = i > open, x = pickX(i, best.length); boss(c, i, x, PICK_Y, i === open ? 0.46 : 0.4, 1, 0, 0, { locked });
    if (best[i]) stars(c, won[i]!, x, PICK_Y + 66, 13, 30);
    else { c.textAlign = "center"; c.font = '25px "Lilita One", sans-serif'; c.fillStyle = locked ? "#9d8ab5" : "#ffd98a"; if (!locked) c.fillText("Next", x, PICK_Y + 74); }
  }
}

/** You, after you take the crown: a white clock with your two small eyes. */
export function youClock(c: Ctx, x: number, y: number, size: number, hp: number, t: number, aim = -Math.PI / 2 + t) {
  c.save(); c.translate(x, y); c.scale(size, size); c.lineJoin = c.lineCap = "round";
  c.save(); c.translate(0, -58); c.scale(3, 3); hat(c, 9, t); c.restore();
  circle(c, 0, 0, BOSS_R + 3, INK); circle(c, 0, 0, BOSS_R - 1, "#6b5a80");
  if (hp > 0) { c.strokeStyle = "#ffd45e"; c.lineWidth = 12; c.lineCap = "butt"; c.beginPath(); c.arc(0, 0, BOSS_R - 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hp); c.stroke(); c.lineCap = "round"; }
  circle(c, 0, 0, BOSS_R - 15, "#fff"); c.strokeStyle = INK; c.lineWidth = 3;
  for (let j = 0; j < 12; j++) { const a = j * Math.PI / 6; c.beginPath(); c.moveTo(Math.cos(a) * 53, Math.sin(a) * 53); c.lineTo(Math.cos(a) * 59, Math.sin(a) * 59); c.stroke(); }
  c.strokeStyle = "#ff5d73"; c.lineWidth = 7; c.beginPath(); c.moveTo(Math.cos(aim) * 30, Math.sin(aim) * 30); c.lineTo(Math.cos(aim) * 60, Math.sin(aim) * 60); c.stroke();
  circle(c, -17, -6, 9, INK); circle(c, 17, -6, 9, INK); c.restore();
}

/** A small picture drawn once and stamped thousands of times. */
export function stamp(size: number, paint: (c: Ctx) => void): CanvasImageSource {
  const k = typeof OffscreenCanvas === "undefined" ? document.createElement("canvas") : new OffscreenCanvas(size, size); k.width = k.height = size;
  const c = k.getContext("2d") as Ctx; c.translate(size / 2, size / 2); paint(c); return k;
}
