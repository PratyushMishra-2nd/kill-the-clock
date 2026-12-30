// The clocks as solid toys, made of pieces so that they can really break, and come back together.
import * as THREE from "three";
import { INK, LOOKS, type Look } from "../boss.ts";
import { BOSS_R, LOOP } from "../sim.ts";
import { TAU, ease, plate, solid } from "./kit.ts";

const PIECES = 10, SEGMENTS = 48, HOP = 130;
/** The clock you become. */
export const YOU = 7;
const MINE: Look = { arena: "#0f1030", line: "#2a2c66", back: "#070818", body: "#ffc93d", face: "#ffffff", ink: INK };
interface Piece { o: THREE.Object3D; home: THREE.Vector3; turn: THREE.Quaternion; v: THREE.Vector3; spin: THREE.Vector3; out: THREE.Vector3; from: THREE.Vector3; was: THREE.Quaternion }
export interface Pose { x: number; z: number; t: number; hp: number; army?: number; hurt?: number; beat?: number; crack?: number; gone?: boolean; scream?: number; stand?: number; size?: number; aim?: number; mend?: number; eyes?: { x: number; z: number }; /** extra height */ up?: number; /** how wide the big mouth is open, 0 to 1 */ maw?: number; /** wide and flat above 0, tall and thin below */ squash?: number; /** loose parts fly off towards (x, height, z), as measured from the clock, `k` of the way */ torn?: { x: number; y: number; z: number; k: number } }
export class Clock {
  readonly group = new THREE.Group();
  private pieces: Piece[] = []; private ring: THREE.InstancedMesh; private hand = new THREE.Group(); private brows: THREE.Object3D[] = []; private eyes: THREE.Object3D[] = []; private calmMouth: THREE.Object3D[] = []; private gasps: THREE.Object3D[] = []; private moving: ((t: number, beat: number, scream: number) => void)[] = [];
  private was = false; private face: THREE.MeshStandardMaterial; private blown = -1; private readonly look: Look; private readout?: (left: number) => void; private maw = new THREE.Group();
  constructor(private readonly index: number, ghost = false) {
    const i = index === 6 ? 5 : index, look = this.look = index === YOU ? MINE : LOOKS[index]!, body = solid(look.body, 0.28, 0.2), ink = solid(INK, 0.5), dark = solid(look.ink, 0.4), wood = (c: string) => solid(c, 0.7), gold = solid("#ffcf4a", 0.22, 0.5);
    this.face = solid(look.face, i === 2 || i === 5 ? 1 : 0.6); if (i === 2 || i === 5) this.face.envMapIntensity = 0.2; body.side = this.face.side = THREE.DoubleSide;
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => new THREE.Mesh(g, m), ball = (r: number, m: THREE.Material) => mesh(new THREE.SphereGeometry(r, 20, 14), m), bar = (w: number, h: number, d: number, m: THREE.Material) => mesh(new THREE.BoxGeometry(w, h, d), m), pill = (r: number, l: number, m: THREE.Material) => mesh(new THREE.CapsuleGeometry(r, l, 4, 10).rotateZ(Math.PI / 2), m);
    const put = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0): T => { o.position.set(x, y, z); this.group.add(o); this.pieces.push({ o, home: o.position.clone(), turn: o.quaternion.clone(), v: new THREE.Vector3(), spin: new THREE.Vector3(), out: new THREE.Vector3(x, 0, z).normalize(), from: new THREE.Vector3(), was: new THREE.Quaternion() }); return o; };
    for (let j = 0; j < PIECES; j++) {
      const a = j / PIECES * TAU, w = TAU / PIECES, g = new THREE.Group();
      g.add(mesh(new THREE.CylinderGeometry(BOSS_R - 2, BOSS_R - 14, 46, 6, 1, false, a, w), body), mesh(new THREE.CylinderGeometry(63, 63, 5, 6, 1, false, a, w).translate(0, 28.5, 0), this.face), mesh(new THREE.TorusGeometry(70, 10, 10, 7, w).rotateZ(a - Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 20, 0), body), mesh(new THREE.CylinderGeometry(76.5, 76.5, 5, 6, 1, false, a, w).translate(0, 27.5, 0), ink));
      put(g); this.pieces.at(-1)!.out.set(Math.sin(a + w / 2), 0, Math.cos(a + w / 2));
    }
    this.ring = new THREE.InstancedMesh(new THREE.BoxGeometry(7.4, 8, 10), new THREE.MeshStandardMaterial({ roughness: 0.4 }), SEGMENTS);
    const m = new THREE.Matrix4(); for (let j = 0; j < SEGMENTS; j++) { const a = (j + 0.5) / SEGMENTS * TAU; m.makeRotationY(-a).setPosition(Math.sin(a) * 70, 32, -Math.cos(a) * 70); this.ring.setMatrixAt(j, m); this.ring.setColorAt(j, new THREE.Color("#fff")); }
    this.group.add(this.ring);
    if (i !== 2) for (let j = 0; j < 12; j++) { const a = j / 12 * TAU, t = bar(3.5, 3, 8, dark); t.rotation.y = -a; put(t, Math.sin(a) * 54, 31.5, -Math.cos(a) * 54); }

    // The face.
    const red = new THREE.MeshStandardMaterial({ color: "#ff4d6d", emissive: "#ff2d55", emissiveIntensity: 1.1, roughness: 0.3 }), white = new THREE.MeshBasicMaterial({ color: "#fff" }), pale = solid("#ffffff", 0.7), brow = i === 4 ? pale : dark;
    for (const s of [-1, 1]) {
      const eye = new THREE.Group();
      if (i === 2) eye.add(bar(19, 8, 19, new THREE.MeshStandardMaterial({ color: look.ink, emissive: look.ink, emissiveIntensity: 0.6 })));
      else { const g = ball(3.4, white); g.position.set(2.5, 8.5, -3); eye.add(ball(10.5, i === 5 ? red : dark), g); }
      this.eyes.push(put(eye, s * 20, 32, -8));
      if (i !== YOU && i !== 2) this.brows.push(put(pill(i === 4 ? 5.5 : 4, 22, brow), s * 21, 38, -24));
      if (i === 3 || i === 4) { // moustache
        const g = new THREE.Group(), hair = i === 4 ? pale : dark; for (let j = 0; j < 5; j++) { const b = ball(7.5 - j * 1.05, hair); b.position.set(s * (5 + j * 6.5), 0, j * j * 0.8 - (j > 2 ? 2 : 0)); g.add(b); } put(g, 0, 34, 15);
      }
    }
    if (i === 2) {
      const lit = new THREE.MeshStandardMaterial({ color: look.ink, emissive: look.ink, emissiveIntensity: 0.6 });
      this.calmMouth.push(put(bar(44, 7, 7, lit), 0, 32, 26), put(bar(8, 7, 8, lit), -25, 32, 33), put(bar(8, 7, 8, lit), 25, 32, 33)); this.gasps.push(put(bar(18, 7, 18, lit), 0, 32, 26));
      const k = document.createElement("canvas"); k.width = 128; k.height = 48; const c = k.getContext("2d")!, tex = new THREE.CanvasTexture(k); tex.colorSpace = THREE.SRGBColorSpace; let seen = -1;
      put(mesh(new THREE.PlaneGeometry(64, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true })), 0, 32, -38);
      this.readout = left => { const n = Math.round(left * 10); if (n === seen) return; seen = n; c.clearRect(0, 0, 128, 48); c.fillStyle = look.ink; c.font = '42px "Lilita One", sans-serif'; c.textAlign = "center"; c.fillText((n / 10).toFixed(1), 64, 40); tex.needsUpdate = true; };
    } else if (i !== YOU) {
      this.calmMouth.push(put(mesh(new THREE.TorusGeometry(15, 3, 8, 16, Math.PI * 0.75).rotateZ(Math.PI * 0.125).rotateX(-Math.PI / 2), dark), 0, 32, i > 2 && i < 5 ? 44 : 40)); this.gasps.push(put(mesh(new THREE.TorusGeometry(9, 3.2, 8, 20).rotateX(-Math.PI / 2), dark), 0, 32, i > 2 && i < 5 ? 40 : 32));
    }
    const pointer = i === YOU ? bar(8, 5, 34, new THREE.MeshStandardMaterial({ color: "#ff5d73", emissive: "#ff2d55", emissiveIntensity: 0.6 })) : bar(5, 4, 44, solid(i === 5 ? "#8f73ea" : "#c58a5a", 0.4, 0.3)); pointer.position.z = i === YOU ? -42 : -22; if (i !== 2) { this.hand.add(pointer); put(this.hand, 0, 34, 0); }

    // The big mouth, for eating things.
    this.maw.add(mesh(new THREE.CylinderGeometry(33, 33, 3, 32), solid("#2a0618", 0.9)), mesh(new THREE.TorusGeometry(33, 4, 8, 32).rotateX(-Math.PI / 2), dark)); const tongue = mesh(new THREE.SphereGeometry(17, 16, 10).scale(1, 0.35, 0.7), solid("#ff5d73", 0.5)); tongue.position.set(0, 2, 15); this.maw.add(tongue);
    for (let j = 0; j < 10; j++) { const s = j < 5 ? -1 : 1, x = (j % 5 - 2) * 11, tooth = mesh(new THREE.ConeGeometry(5.5, 13, 4).rotateX(s * -Math.PI / 2), white); tooth.position.set(x, 4, s * Math.sqrt(33 * 33 - x * x) - s * 6); this.maw.add(tooth); }
    put(this.maw, 0, 34, 14); this.maw.visible = false;

    // What makes each one itself.
    const legs = (c: THREE.Material) => { for (const s of [-1, 1]) { const leg = mesh(new THREE.CapsuleGeometry(8, 26, 4, 12), c); leg.rotation.set(1.1, 0, s * -0.5); put(leg, s * 48, -16, 70); } };
    if (i === 0) {
      legs(ink);
      for (const s of [-1, 1]) { const bell = new THREE.Group(), knob = ball(6, ink); knob.position.y = 28; bell.add(mesh(new THREE.SphereGeometry(27, 26, 14, 0, TAU, 0, Math.PI / 2), solid(look.body, 0.18, 0.55)), knob); bell.rotation.set(-0.5, 0, s * -0.45); put(bell, s * 50, 6, -72); }
      const hammer = put(pill(5, 16, ink), 0, 20, -92); this.moving.push((t, beat, scream) => { hammer.position.x = Math.sin(t * 60) * (3 + beat * 9 + scream * 14); });
    }
    if (i === 1) {
      put(mesh(plate([-68, -40, 68, -40, 84, 70, 50, 94, -50, 94, -84, 70], 34, 6), wood("#7a4420"))); put(mesh(plate([-104, -38, 0, -126, 104, -38, 84, -22, 0, -92, -84, -22], 48, 26), wood("#a65a28")));
      const beak = mesh(new THREE.ConeGeometry(9, 24, 14), solid("#ff8a3d", 0.4)); beak.rotation.x = 0.5; put(beak, 0, 40, 10);
      for (const s of [-1, 1]) { const cone = put(mesh(new THREE.SphereGeometry(10, 12, 10).scale(1, 1, 1.7), wood("#5e3115")), s * 34, -10, 118); this.moving.push(t => { cone.position.z = 118 + Math.sin(t * 2 + s) * 9; }); }
    }
    if (i === 2) {
      const box = new THREE.Shape(); box.absarc(-72, -62, 22, Math.PI, 1.5 * Math.PI); box.absarc(72, -62, 22, 1.5 * Math.PI, TAU); box.absarc(72, 62, 22, 0, 0.5 * Math.PI); box.absarc(-72, 62, 22, 0.5 * Math.PI, Math.PI);
      put(mesh(new THREE.ExtrudeGeometry(box, { depth: 34, bevelSize: 5, bevelThickness: 5, bevelSegments: 4 }).rotateX(Math.PI / 2).translate(0, 12, 0), solid("#2b6cb0", 0.35, 0.3)));
      for (const s of [-1, 1]) { const rod = mesh(new THREE.CylinderGeometry(3, 3, 34, 10).rotateX(Math.PI / 2), ink); rod.rotation.y = s * -0.45; put(rod, s * 58, 6, -100); const tip = put(ball(9, new THREE.MeshStandardMaterial({ color: look.ink, emissive: look.ink, emissiveIntensity: 0.8 })), s * 66, 6, -118); this.moving.push((_t, beat, scream) => tip.scale.setScalar(1 + beat * 0.5 + scream)); for (const z of [-1, 1]) put(ball(5, ink), s * 78, 16, z * 68); }
    }
    if (i === 3) {
      legs(ink); const black = solid("#2b1a26", 0.35); put(mesh(new THREE.CylinderGeometry(58, 58, 9, 32).rotateX(Math.PI / 2), black), 0, 6, -82); put(mesh(new THREE.CylinderGeometry(38, 33, 56, 32).rotateX(Math.PI / 2), black), 0, 6, -114); put(mesh(new THREE.CylinderGeometry(35.5, 35.5, 11, 32).rotateX(Math.PI / 2), solid("#e04a63", 0.5)), 0, 6, -93);
      put(mesh(new THREE.TorusGeometry(15, 2.4, 8, 28).rotateX(-Math.PI / 2), gold), 20, 39, -8); const chain = mesh(new THREE.CylinderGeometry(1.4, 1.4, 34, 6).rotateX(Math.PI / 2), gold); chain.rotation.y = -0.4; put(chain, 40, 37, 18);
    }
    if (i === 4) {
      put(mesh(plate([-88, 92, -88, -62, -46, -82, 0, -120, 46, -82, 88, -62, 88, 92], 40, 6), wood("#80502a"))); for (const s of [-1, 1]) put(ball(9, gold), s * 88, 14, -66);
      const p = new THREE.Group(), rod = mesh(new THREE.CylinderGeometry(3, 3, 44, 8).rotateX(Math.PI / 2), gold), bob = mesh(new THREE.CylinderGeometry(17, 17, 9, 24), gold); rod.position.z = 22; bob.position.z = 50; p.add(rod, bob); put(p, 0, 0, 88); this.moving.push(t => { p.rotation.y = Math.sin(t * 1.1) * 0.6; });
    }
    if (i === 5 || i === YOU) {
      put(mesh(plate([-56, -58, -74, -116, -36, -90, 0, -130, 36, -90, 74, -116, 56, -58], 26, 22), gold)); for (const [x, z] of [[-74, -116], [0, -130], [74, -116]]) put(ball(8, i === 5 ? red : solid("#5ce1e6", 0.2)), x, 16, z);
      if (i === 5) { const halo = put(new THREE.Group(), 0, 4, 0); for (let j = 0; j < 12; j++) { const b = ball(6, new THREE.MeshStandardMaterial({ color: "#8a63ff", emissive: "#6d3fff", emissiveIntensity: 0.9 })), a = j / 12 * TAU; b.position.set(Math.cos(a) * 94, 0, Math.sin(a) * 94); halo.add(b); } this.moving.push(t => { halo.rotation.y = -t * 0.4; }); }
      else legs(ink);
    }
    this.group.traverse(o => {
      const x = o as THREE.Mesh; if (!x.isMesh) return; x.castShadow = !ghost; x.receiveShadow = !ghost;
      if (ghost) { const g = (x.material as THREE.Material).clone(); g.transparent = true; g.opacity = 0.34; g.depthWrite = false; x.material = g; }
    });
    if (ghost) this.ring.visible = false;
  }
  get broken() { return this.blown >= 0; }
  private burst() {
    this.blown = 0; this.ring.visible = false;
    for (const p of this.pieces) { p.v.copy(p.out).multiplyScalar(160 + Math.random() * 330).add(new THREE.Vector3(Math.random() * 160 - 80, 280 + Math.random() * 380, Math.random() * 160 - 80)); p.spin.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7); }
  }
  update(dt: number, s: Pose) {
    const { t, hp, hurt = 0, beat = 0, scream = 0, stand = 0, size = 1, crack = 0, up = 0, maw = 0, squash = 0 } = s, g = this.group;
    if (s.gone && s.mend === undefined) {
      if (this.blown < 0) this.burst();
      this.blown += dt;
      for (const p of this.pieces) {
        p.v.y -= 900 * dt; p.o.position.addScaledVector(p.v, dt); p.o.rotation.x += p.spin.x * dt; p.o.rotation.y += p.spin.y * dt; p.o.rotation.z += p.spin.z * dt;
        if (p.o.position.y < -26 && Math.hypot(p.o.position.x, p.o.position.z) < 380) { p.o.position.y = -26; p.v.y *= -0.45; p.v.x *= 0.8; p.v.z *= 0.8; p.spin.multiplyScalar(0.6); }
        p.from.copy(p.o.position); p.was.copy(p.o.quaternion);
      }
      return;
    }
    if (this.blown >= 0 && s.mend !== undefined && s.mend < 1) { // time runs backwards: every piece finds its place
      this.pieces.forEach((p, i) => { const k = ease(s.mend! * 1.5 - (i * 0.618 % 1) * 0.5); p.o.position.lerpVectors(p.from, p.home, k); p.o.position.y += Math.sin(k * Math.PI) * 120; p.o.quaternion.slerpQuaternions(p.was, p.turn, k); }); return;
    }
    if (this.blown >= 0) { this.blown = -1; this.ring.visible = true; for (const p of this.pieces) p.o.quaternion.copy(p.turn); }
    const worried = hp < 0.35, gap = (1 - hp) * 3 + crack * 12, shiver = hurt * 4 + scream * 9;
    this.pieces.forEach((p, i) => p.o.position.copy(p.home).addScaledVector(p.out, i < PIECES ? gap * (0.5 + (i * 0.618) % 1) : 0));
    if (s.torn) { const { x, y, z, k } = s.torn; this.pieces.forEach((p, i) => { const q = i < PIECES ? ease(k * 1.3 - 0.3) * 0.12 * (1 + (i * 0.618) % 1) : ease(k * 1.9 - (i * 0.618 % 1) * 0.9), go = q * q; p.o.position.x += (x - p.home.x) * go; p.o.position.z += (z - p.home.z) * go; p.o.position.y += (y - p.home.y) * go; p.o.quaternion.copy(p.turn); if (i >= PIECES) { p.o.rotation.y += q * 9; p.o.scale.setScalar(Math.max(0.02, 1 - go * 0.96)); } }); } else if (this.was) for (const p of this.pieces) { p.o.scale.setScalar(1); p.o.quaternion.copy(p.turn); }
    this.was = !!s.torn;
    g.position.set(s.x + Math.sin(t * 91) * shiver, 42 * size + scream * 26 + stand * 62 + Math.sin(Math.min(1, stand) * Math.PI) * HOP + up, s.z + Math.cos(t * 77) * shiver); g.scale.setScalar(size * (1 + beat * 0.05 - hurt * 0.03 + scream * 0.18)); if (squash) g.scale.multiply(new THREE.Vector3(1 + squash, 1, 1 - squash)); g.rotation.x = 0.3 + stand * 0.72;
    this.hand.rotation.y = s.aim ?? -t / LOOP * TAU; for (const f of this.moving) f(t, beat, scream); this.readout?.(Math.max(0, LOOP - t));
    // It watches you.
    const ex = s.eyes ? s.eyes.x - s.x : 0, ez = s.eyes ? s.eyes.z - s.z : 0, far = Math.max(60, Math.hypot(ex, ez)); this.eyes.forEach((e, i) => { e.position.x = (i ? 20 : -20) + ex / far * 4.5; e.position.z = -8 + ez / far * 4.5; const blink = t % 3.7 > 3.55 ? 0.15 : 1; e.scale.set(1 + scream * 0.3, 1, blink * (1 + scream * 0.3)); });
    this.brows.forEach((b, i) => { b.rotation.y = (i ? 1 : -1) * (worried ? -0.35 : 0.42); }); for (const m of this.calmMouth) m.visible = !worried && !scream; for (const m of this.gasps) { m.visible = (worried || !!scream) && !(s.torn && s.torn.k > 0.5); m.scale.setScalar(1 + scream * 0.9); } this.maw.visible = maw > 0.02; this.maw.scale.setScalar(Math.max(0.02, maw)); if (maw > 0.02) for (const m of [...this.calmMouth, ...this.gasps]) m.visible = false;
    this.face.emissive.set("#fff"); this.face.emissiveIntensity = hurt * 0.25;
    const c = new THREE.Color(), full = new THREE.Color(this.look.body).lerp(new THREE.Color("#ffffff"), 0.08).getStyle();
    for (let i = 0; i < SEGMENTS; i++) { const k = (i + 0.5) / SEGMENTS; this.ring.setColorAt(i, c.set(k > hp ? "#2f2140" : k > hp - (s.army ?? 0) ? "#ffffff" : worried ? "#ff4a2e" : full)); }
    this.ring.instanceColor!.needsUpdate = true;
  }
}
