// Every self: a small round figure that keeps its eyes on you and its gun on the clock. Drawn together, so sixty cost the same as one.
import * as THREE from "three";
import { INK } from "../boss.ts";
import { hatOf } from "../draw.ts";
import { GRACE, HZ, ME_R, MID, type Self } from "../sim.ts";
import { HIGH, Many, TAU, join, rim } from "./kit.ts";

const tube = (z: number): [THREE.BufferGeometry, string][] => [[new THREE.CylinderGeometry(5, 5, 18, 12).rotateZ(-Math.PI / 2).translate(18, 0, z), "#fff"], [new THREE.CylinderGeometry(5.5, 5.5, 5, 12).rotateZ(-Math.PI / 2).translate(27, 0, z), INK]];
const body = (detail: number) => join([new THREE.SphereGeometry(14, detail, detail * 0.75 | 0), "#fff"], ...[-5.2, 5.2].map((x): [THREE.BufferGeometry, string] => [new THREE.SphereGeometry(3.1, 8, 6).translate(x, 9.5, 9.2), INK]));
const cone = (r: number, h: number, x: number, y: number, z = 0) => new THREE.ConeGeometry(r, h, 12).translate(x, y, z);
const HATS: Record<number, THREE.BufferGeometry> = {
  1: join([cone(8, 22, 0, 22), "#ff8a3d"], [new THREE.SphereGeometry(4, 10, 8).translate(0, 34, 0), "#fff"]),
  2: join([new THREE.ConeGeometry(7, 13, 12).rotateZ(-Math.PI / 2).translate(-7, 16, 0), "#e06bff"], [new THREE.ConeGeometry(7, 13, 12).rotateZ(Math.PI / 2).translate(7, 16, 0), "#e06bff"]),
  3: join([new THREE.CylinderGeometry(6, 9, 7, 14).translate(0, 15, 0), "#ff8a3d"], [new THREE.BoxGeometry(30, 2, 5).translate(0, 22, 0), "#fff"]),
  4: join([new THREE.TorusGeometry(12, 3, 8, 20).rotateX(-Math.PI / 2).translate(0, 7, 0), "#3f7bff"]),
  9: join([new THREE.CylinderGeometry(10, 9, 7, 16).translate(0, 16, 0), "#ffd45e"], ...[0, 1, 2, 3, 4].map((i): [THREE.BufferGeometry, string] => [cone(3.6, 10, Math.sin(i / 5 * TAU) * 8, 23, Math.cos(i / 5 * TAU) * 8), "#ffd45e"])),
};
/** The body is modelled 14 wide and drawn at the size that can be hit. */
const FIT = ME_R / 14;
export class Army {
  private bodies: Many; private ones: Many; private threes: Many; private hats = new Map<number, Many>(); private shields: Many; private halo: THREE.Mesh; private o = new THREE.Object3D(); private all: Many[];
  constructor(scene: THREE.Scene) {
    const skin = () => rim(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38 }));
    this.bodies = new Many(scene, body(20), skin(), 80, true, true); this.ones = new Many(scene, join(...tube(0)), skin(), 80, true, true); this.threes = new Many(scene, join(...tube(0), ...tube(-9), ...tube(9)), skin(), 80, true, true);
    for (const [k, g] of Object.entries(HATS)) this.hats.set(+k, new Many(scene, g, skin(), 80, false, true));
    this.shields = new Many(scene, new THREE.SphereGeometry(25, 24, 16), new THREE.MeshStandardMaterial({ color: "#7cc4ff", emissive: "#2f8df0", emissiveIntensity: 0.5, transparent: true, opacity: 0.32, roughness: 0.1, depthWrite: false }), 80);
    this.halo = new THREE.Mesh(new THREE.TorusGeometry(19, 1.6, 8, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#fff" })); scene.add(this.halo);
    this.all = [this.bodies, this.ones, this.threes, this.shields, ...this.hats.values()];
  }
  start() { for (const m of this.all) m.start(); this.halo.visible = false; }
  done() { for (const m of this.all) m.done(); }
  add(s: Self, i: number, t: number, at: { x: number; y: number }, color: string, me = false, dx = 0, dy = 0) {
    const now = t * HZ, k = Math.floor(now), last = s.x.length - 1; if (now > last + 0.01 || (s.born ?? 0) > t) return;
    const n = Math.min(last, k + 1), q = now - k, x = s.x[k]! + (s.x[n]! - s.x[k]!) * q + dx, y = s.y[k]! + (s.y[n]! - s.y[k]!) * q + dy, lean = (d: number[]) => Math.max(-0.4, Math.min(0.4, (d[n]! - d[Math.max(0, n - 4)]!) * 0.014)), o = this.o;
    o.scale.setScalar(FIT); o.position.set(x - MID, HIGH + Math.abs(Math.sin(t * 11 + i)) * 2, y - MID); o.rotation.set(lean(s.y), 0, -lean(s.x)); this.bodies.put(o, color);
    if (me) { this.halo.visible = true; this.halo.position.set(x - MID, 5, y - MID); }
    else { const kind = hatOf(s, i), hat = this.hats.get(kind); o.rotation.x -= 0.25; if (kind === 3) o.rotation.y = t * 22; hat?.put(o); }
    o.rotation.set(0, -Math.atan2(at.y - y, at.x - x), 0); (t >= s.triple ? this.threes : this.ones).put(o, color);
    const h = s.shields.find(h => t >= h.up && t < h.broke + GRACE); o.scale.setScalar(1); if (h) { const age = Math.max(0, t - h.broke) / GRACE; if (age === 0 || Math.floor(t * 14) % 2) { o.scale.setScalar(1 + age * 0.4); this.shields.put(o); } }
  }
}
/** The same figure with fewer corners, for a crowd of thousands. */
export const extra = () => body(10);
