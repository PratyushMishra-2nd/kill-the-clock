import { expect, test } from "bun:test";
import { createCanvas } from "@napi-rs/canvas";
// Drives the real page from a won Midnight to the end of the game. A cheat makes each win quick.
test("Midnight falls, comes back as two, and then you become the clock", async () => {
  const on: Record<string, ((e: any) => void)[]> = {}, listen = (k: string, f: any) => { (on[k] ??= []).push(f); }, parts: Record<string, any> = {};
  const el = (id: string) => parts[id] ??= { textContent: "", hidden: false, focus() {}, blur() {}, addEventListener(_: string, f: any) { this.go = f; } };
  const canvas: any = createCanvas(800, 800); canvas.addEventListener = listen; canvas.getContext("2d").drawImage = () => {};
  const saved: Record<string, string> = { "kill-the-clock": "[2,4,4,4,6,0]" }; let next: any, now = 0;
  const run = (s: number) => { for (let i = 0; i < s * 60; i++) { now += 1000 / 60; next(now); } };
  Object.assign(globalThis, { innerWidth: 800, innerHeight: 800, devicePixelRatio: 1, matchMedia: () => ({ matches: false }), requestAnimationFrame: (f: any) => { next = f; }, localStorage: { getItem: (k: string) => saved[k] ?? null, setItem: (k: string, v: string) => { saved[k] = v; } } });
  globalThis.OffscreenCanvas = function (w: number, h: number) { return createCanvas(w, h); } as any;
  Object.assign(globalThis, { window: Object.assign(globalThis, { addEventListener: listen }), document: { querySelector: () => canvas, getElementById: (id: string) => id === "settings" ? Object.assign(el(id), { hidden: true }) : el(id), addEventListener() {}, hidden: false } });
  const { LEVELS } = await import("../src/sim.ts"), real = LEVELS.map(l => l.hp), key = (k: string) => on.keydown!.forEach(f => f({ key: k, preventDefault() {} }));
  try {
    LEVELS.forEach(l => { l.hp = 3; });
    await import("../src/main.ts?twist" as string);
    key("6"); run(12); // the fight, the wall, the win, then the twist
    expect(JSON.parse(saved["kill-the-clock"]!)[5]).toBe(1);
    run(20); expect(el("status").textContent).toContain("Two Midnights beaten");
    run(3); expect(el("after").hidden).toBe(false); expect(el("next").textContent).toBe("Take the crown");
    el("next").go(); expect(el("after").hidden).toBe(true); run(60);
    expect(saved["kill-the-clock-crown"]).toBe("1"); expect(el("status").textContent).toBe("You died. Good.");
    key(" "); run(0.5); expect(el("pause").hidden).toBe(true); // back at the title
  } finally { LEVELS.forEach((l, i) => { l.hp = real[i]!; }); }
}, 120000);
