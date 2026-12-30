// The clock as a solid toy, made of pieces so that it can really break.
import * as THREE from "three";
import { INK, type Look } from "../boss.ts";
import { BOSS_R, LOOP } from "../sim.ts";

const PIECES = 10, SEGMENTS = 48, TAU = Math.PI * 2;
export const solid = (color: string, rough = 0.45, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
interface Piece { o: THREE.Object3D; home: THREE.Vector3; turn: THREE.Euler; v: THREE.Vector3; spin: THREE.Vector3; out: THREE.Vector3 }
export class Clock {
  readonly group = new THREE.Group();
  private pieces: Piece[] = []; private ring: THREE.InstancedMesh; private hand = new THREE.Group(); private brows: THREE.Mesh[] = []; private frown: THREE.Mesh; private gasp: THREE.Mesh; private hammer: THREE.Mesh; private face: THREE.MeshStandardMaterial; private blown = -1;
  constructor(look: Look) {
    const body = solid(look.body, 0.25, 0.15), ink = solid(INK, 0.5), dark = solid(look.ink, 0.4), rim = solid(look.body, 0.3, 0.25), edge = solid(INK, 0.5); this.face = solid(look.face, 0.6); body.side = this.face.side = THREE.DoubleSide;
    const put = (o: THREE.Object3D, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); o.traverse(m => { m.castShadow = true; m.receiveShadow = true; }); this.group.add(o); this.pieces.push({ o, home: o.position.clone(), turn: o.rotation.clone(), v: new THREE.Vector3(), spin: new THREE.Vector3(), out: new THREE.Vector3(x, 0, z).normalize() }); return o; };
    for (let i = 0; i < PIECES; i++) {
      const a = i / PIECES * TAU, w = TAU / PIECES, g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(BOSS_R - 2, BOSS_R - 14, 46, 6, 1, false, a, w), body));
      const top = new THREE.Mesh(new THREE.CylinderGeometry(62, 62, 5, 6, 1, false, a, w), this.face); top.position.y = 23; g.add(top);
      g.add(new THREE.Mesh(new THREE.TorusGeometry(70, 10, 10, 7, w).rotateZ(a - Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 20, 0), rim), new THREE.Mesh(new THREE.CylinderGeometry(65, 65, 4, 6, 1, false, a, w).translate(0, 22, 0), edge));
      put(g); this.pieces.at(-1)!.out.set(Math.sin(a + w / 2), 0, Math.cos(a + w / 2));
    }
    this.ring = new THREE.InstancedMesh(new THREE.BoxGeometry(7.4, 8, 10), new THREE.MeshStandardMaterial({ roughness: 0.4 }), SEGMENTS);
    const m = new THREE.Matrix4(); for (let i = 0; i < SEGMENTS; i++) { const a = (i + 0.5) / SEGMENTS * TAU; m.makeRotationY(-a).setPosition(Math.sin(a) * 70, 32, -Math.cos(a) * 70); this.ring.setMatrixAt(i, m); this.ring.setColorAt(i, new THREE.Color("#fff")); }
    this.group.add(this.ring);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, t = new THREE.Mesh(new THREE.BoxGeometry(3.5, 3, 8), dark); t.rotation.y = -a; put(t, Math.sin(a) * 54, 26, -Math.cos(a) * 54); }
    for (const s of [-1, 1]) {
      const eye = new THREE.Group(), ball = new THREE.Mesh(new THREE.SphereGeometry(10.5, 20, 14), dark), glint = new THREE.Mesh(new THREE.SphereGeometry(3.4, 10, 8), new THREE.MeshBasicMaterial({ color: "#fff" })); glint.position.set(2.5, 8.5, -3); eye.add(ball, glint); put(eye, s * 20, 27, -8);
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(4, 22, 4, 10).rotateZ(Math.PI / 2), dark); put(brow, s * 21, 34, -24); this.brows.push(brow);
      const bell = new THREE.Group(); bell.add(new THREE.Mesh(new THREE.SphereGeometry(27, 26, 14, 0, TAU, 0, Math.PI / 2), solid(look.body, 0.18, 0.55))); const knob = new THREE.Mesh(new THREE.SphereGeometry(6, 12, 10), ink); knob.position.y = 28; bell.add(knob); bell.rotation.set(-0.5, 0, s * -0.45); put(bell, s * 50, 6, -72);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(8, 26, 4, 12), ink); leg.rotation.set(1.1, 0, s * -0.5); put(leg, s * 48, -16, 70);
    }
    this.frown = new THREE.Mesh(new THREE.TorusGeometry(15, 3, 8, 16, Math.PI * 0.75).rotateZ(Math.PI * 0.125).rotateX(-Math.PI / 2), dark); put(this.frown, 0, 27, 40);
    this.gasp = new THREE.Mesh(new THREE.TorusGeometry(9, 3.2, 8, 20).rotateX(-Math.PI / 2), dark); put(this.gasp, 0, 27, 32);
    const pointer = new THREE.Mesh(new THREE.BoxGeometry(5, 4, 44), solid("#c58a5a", 0.4, 0.3)); pointer.position.z = -22; this.hand.add(pointer); put(this.hand, 0, 28, 0);
    this.hammer = new THREE.Mesh(new THREE.CapsuleGeometry(5, 16, 4, 10).rotateZ(Math.PI / 2), ink); put(this.hammer, 0, 20, -92);
    this.group.rotation.x = 0.3; this.group.position.y = 42;
  }
  /** `army` is the share of health past selves are about to remove. */
  update(dt: number, s: { x: number; z: number; t: number; hp: number; army: number; hurt: number; beat: number; crack: number; gone: boolean; scream: number }) {
    if (s.gone) {
      if (this.blown < 0) { this.blown = 0; this.ring.visible = false; for (const p of this.pieces) { p.v.copy(p.out).multiplyScalar(160 + Math.random() * 330).add(new THREE.Vector3(Math.random() * 160 - 80, 280 + Math.random() * 380, Math.random() * 160 - 80)); p.spin.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7); } }
      this.blown += dt;
      for (const p of this.pieces) {
        p.v.y -= 900 * dt; p.o.position.addScaledVector(p.v, dt); p.o.rotation.x += p.spin.x * dt; p.o.rotation.y += p.spin.y * dt; p.o.rotation.z += p.spin.z * dt;
        if (p.o.position.y < -26 && Math.hypot(p.o.position.x, p.o.position.z) < 380) { p.o.position.y = -26; p.v.y *= -0.45; p.v.x *= 0.8; p.v.z *= 0.8; p.spin.multiplyScalar(0.6); }
      }
      return;
    }
    if (this.blown >= 0) { this.blown = -1; this.ring.visible = true; for (const p of this.pieces) p.o.rotation.copy(p.turn); }
    const worried = s.hp < 0.35, gap = (1 - s.hp) * 3 + s.crack * 12, shiver = s.hurt * 4 + s.scream * 9;
    for (const [i, p] of this.pieces.entries()) p.o.position.copy(p.home).addScaledVector(p.out, i < PIECES ? gap * (0.5 + (i * 0.618) % 1) : 0);
    this.group.position.set(s.x + Math.sin(s.t * 91) * shiver, 42 + s.scream * 26, s.z + Math.cos(s.t * 77) * shiver); this.group.scale.setScalar(1 + s.beat * 0.05 - s.hurt * 0.03 + s.scream * 0.18);
    this.hand.rotation.y = -s.t / LOOP * TAU; this.hammer.position.x = Math.sin(s.t * 60) * (3 + s.beat * 9 + s.scream * 14);
    this.brows.forEach((b, i) => { b.rotation.y = (i ? 1 : -1) * (worried ? -0.35 : 0.42); }); this.frown.visible = !worried; this.gasp.visible = worried; this.gasp.scale.setScalar(1 + s.scream * 0.9);
    this.face.emissive.set("#fff"); this.face.emissiveIntensity = s.hurt * 0.25;
    const c = new THREE.Color();
    for (let i = 0; i < SEGMENTS; i++) { const k = (i + 0.5) / SEGMENTS; this.ring.setColorAt(i, c.set(k > s.hp ? "#3a2a4c" : k > s.hp - s.army ? "#ffffff" : worried ? "#ff4a2e" : "#ff9d1e")); }
    this.ring.instanceColor!.needsUpdate = true;
  }
}
