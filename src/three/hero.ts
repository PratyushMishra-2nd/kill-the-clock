// One self: a small round figure that keeps its eyes on you and its gun on the clock.
import * as THREE from "three";
import { INK } from "../boss.ts";
import { hatOf } from "../draw.ts";
import { GRACE, HZ, MID, type Self } from "../sim.ts";
import { solid } from "./clock.ts";

const ball = new THREE.SphereGeometry(14, 24, 18), barrel = new THREE.CylinderGeometry(5, 5, 18, 14).rotateZ(-Math.PI / 2).translate(18, 0, 0), eye = new THREE.SphereGeometry(3, 10, 8), bubble = new THREE.SphereGeometry(31, 24, 16);
export const HIGH = 17;
export class Hero {
  readonly group = new THREE.Group();
  private guns = new THREE.Group(); private hat = new THREE.Group(); private shield: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>; private kind = -1;
  constructor(color: string, private me: boolean) {
    const skin = solid(color, 0.35), ink = solid(INK, 0.4);
    this.group.add(new THREE.Mesh(ball, skin), this.guns, this.hat);
    for (const z of [0, -9, 9]) { const b = new THREE.Mesh(barrel, skin), tip = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.4, 4, 14).rotateZ(-Math.PI / 2).translate(26, 0, 0), ink), one = new THREE.Group(); one.add(b, tip); one.position.z = z; this.guns.add(one); }
    for (const x of [-5.2, 5.2]) { const e = new THREE.Mesh(eye, ink); e.position.set(x, 9.5, 9.2); this.group.add(e); }
    if (me) { const halo = new THREE.Mesh(new THREE.TorusGeometry(27, 2, 8, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#fff" })); halo.position.y = -12; this.group.add(halo); }
    this.shield = new THREE.Mesh(bubble, new THREE.MeshStandardMaterial({ color: "#7cc4ff", emissive: "#2f8df0", emissiveIntensity: 0.5, transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false }));
    this.group.traverse(o => { o.castShadow = true; }); this.shield.castShadow = false; this.group.add(this.shield);
  }
  private wear(kind: number) {
    if (kind === this.kind) return; this.kind = kind; this.hat.clear();
    const add = (g: THREE.BufferGeometry, color: string, x: number, y: number, z = 0) => { const m = new THREE.Mesh(g, solid(color, 0.4, kind === 9 ? 0.5 : 0)); m.position.set(x, y, z); m.castShadow = true; this.hat.add(m); return m; };
    if (kind === 1) { add(new THREE.ConeGeometry(8, 22, 16), "#ff8a3d", 0, 22); add(new THREE.SphereGeometry(4, 10, 8), "#fff", 0, 34); }
    if (kind === 2) for (const s of [-1, 1]) add(new THREE.ConeGeometry(7, 13, 12).rotateZ(s * Math.PI / 2), "#e06bff", s * 7, 16);
    if (kind === 3) { add(new THREE.CylinderGeometry(6, 9, 7, 16), "#ff8a3d", 0, 15); add(new THREE.BoxGeometry(30, 2, 5), "#fff", 0, 22).name = "blade"; }
    if (kind === 4) add(new THREE.TorusGeometry(12, 3, 8, 24).rotateX(-Math.PI / 2), "#3f7bff", 0, 7);
    if (kind === 9) { add(new THREE.CylinderGeometry(10, 9, 7, 20, 1, true), "#ffd45e", 0, 16); for (let i = 0; i < 5; i++) add(new THREE.ConeGeometry(3.6, 10, 8), "#ffd45e", Math.sin(i * 1.257) * 9, 23, Math.cos(i * 1.257) * 9); }
    this.hat.rotation.x = -0.25;
  }
  update(s: Self, i: number, t: number, at: { x: number; y: number }, dx = 0, dy = 0) {
    const now = t * HZ, k = Math.floor(now), last = s.x.length - 1; this.group.visible = now <= last + 0.01; if (!this.group.visible) return;
    const n = Math.min(last, k + 1), q = now - k, x = s.x[k]! + (s.x[n]! - s.x[k]!) * q + dx, y = s.y[k]! + (s.y[n]! - s.y[k]!) * q + dy, lean = (d: number[]) => Math.max(-0.4, Math.min(0.4, (d[n]! - d[Math.max(0, n - 4)]!) * 0.014));
    this.group.position.set(x - MID, HIGH + Math.abs(Math.sin(t * 11 + i)) * 2, y - MID); this.group.rotation.set(lean(s.y), 0, -lean(s.x));
    this.guns.rotation.y = -Math.atan2(at.y - y, at.x - x); const triple = t >= s.triple; this.guns.children[1]!.visible = this.guns.children[2]!.visible = triple;
    this.wear(this.me ? 0 : hatOf(s, i)); const blade = this.hat.getObjectByName("blade"); if (blade) blade.rotation.y = t * 22;
    const h = s.shields.find(h => t >= h.up && t < h.broke + GRACE); this.shield.visible = !!h;
    if (h) { const age = Math.max(0, t - h.broke); this.shield.material.opacity = 0.35 * (1 - age / GRACE); this.shield.scale.setScalar(1 + age * 0.5); }
  }
}
