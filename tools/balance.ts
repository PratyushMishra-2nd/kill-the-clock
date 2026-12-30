import { selves } from "../test/bot.ts";
for (let l = 0; l < 7; l++) for (const s of [1, 0.6, 0.3, 0]) { const r = selves(l, s); console.log(`clock ${l + 1} skill ${s}: ${r.n} selves, lives ${r.lives.slice(0, 8).map(x => x.toFixed(1)).join(" ")}`); }
