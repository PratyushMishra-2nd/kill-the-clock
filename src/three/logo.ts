// The logo as real things standing on the floor, so that it can be torn apart.
import * as THREE from "three";
import type { Bite } from "../bite.ts";
import { SIGN } from "../bite.ts";
import { INK } from "../boss.ts";
import { stamp, type Ctx } from "../draw.ts";
import { TAU } from "./kit.ts";

/** A flat picture stacked until it is thick. The picture stands on its lower edge. */
function thick(w: number, h: number, pics: ((c: Ctx) => void)[], back: string, deep = 9) {
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), size = 512;
  const paint = (f: (c: Ctx) => void, color?: string) => {
    const pic = stamp(size, c => { c.scale(size / w, size / h); f(c); if (color) { c.globalCompositeOperation = "source-in"; c.fillStyle = color; c.fillRect(-w, -h, w * 2, h * 2); } }) as HTMLCanvasElement, t = new THREE.CanvasTexture(pic);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide });
  };
  const fronts = pics.map(f => paint(f)), sides = pics.map(f => paint(f, back)), layers: THREE.Mesh[] = [];
  for (let i = 0; i < deep; i++) { const m = new THREE.Mesh(geo, i === deep - 1 ? fronts[0]! : sides[0]!); m.position.z = (i - deep + 1) * 4.5; m.castShadow = i === 0; layers.push(m); g.add(m); }
  const show = (k: number) => { g.visible = k < pics.length; if (g.visible) layers.forEach((m, i) => { m.material = i === deep - 1 ? fronts[k]! : sides[k]!; }); };
  return { g, show };
}
const LETTERS: [string, number, number][] = [["C", -238, 200], ["l", -138, 110], ["c", 146, 180], ["k", 262, 190]]; // where each stands and how wide its picture is
export class Logo {
  readonly group = new THREE.Group(); private letters: THREE.Group[]; private sign: ReturnType<typeof thick>;
  constructor() {
    this.letters = LETTERS.map(([s, x, w]) => {
      const { g } = thick(w, 270, [c => { c.font = '246px "Lilita One", sans-serif'; c.textAlign = "center"; c.lineJoin = "round"; c.strokeStyle = INK; c.lineWidth = 30; c.strokeText(s, 0, 108); c.fillStyle = "#fff"; c.fillText(s, 0, 108); }], "#ff5d73");
      g.position.set(x, 0, 0); this.group.add(g); return g;
    });
    const plate = (bite: boolean) => (c: Ctx) => {
      c.fillStyle = INK; c.beginPath(); c.roundRect(-128, -44, 256, 88, 44); c.fill(); c.fillStyle = "#ffd45e"; c.beginPath(); c.roundRect(-119, -35, 238, 70, 35); c.fill(); c.fillStyle = INK; c.textAlign = "center"; c.font = '56px "Lilita One", sans-serif'; c.fillText("Play", 0, 19);
      if (bite) { c.globalCompositeOperation = "destination-out"; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(16 + Math.sin(i * 2.2) * 12, -46 + i * 23, 21, 0, 7); c.fill(); } c.fillRect(20, -60, 140, 120); }
    };
    this.sign = thick(270, 100, [plate(false), plate(true)], "#c98a10", 7); this.sign.g.position.set(SIGN.x, 14, SIGN.z); this.sign.g.rotation.x = -0.25; this.group.add(this.sign.g);
  }
  update(t: number, bite: Bite | null, calm: boolean) {
    this.sign.show(bite ? bite.sign : 0); this.sign.g.position.y = 14 + (bite || calm ? 0 : Math.sin(t * 4) * 5);
    this.letters.forEach((g, i) => {
      const x = LETTERS[i]![1], { fall, up, slide } = bite?.letter(i) ?? { fall: 0, up: 0, slide: 0 }, side = i < 2 ? -1 : 1;
      g.position.set(x + side * slide * (70 + i * 9), 4 + up + (calm || bite ? 0 : Math.abs(Math.sin(t * 2 + i * 0.7)) * 5), -slide * 30); g.rotation.set(-fall * TAU / 4 * 0.94, 0, side * -fall * (0.25 + i * 0.12) + (fall ? 0 : side * 0.03));
    });
  }
  dispose() { this.group.traverse(o => { const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; if (m.isMesh) { m.geometry.dispose(); } }); }
}
