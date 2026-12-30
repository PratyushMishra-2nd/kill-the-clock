// A picture of the whole winning army: every self's path, drawn at once.
import { INK, LOOKS, boss } from "./boss.ts";
import { hat, hatOf, hue, type Ctx } from "./draw.ts";
import { SIZE, type Fight } from "./sim.ts";
export const PIC = 1080;
export function portrait(c: Ctx, f: Fight) {
  const look = LOOKS[f.index]!, n = f.everyone.length;
  c.fillStyle = look.back; c.fillRect(0, 0, PIC, PIC);
  c.save(); c.translate(140, 150); c.fillStyle = look.arena; c.beginPath(); c.roundRect(0, 0, SIZE, SIZE, 28); c.fill(); c.strokeStyle = INK; c.lineWidth = 12; c.stroke();
  c.lineJoin = c.lineCap = "round";
  f.everyone.forEach((s, i) => {
    const color = s === f.me ? "#fff" : hue(i), path = () => { c.beginPath(); for (let k = 0; k < s.x.length; k += 4) c.lineTo(s.x[k]!, s.y[k]!); c.stroke(); };
    c.strokeStyle = INK; c.lineWidth = 11; path(); c.strokeStyle = color; c.lineWidth = 5; path();
  });
  boss(c, f.index, f.level.x, f.level.y, 1.15, 0.05, f.t, 0, { crack: 1 });
  f.everyone.forEach((s, i) => {
    c.save(); c.translate(s.x.at(-1)!, s.y.at(-1)!); c.scale(1.5, 1.5);
    for (const [r, k] of [[17, INK], [14, s === f.me ? "#fff" : hue(i)]] as const) { c.fillStyle = k; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); }
    c.fillStyle = INK; for (const x of [-5, 5]) { c.beginPath(); c.arc(x, -2, 2.6, 0, 7); c.fill(); }
    if (s !== f.me) hat(c, hatOf(s, i), 0); c.restore();
  });
  c.restore();
  const say = (s: string, y: number, size: number, color: string) => { c.textAlign = "center"; c.font = `${size}px "Lilita One", sans-serif`; c.strokeStyle = INK; c.lineWidth = size / 4; c.strokeText(s, PIC / 2, y); c.fillStyle = color; c.fillText(s, PIC / 2, y); };
  say(n === 1 ? `I beat ${f.level.name} alone` : `It took ${n} of me to beat ${f.level.name}`, 98, 62, "#fff"); say("Kill the Clock", 1034, 50, "#ffd45e");
}
