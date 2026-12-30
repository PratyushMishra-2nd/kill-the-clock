import { selves } from "../test/bot.ts";
// How many selves each kind of player needs, for easy, normal and hard.
for (let l = 0; l < 7; l++) console.log(`clock ${l + 1}  ` + [0, 1, 2].map(hard => [1, 0.6, 0.3, 0].map(s => String(selves(l, s, 60, hard).n).padStart(8)).join("")).join("  |"));
