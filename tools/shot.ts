// Draws still pictures without a browser: every clock mid-fight, the title, a second life and the army picture.
import { GlobalFonts, createCanvas } from "@napi-rs/canvas";
import { bot, selves } from "../test/bot.ts";
import { draw, title } from "../src/draw.ts";
import { PIC, portrait } from "../src/portrait.ts";
import { Fight, LEVELS } from "../src/sim.ts";
GlobalFonts.registerFromPath("node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2", "Lilita One");
const make = async (name: string, w: number, h: number, f: (c: any) => void) => { const k = createCanvas(w, h); f(k.getContext("2d")); await Bun.write(`dist/${name}.png`, k.toBuffer("image/png")); };
const base = { hurt: 0.2, shake: 0, dead: false, rewinding: false, calm: false }, wins = LEVELS.map((_, i) => selves(i, 0.6).f);
await make("sheet", 1500, 1000, c => wins.forEach((f, i) => { c.save(); c.translate((i % 3) * 500 + 2, Math.floor(i / 3) * 500 + 2); c.scale(0.62, 0.62); draw(c, f, { ...base, t: Math.min(f.t, 12.5) }); c.restore(); }));
await make("title", 800, 800, c => { draw(c, new Fight(3), { ...base, t: 0, title: true }); title(c, [2, 6, 9, 0, 0, 0], [3, 2, 1, 0, 0, 0], 3, 6); });
const two = new Fight(0); bot(two, 0); two.again(); bot(two, 0.6);
await make("second", 800, 800, c => draw(c, two, { ...base, t: 5.2 }));
await make("picture", PIC, PIC, c => portrait(c, wins[3]!));
