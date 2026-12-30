// The little window Midnight hides in. A real one on your desktop if the browser allows it, or else one drawn on the page.
import type { Ctx } from "./draw.ts";
const PIXELS = 2;
export class Den {
  /** left, top and size of its inside, measured from the corner of the page */
  x = 0; y = 0; w = 340; h = 340; readonly ctx: Ctx; gone = false; /** you are dragging it */ held = 0;
  readonly real: boolean; private win: Window | null = null; private box: HTMLElement | null = null; private canvas: HTMLCanvasElement; /** where it was sent lately */ private sent: { x: number; y: number; at: number }[] = []; private was = { x: 0, y: 0 }; private born = performance.now(); private want = 340;
  constructor(name: string, x: number, y: number, private onPress: () => void) {
    this.x = x; this.y = y; const o = this.origin();
    try { this.win = window.open("", "", `popup=yes,width=${this.w},height=${this.h},left=${Math.round(o.x + x)},top=${Math.round(o.y + y)}`); } catch { this.win = null; }
    if (this.win && (this.win.closed || !this.win.document?.body)) this.win = null;
    this.real = !!this.win; const doc = this.win?.document ?? document; this.canvas = doc.createElement("canvas"); this.canvas.width = this.w * PIXELS; this.canvas.height = this.h * PIXELS; this.canvas.style.cssText = "display:block;width:100%;height:100%;cursor:crosshair";
    if (this.win) {
      const w = this.win, style = doc.createElement("style"); style.textContent = document.querySelector("style")?.textContent?.match(/@font-face\{[^}]*\}/)?.[0] ?? ""; doc.head.append(style); doc.title = name; /* its own page, so it needs its own copy of the letters */ doc.documentElement.style.height = "100%"; doc.body.style.cssText = "margin:0;height:100%;overflow:hidden;background:#130f26"; doc.body.append(this.canvas);
      // It takes the keyboard when it opens, so what you do there must reach the game.
      for (const k of ["keydown", "keyup"] as const) w.addEventListener(k, e => { if (e.key === " " || e.key.startsWith("Arrow")) e.preventDefault(); window.dispatchEvent(new KeyboardEvent(k, { key: e.key, repeat: e.repeat })); });
      w.addEventListener("pointermove", e => { const p = this.origin(); window.dispatchEvent(new PointerEvent("pointermove", { pointerType: "mouse", clientX: e.screenX - p.x, clientY: e.screenY - p.y })); });
      w.addEventListener("pointerdown", () => this.onPress()); try { window.focus(); } catch { /* it keeps the keyboard, which is fine */ }
    } else {
      const b = this.box = document.createElement("div"), bar = document.createElement("div"); b.style.cssText = "position:fixed;left:0;top:0;border:4px solid #160a24;border-radius:14px;overflow:hidden;background:#130f26;box-shadow:0 12px 0 rgba(10,5,20,.5)"; bar.textContent = name; bar.style.cssText = 'height:30px;line-height:30px;padding:0 12px;background:#b98cff;color:#160a24;font:17px/30px "Lilita One",sans-serif';
      const hold = document.createElement("div"); hold.append(this.canvas); b.append(bar, hold); (document.querySelector("canvas") ?? document.body.lastChild!).after(b); /* under the buttons and menus */ b.addEventListener("pointerdown", e => { e.stopPropagation(); this.onPress(); });
    }
    this.ctx = this.canvas.getContext("2d") as Ctx; this.place();
  }
  /** Where the corner of the page is on the desktop. */
  private origin() { const side = Math.max(0, (outerWidth - innerWidth) / 2); return { x: screenX + side, y: screenY + Math.max(0, outerHeight - innerHeight - side) }; }
  /** How far it can go and still be seen. */
  room() { if (!this.win) return { left: 0, top: 0, right: innerWidth - this.w - 8, bottom: innerHeight - this.h - 40 }; const o = this.origin(), s = screen as Screen & { availLeft?: number; availTop?: number }, l = (s.availLeft ?? 0) - o.x, t = (s.availTop ?? 0) - o.y; return { left: l, top: t + 30, right: l + s.availWidth - this.w - 16, bottom: t + s.availHeight - this.h - 16 }; }
  private place() {
    if (this.box) { this.box.style.transform = `translate(${this.x}px,${this.y - 34}px)`; (this.canvas.parentElement as HTMLElement).style.cssText = `width:${this.w}px;height:${this.h}px`; return; }
    const w = this.win!, o = this.origin(), x = Math.round(o.x + this.x - (w.outerWidth - w.innerWidth) / 2), y = Math.round(o.y + this.y - (w.outerHeight - w.innerHeight)); this.sent.push({ x, y, at: performance.now() }); w.moveTo(x, y);
  }
  /** Moves it, unless you are holding it. Call once a frame. */
  move(x: number, y: number, dt: number) {
    if (this.gone) return; if (this.win?.closed) { this.gone = true; return; }
    if (this.win) {
      const w = this.win, now = performance.now(), o = this.origin(), sx = w.screenX, sy = w.screenY; this.w = w.innerWidth || this.w; this.h = w.innerHeight || this.h;
      this.sent = this.sent.filter((p, i, all) => now - p.at < 450 || i === all.length - 1); // the last one counts for as long as it stands
      const pulled = this.held > 0 && Math.hypot(sx - this.was.x, sy - this.was.y) > 1; this.was = { x: sx, y: sy };
      if (pulled || now - this.born > 700 && this.sent.every(p => Math.hypot(sx - p.x, sy - p.y) > 90)) this.held = 0.7; // it is nowhere near where it was sent
      this.held = Math.max(0, this.held - dt); if (this.held) { this.x = sx - o.x + (w.outerWidth - w.innerWidth) / 2; this.y = sy - o.y + (w.outerHeight - w.innerHeight); this.sent = [{ x: sx, y: sy, at: now }]; return; }
      this.x = x; this.y = y; if (now - (this.sent.at(-1)?.at ?? 0) > 28) { if (Math.abs(w.innerWidth - this.want) > 14) this.fit(); this.place(); } return;
    }
    this.x = x; this.y = y; this.place();
  }
  private fit() { const w = this.win!; w.resizeTo(this.want + w.outerWidth - w.innerWidth, this.want + w.outerHeight - w.innerHeight); }
  size(n: number) { n = Math.round(n); if (this.gone || Math.abs(n - this.want) < 6) return; this.want = n; if (this.win) this.fit(); else this.w = this.h = n; }
  /** Clears the picture and measures it in the pixels of the page, from the corner of the window. */
  begin(): Ctx { const c = this.ctx; c.setTransform(this.canvas.width / this.w, 0, 0, this.canvas.height / this.h, 0, 0); return c; }
  close() { this.gone = true; this.box?.remove(); this.box = null; if (this.win && !this.win.closed) this.win.close(); }
}
