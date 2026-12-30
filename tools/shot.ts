// Draws still pictures without a browser: every clock mid-fight, the title, a second life and the army picture.
import { GlobalFonts, createCanvas } from "@napi-rs/canvas";
import { bot, selves } from "../test/bot.ts";
import { draw, title } from "../src/draw.ts";
import { PIC, portrait } from "../src/portrait.ts";
import { Fight, LEVELS } from "../src/sim.ts";
GlobalFonts.registerFromPath("node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2", "Lilita One");
const make = async (name: string, w: number, h: number, f: (c: any) => void) => { const k = createCanvas(w, h); f(k.getContext("2d")); await Bun.write(`dist/${name}.png`, k.toBuffer("image/png")); };
const base = { hurt: 0.2, shake: 0, dead: false, rewinding: false, calm: false }, wins = LEVELS.map((_, i) => selves(i, 0.6).f);
await make("sheet", 1500, 1500, c => wins.forEach((f, i) => { c.save(); c.translate((i % 3) * 500 + 2, Math.floor(i / 3) * 500 + 2); c.scale(0.62, 0.62); draw(c, f, { ...base, t: Math.min(f.t, 12.5) }); c.restore(); }));
await make("title", 800, 800, c => { draw(c, new Fight(3), { ...base, t: 0, title: true }); title(c, [2, 6, 9, 0, 0, 0], [3, 2, 1, 0, 0, 0], 3, 6); });
const two = new Fight(0); bot(two, 0); two.again(); bot(two, 0.6);
await make("second", 800, 800, c => draw(c, two, { ...base, t: 5.2 }));
await make("picture", PIC, PIC, c => portrait(c, wins[3]!));
// The wall, the crowd and the giant face, a few moments of each.
import { Crown } from "../src/crown.ts";
import { Fx } from "../src/fx.ts";
import { pack } from "../src/life.ts";
import { Wall } from "../src/wall.ts";
(globalThis as any).OffscreenCanvas = function (w: number, h: number) { return createCanvas(w, h); };
const grid = (c: any, i: number, f: () => void) => { c.save(); c.translate((i % 3) * 500 + 2, Math.floor(i / 3) * 500 + 2); c.scale(0.62, 0.62); f(); c.restore(); };
const brink = wins[0]!, m = brink.me, w = new Wall(brink.level, m.x.at(-1)!, m.y.at(-1)!); let clock = 0;
await make("wall", 1500, 1000, c => [0.6, 2.2, 6.6, 7.5, 9.6, 10.35].forEach((until, i) => { while (clock < until) { w.update(1 / 60, 0, 0); clock += 1 / 60; } grid(c, i, () => { draw(c, brink, { ...base, t: brink.t, wall: { dx: 0, dy: 0 } }); w.draw(c, false); }); }));
const crown = new Crown(wins.flatMap(f => f.everyone.map(pack)), new Fx()); let at = 0;
await make("crown", 1500, 1500, c => [4, 12, 19, 30, 33.5, 60, 63.5, 65.5, 69].forEach((until, i) => { while (at < until && !(crown.dead && until === 60)) { crown.update(1 / 60, { x: 400 + Math.cos(at * 2) * 300, y: 400 + Math.sin(at * 2) * 300 }, 0); at += 1 / 60; } if (until >= 60) at = until; if (until > 60) { crown.after = until - 60 + 1.6; } grid(c, i, () => crown.draw(c, false)); }));
await make("twins", 800, 800, c => draw(c, wins[6]!, { ...base, t: Math.min(wins[6]!.t, 8.5) }));
await make("crowned", 800, 800, c => { draw(c, new Fight(6), { ...base, t: 0, title: true }); title(c, [2, 6, 9, 5, 9, 12, 14], [3, 2, 1, 2, 2, 2, 2], 6, 6, true); });
