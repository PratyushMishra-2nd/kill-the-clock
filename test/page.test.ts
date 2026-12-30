import { beforeAll, expect, test } from "bun:test";
import { createCanvas } from "@napi-rs/canvas";
// Runs the real page script against small stand-ins for the browser.
const on: Record<string, ((e: any) => void)[]> = {}, listen = (k: string, f: any) => { (on[k] ??= []).push(f); };
const fire = (k: string, e: any = {}) => on[k]?.forEach(f => f({ preventDefault() {}, ...e }));
const canvas: any = createCanvas(390, 844); canvas.addEventListener = listen; canvas.getContext("2d").drawImage = () => {}; // the crowds are drawn in tools/shot.ts; here they only cost time
globalThis.OffscreenCanvas = function (w: number, h: number) { return createCanvas(w, h); } as any;
const parts: Record<string, any> = {};
const el = (id: string) => parts[id] ??= { textContent: "", hidden: false, focus() {}, blur() {}, addEventListener(_: string, f: any) { this.go = f; } };
const saved: Record<string, string> = {}, said: string[] = []; let next: any, now = 0;
const run = (s: number) => { for (let i = 0; i < s * 60; i++) { now += 1000 / 60; next(now); const t = el("status").textContent; if (t !== said.at(-1)) said.push(t); } };
const until = (f: () => boolean, max = 400) => { for (let i = 0; i < max * 4 && !f(); i++) run(0.25); expect(f()).toBe(true); };
const touch = (id: number, clientX: number, clientY: number) => ({ pointerType: "touch", pointerId: id, clientX, clientY });
beforeAll(async () => {
  Object.assign(globalThis, { innerWidth: 390, innerHeight: 844, devicePixelRatio: 1, matchMedia: () => ({ matches: false }), requestAnimationFrame: (f: any) => { next = f; }, localStorage: { getItem: (k: string) => saved[k] ?? null, setItem: (k: string, v: string) => { saved[k] = v; } } });
  Object.assign(globalThis, { window: Object.assign(globalThis, { addEventListener: listen }), document: { querySelector: () => canvas, getElementById: (id: string) => id === "settings" ? Object.assign(el(id), { hidden: true }) : el(id), addEventListener() {}, hidden: false } });
  await import("../src/main.ts");
});
test("title hides the fight buttons; a tap starts the fight", () => {
  run(0.2); expect(el("pause").hidden).toBe(true); expect(el("after").hidden).toBe(true);
  fire("pointerdown", touch(1, 195, 505)); run(0.5);
  expect(el("pause").hidden).toBe(false);
});
test("losing focus pauses the fight, and time stands still until you go on", () => {
  fire("blur"); expect(el("paused").hidden).toBe(false);
  const before = said.length; run(60); expect(said.length).toBe(before);
  el("resume").go(); expect(el("paused").hidden).toBe(true);
  until(() => said.some(s => s.includes("There are now 2 of you")));
}, 60000);
test("you win in the end, the score is kept and both next buttons work", () => {
  until(() => said.at(-1)!.startsWith("Alarm beaten")); run(3);
  expect(el("after").hidden).toBe(false); expect(el("next").textContent).toBe("Next: Cuckoo");
  expect(JSON.parse(saved["kill-the-clock"]!)[0]).toBeGreaterThan(1);
  run(70); // the replay loops without trouble
  el("fewer").go(); run(0.2); expect(el("after").hidden).toBe(true);
  fire("blur"); el("clocks").go(); run(0.2); expect(el("pause").hidden).toBe(true);
}, 240000);
test("a locked clock ignores taps", () => { fire("pointerdown", touch(2, 335, 560)); run(0.2); expect(el("pause").hidden).toBe(true); });
test("every life was kept", () => {
  expect(saved["kill-the-clock-lives"]!.split(",").length).toBeGreaterThanOrEqual(JSON.parse(saved["kill-the-clock"]!)[0]);
});
test("the lesson can be played and left, and nothing in it is kept", () => {
  const before = JSON.stringify(saved); el("learn").go(); run(0.2);
  expect(el("learn").textContent).toBe("Skip lesson"); expect(el("status").textContent).toStartWith("Move."); expect(el("pause").hidden).toBe(false);
  fire("blur"); el("retry").go(); run(1); expect(el("status").textContent).toStartWith("Move.");
  el("learn").go(); run(0.2); expect(el("learn").textContent).toBe("How to play"); expect(el("pause").hidden).toBe(true); expect(JSON.stringify(saved)).toBe(before);
});
