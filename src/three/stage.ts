// Draws the fight in 3D. The rules stay flat: arena (x, y) is floor (x, z), and nothing here changes the fight.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { INK, LOOKS } from "../boss.ts";
import { floor, hue, orb, stamp, type Ctx, type Scene as Look } from "../draw.ts";
import { DROP_TIME, HZ, LOOP, MID, SHOT_SPEED, SIZE, place, type Bullet, type Fight } from "../sim.ts";
import { SLAM, type Wall } from "../wall.ts";
import { Clock, solid } from "./clock.ts";
import { HIGH, Hero } from "./hero.ts";

const ease = (k: number) => k * k * (3 - 2 * k), MANY = 9000, PEGS = 120, BEAT = 0.5;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Paints a ball so that every side looks like the flat bullet: bright heart, colour, dark edge. */
function matcap(heart: string, color: string) {
  const t = new THREE.CanvasTexture(stamp(128, c => { const g = c.createRadialGradient(0, 0, 4, 0, 0, 64); g.addColorStop(0, heart); g.addColorStop(0.36, heart); g.addColorStop(0.46, color); g.addColorStop(0.72, color); g.addColorStop(0.8, INK); c.fillStyle = INK; c.fillRect(-64, -64, 128, 128); c.fillStyle = g; c.fillRect(-64, -64, 128, 128); }) as HTMLCanvasElement);
  t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshMatcapMaterial({ matcap: t });
}
/** Many copies of one shape. Call `start`, `add` for each, then `done`. */
class Many {
  readonly mesh: THREE.InstancedMesh; private n = 0; private m: Float32Array; private color = new THREE.Color();
  constructor(scene: THREE.Scene, g: THREE.BufferGeometry, mat: THREE.Material, max: number, private tinted = false, shadow = false) {
    this.mesh = new THREE.InstancedMesh(g, mat, max); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.m = this.mesh.instanceMatrix.array as Float32Array; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (tinted) this.mesh.setColorAt(0, this.color); scene.add(this.mesh);
  }
  start() { this.n = 0; }
  /** `turn` spins it on the floor. */
  add(x: number, y: number, z: number, s = 1, turn = 0, color?: string) {
    if (this.n >= this.mesh.instanceMatrix.count) return; const m = this.m, k = this.n * 16, co = Math.cos(turn) * s, si = Math.sin(turn) * s;
    m[k] = co; m[k + 1] = 0; m[k + 2] = -si; m[k + 4] = 0; m[k + 5] = s; m[k + 6] = 0; m[k + 8] = si; m[k + 9] = 0; m[k + 10] = co; m[k + 12] = x; m[k + 13] = y; m[k + 14] = z; m[k + 15] = 1;
    if (color && this.tinted) this.mesh.setColorAt(this.n, this.color.set(color)); this.n++;
  }
  done() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; if (this.tinted) this.mesh.instanceColor!.needsUpdate = true; }
}
export interface Frame { look: Look; dt: number; mode: string; clock: number; wall: Wall | null }

export class Stage {
  private renderer: THREE.WebGLRenderer; private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(34, 1, 10, 6000);
  private base = { from: V(0, 1500, 800), to: V(0, 0, 15) }; private from = V(0, 1500, 800); private to = V(0, 0, 15); private wide = 1;
  /** where each piece of the giant was last, and how long ago it burst */
  private last = new Float32Array(MANY * 3); private many = 0; private splash = -1;
  private clock?: Clock; private index = -1; private set = new THREE.Group(); private gears: THREE.Object3D[] = []; private heroes: Hero[] = []; private me: Hero; private bolts: THREE.LineSegments; private warn: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>; private coins: THREE.Mesh[] = []; private drops: Many; private glow: THREE.PointLight;
  private bullets: Many; private struck: Many; private red: Many; private gold: Many; private shots: Many; private rockets: Many; private bits: Many; private strips: Many; private pegs: Many; private trail: Many;
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    const r = this.renderer, el = r.domElement; el.style.cssText = "position:fixed;inset:0;z-index:-1"; el.setAttribute("aria-hidden", "true"); document.body.style.isolation = "isolate"; document.body.prepend(el); // or the page colour would cover it
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping;
    const room = new THREE.PMREMGenerator(r); this.scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.38;
    const sun = new THREE.DirectionalLight("#fff2dc", 1.9); sun.position.set(-380, 900, 260); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 1.5; Object.assign(sun.shadow.camera, { left: -580, right: 580, top: 580, bottom: -580, near: 100, far: 2200 });
    this.glow = new THREE.PointLight("#ffb74a", 0, 1400, 0.6); this.glow.position.set(0, 160, 0);
    this.scene.add(sun, this.glow, this.set);
    const small = new THREE.SphereGeometry(5.6, 12, 8), s = this.scene;
    this.bullets = new Many(s, new THREE.SphereGeometry(1, 20, 14), matcap("#fff1e8", "#ff5d73"), 1200, false, true); this.struck = new Many(s, new THREE.SphereGeometry(1, 20, 14), matcap("#ff5d73", "#ffffff"), 4);
    this.red = new Many(s, small, matcap("#fff1e8", "#ff5d73"), MANY); this.gold = new Many(s, small, matcap("#ffffff", "#ffc93d"), MANY);
    this.shots = new Many(s, new THREE.CapsuleGeometry(3.4, 12, 3, 8).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial(), 1500, true); this.rockets = new Many(s, new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial(), 120, true);
    this.bits = new Many(s, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial(), 500, true); this.strips = new Many(s, new THREE.BoxGeometry(2, 0.3, 0.8), new THREE.MeshStandardMaterial({ roughness: 0.5 }), 500, true, true);
    this.pegs = new Many(s, new THREE.BoxGeometry(17, 9, 8), new THREE.MeshStandardMaterial({ roughness: 0.4 }), PEGS, true, true); this.trail = new Many(s, new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.28, depthWrite: false }), 400, true);
    this.drops = new Many(s, new THREE.CylinderGeometry(18, 18, 7, 24), new THREE.MeshStandardMaterial({ roughness: 0.3 }), 6, true, true);
    this.warn = new THREE.Mesh(new THREE.TorusGeometry(100, 4, 8, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ff5d73", transparent: true })); s.add(this.warn);
    this.bolts = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(MANY * 6), 3)), new THREE.LineBasicMaterial({ color: "#fff" })); this.bolts.frustumCulled = false; s.add(this.bolts);
    this.me = new Hero("#ffffff", true); s.add(this.me.group);
  }
  show(on: boolean) { this.renderer.domElement.style.display = on ? "block" : "none"; }
  resize(w: number, h: number) {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); this.renderer.setSize(w, h); const c = this.camera; c.aspect = w / h; c.updateProjectionMatrix(); this.wide = Math.max(1, 1.15 / c.aspect);
    // As close as it can be with the whole arena in view.
    const dir = V(0, 0.9, 0.44).normalize(), corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => V(x! * 412, 0, z! * 412));
    for (let d = 700; d < 5000; d += 20) { c.position.copy(this.base.to).addScaledVector(dir, d); c.lookAt(this.base.to); c.updateMatrixWorld(); if (corners.every(p => { const q = p.clone().project(c); return Math.abs(q.x) < 0.98 && Math.abs(q.y) < 0.97; })) break; }
    this.base.from.copy(c.position); this.from.copy(c.position); this.to.copy(this.base.to);
  }
  /** The arena point under a point on the screen. */
  pick(px: number, py: number): { x: number; y: number } {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2), this.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -HIGH), V(0, 0, 0)); return hit ? { x: hit.x + MID, y: hit.z + MID } : { x: MID, y: 0 };
  }
  /** Where an arena point is on the screen. */
  project(x: number, y: number): [number, number] { const p = V(x - MID, HIGH, y - MID).project(this.camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; }

  private build(f: Fight) {
    this.index = f.index; const look = LOOKS[f.index]!; this.set.clear(); this.scene.background = new THREE.Color(look.back);
    const round = new THREE.Shape(), a = 412, q = 34; round.moveTo(-a + q, -a); round.lineTo(a - q, -a); round.quadraticCurveTo(a, -a, a, -a + q); round.lineTo(a, a - q); round.quadraticCurveTo(a, a, a - q, a); round.lineTo(-a + q, a); round.quadraticCurveTo(-a, a, -a, a - q); round.lineTo(-a, -a + q); round.quadraticCurveTo(-a, -a, -a + q, -a);
    const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(round, { depth: 46, bevelSize: 6, bevelThickness: 6, bevelSegments: 4, curveSegments: 10 }).rotateX(Math.PI / 2).translate(0, -7, 0), solid(look.line, 0.6)); slab.receiveShadow = true;
    const art = new THREE.CanvasTexture(stamp(1024, c => { c.scale(1.28, 1.28); c.translate(-MID, -MID); c.beginPath(); c.roundRect(0, 0, SIZE, SIZE, 28); c.clip(); c.fillStyle = look.arena; c.fillRect(0, 0, SIZE, SIZE); floor(c, f.index, look.line); for (let r = 160; r < 400; r += 90) { c.strokeStyle = look.line; c.lineWidth = 3; c.beginPath(); c.arc(MID, MID, r, 0, 7); c.stroke(); } }) as HTMLCanvasElement);
    art.colorSpace = THREE.SRGBColorSpace; art.anisotropy = 8;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: art, transparent: true, roughness: 0.9, envMapIntensity: 0.15 })); top.receiveShadow = true; top.position.y = 0.4;
    this.clock = new Clock(look); this.set.add(slab, top, this.clock.group);
    this.gears = ([[-760, -420, 260, 1], [780, 300, 330, -1], [650, -640, 170, 1], [-690, 520, 200, -1]] as const).map(([x, z, r, d]) => {
      const g = new THREE.Shape(); for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, k = i % 4 < 2 ? r : r * 0.82; g.lineTo(Math.cos(a) * k, Math.sin(a) * k); } g.holes.push(new THREE.Path().absarc(0, 0, r * 0.4, 0, 7, true));
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(g, { depth: 40, bevelSize: 5, bevelThickness: 5, bevelSegments: 2 }).rotateX(Math.PI / 2), solid(look.arena, 0.5, 0.2)); m.position.set(x, -190, z); m.userData.turn = d; this.set.add(m); return m;
    });
    this.coins = f.level.orbs.map(o => {
      const t = new THREE.CanvasTexture(stamp(128, c => { c.scale(2.4, 2.4); orb(c, o.kind, 0, 0, 0); }) as HTMLCanvasElement); t.colorSpace = THREE.SRGBColorSpace; const edge = solid("#fff", 0.3), face = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 }), m = new THREE.Mesh(new THREE.CylinderGeometry(25, 25, 9, 32), [edge, face, face]); m.castShadow = true; m.rotation.y = Math.PI / 2; this.set.add(m); return m;
    });
  }

  render(f: Fight, { look, dt, mode, clock, wall }: Frame) {
    if (this.index !== f.index) this.build(f);
    const { t } = look, l = f.level, calm = look.calm, beat = calm ? 0 : (1 - (t % BEAT) / BEAT) ** 3, still = look.dead && !look.rewinding, gone = !!look.gone, scream = wall?.phase === "scream" && !calm ? Math.sin(Math.min(1, wall.clock / 1.3) * Math.PI) : 0;
    this.clock!.update(dt, { x: l.x - MID, z: l.y - MID, t: wall ? t + wall.clock * scream : t, hp: f.hp(t) / l.hp, army: Math.max(0, f.promise - f.pastDamage(t)) / l.hp, hurt: calm ? 0 : look.hurt, beat, crack: look.crack ?? 0, gone, scream });
    for (const g of this.gears) g.rotation.y += dt * 0.12 * (calm ? 0 : g.userData.turn);
    l.orbs.forEach((o, i) => { const m = this.coins[i]!; m.visible = f.orbThere(i, t); m.position.set(o.x - MID, 20 + Math.sin(t * 4 + i) * 5, o.y - MID); m.rotation.x = 0.35 + Math.sin(t * 3) * 0.15; });
    while (this.heroes.length < f.past.length) { const h = new Hero(hue(this.heroes.length), false); this.heroes.push(h); this.scene.add(h.group); }
    this.heroes.forEach((h, i) => { const s = f.past[i]; if (s) h.update(s, i, t, l); else h.group.visible = false; });
    this.me.update(f.me, f.past.length, t, l, look.wall?.dx, look.wall?.dy); if (still) this.me.group.visible = false;

    for (const m of [this.trail, this.shots, this.rockets, this.bullets, this.struck, this.red, this.gold, this.bits, this.strips, this.pegs, this.drops]) m.start();
    f.everyone.forEach((s, i) => {
      const color = s === f.me ? "#ffffff" : hue(i), k = Math.floor(t * HZ);
      if (k < s.x.length && !wall) for (let j = 1; j < 6; j++) { const q = k - j * 3; if (q >= 0) this.trail.add(s.x[q]! - MID, HIGH - 5, s.y[q]! - MID, 11 - j * 1.5, 0, color); }
      for (const shot of s.shots) {
        if (shot.t > t) break; if (shot.hit < t || shot.kind === "storm") continue;
        const dx = l.x - shot.x, dy = l.y - shot.y, d = Math.hypot(dx, dy) || 1, far = (t - shot.t) * SHOT_SPEED, x = shot.x + dx / d * far - MID, z = shot.y + dy / d * far - MID, a = -Math.atan2(dy, dx);
        if (shot.kind === "rocket" || shot.kind === "drop") { const z0 = shot.kind === "drop" ? 0.7 : 1, up = HIGH + Math.sin(Math.min(1, far / d) * Math.PI) * 70; [["#ffffff", 14], ["#ffd45e", 12], ["#ff9d2e", 9]].forEach(([c, r], j) => this.rockets.add(x - dx / d * 11 * j, up, z - dy / d * 11 * j, r as number * z0, 0, c as string)); }
        else for (const side of shot.kind === "triple" ? [-10, 0, 10] : [0]) this.shots.add(x - dy / d * side, HIGH, z + dx / d * side, 1, a, color);
      }
    });
    if (!gone && !wall) for (const b of l.bullets) { if (b.t0 > t) break; if (b.t1 < t) continue; const [x, y] = place(b, t), hit = still && look.killer === b as Bullet; (hit ? this.struck : this.bullets).add(x - MID, HIGH, y - MID, (b.r + 5) * (hit ? 1.7 : still ? 0.7 : b.r > 12 ? 1 + Math.sin(t * 25) * 0.1 : 1)); }
    for (const d of f.drops(t)) { const left = d.t0 + DROP_TIME - t; if (left < 1.5 && Math.floor(left * 8) % 2) continue; this.drops.add(d.x - MID, 12 + Math.sin(t * 7) * 4, d.y - MID, 1, t * 2, hue(d.from)); this.rockets.add(d.x - MID, 26 + Math.sin(t * 7) * 4, d.y - MID, 8, 0, "#ffffff"); }
    for (const b of look.fx?.bits ?? []) { const k = b.age / b.life, up = 20 + 4 * k * (1 - k) * (40 + (b.turn * 37) % 1 * 150); if (b.shape === "dot") this.bits.add(b.x - MID, up, b.y - MID, b.size * (1 - k), 0, b.color); else this.strips.add(b.x - MID, up * 1.6, b.y - MID, b.size, b.turn, b.color); }
    const left = Math.ceil((1 - t / LOOP) * PEGS), late = t > LOOP - 5; // the wall of time around the edge falls away
    if (!gone) for (let i = 0; i < left; i++) { const p = (i + 0.5) / PEGS * 4, side = Math.floor(p), u = (p - side) * 770 - 385, [x, z] = [[u, -400], [400, u], [-u, 400], [-400, -u]][side]!; this.pegs.add(x!, 6, z!, 1, side % 2 ? Math.PI / 2 : 0, late ? "#ffb62e" : "#fff0d0"); }
    const v = gone ? undefined : l.volleys.find(v => t < v.t && t > v.t - 0.4); this.warn.visible = !!v && !wall; if (v) { const w = 1 - (v.t - t) / 0.4; this.warn.position.set(v.x - MID, 8, v.y - MID); this.warn.scale.setScalar(1.05 - w * 0.12); this.warn.material.opacity = 0.3 + w * 0.7; }
    this.crowd(wall, dt, calm); for (const m of [this.trail, this.shots, this.rockets, this.bullets, this.struck, this.red, this.gold, this.bits, this.strips, this.pegs, this.drops]) m.done();
    this.shoot(f, look, dt, mode, clock, wall); this.renderer.render(this.scene, this.camera);
  }

  /** The wall of bullets, its lightning, and the giant that stands up out of it. */
  private crowd(w: Wall | null, dt: number, calm: boolean) {
    this.bolts.visible = false; this.glow.intensity = 0;
    if (!w) { // whatever the giant was made of flies off
      if (this.splash < 0) return; this.splash += dt; const t = this.splash; if (t > 0.9 || calm) { this.splash = -1; return; }
      for (let i = 0; i < this.many; i++) { const x = this.last[i * 3]!, y = this.last[i * 3 + 1]!, z = this.last[i * 3 + 2]!, d = Math.hypot(x, z) || 1, v = 300 + (i * 0.618 % 1) * 900; this.gold.add(x + x / d * v * t, Math.max(6, y + (120 + (i * 0.377 % 1) * 700) * t - 1300 * t * t), z + z / d * v * t, 1.25 * (1 - t / 0.9)); }
      this.glow.intensity = 8 * (1 - t / 0.9); return;
    }
    const { xy, clock: c, phase, level: l, n } = w;
    if (phase === "shape" || phase === "slam") {
      // The flat face is hinged at its chin: it swings up behind the clock, then falls face first onto it.
      const k = phase === "slam" ? Math.min(1, c / SLAM) : 0, up = phase === "slam" ? 1 : ease(Math.min(1, c / 1.1)), a = up * 1.35 + k ** 2.6 * 1.55, hinge = 300 - 460 * up, size = 300 - 90 * k;
      for (let i = 0; i < n; i++) {
        const sx = w.you[i * 2]!, sy = w.you[i * 2 + 1]!, puff = Math.sqrt(Math.max(0, 1 - sx * sx - sy * sy)) * 130 * up * (i % 5 ? 1 : 0.8), x = k ? sx * size : w.bits[i * 4]! - MID, tall = k ? (1 - sy) * size : 300 - w.bits[i * 4 + 1]! + MID;
        const o = i * 3; this.last[o] = x + (l.x - MID) * k; this.last[o + 1] = Math.max(8, HIGH + tall * Math.sin(a) + puff * Math.cos(a)); this.last[o + 2] = hinge - tall * Math.cos(a) + puff * Math.sin(a);
        this.gold.add(this.last[o]!, this.last[o + 1]!, this.last[o + 2]!, 1.25);
      }
      this.splash = phase === "slam" ? 0 : -1; this.many = n;
      this.glow.intensity = 5; return;
    }
    const swell = (x: number, y: number) => { const d = Math.hypot(x - w.x0, y - w.y0); return calm ? 0 : Math.min(1, Math.max(0, (d - 90) / 160)) * (26 + Math.sin(x * 0.021 + c * 1.7) * 14 + Math.cos(y * 0.024 - c * 1.3) * 14); };
    if (phase === "scream") { for (let i = 0; i < w.gold; i++) { const X = xy[i * 2]!, Y = xy[i * 2 + 1]!, dx = X - l.x, dy = Y - l.y, k = Math.min(1, Math.max(0, (c - 0.15 - Math.hypot(dx, dy) / 900) / 0.4)), q = 1 - (1 - k) ** 3; if (k > 0) this.red.add(l.x + dx * q - MID, HIGH + swell(X, Y) * q + Math.sin(k * Math.PI) * 120, l.y + dy * q - MID); } return; }
    const line = this.bolts.geometry.getAttribute("position") as THREE.BufferAttribute, p = line.array as Float32Array; let k = 0;
    for (let i = 0; i < w.gold; i++) {
      const x = xy[i * 2]!, y = xy[i * 2 + 1]!, age = phase === "chain" ? c - w.hit[i]! : -1, h = HIGH + swell(x, y), pop = age >= 0 && age < 0.25 ? 1 - age / 0.25 : 0;
      (age >= 0 ? this.gold : this.red).add(x - MID, h + pop * 34, y - MID, 1 + pop * 0.7);
      const j = w.from[i]!; if (age >= 0 && age < 0.1 && j < n) { p[k++] = xy[j * 2]! - MID; p[k++] = HIGH + 14 + swell(xy[j * 2]!, xy[j * 2 + 1]!); p[k++] = xy[j * 2 + 1]! - MID; p[k++] = x - MID; p[k++] = h + 30; p[k++] = y - MID; }
    }
    this.gold.add(xy[w.gold * 2]! - MID, HIGH, xy[w.gold * 2 + 1]! - MID, 2.1 + (calm ? 0 : Math.sin(c * 9) * 0.4));
    if (phase === "chain") { this.bolts.visible = k > 0; line.needsUpdate = true; this.bolts.geometry.setDrawRange(0, k / 3); this.glow.intensity = 3; }
  }

  /** The camera. Nearly straight down while you can be hurt; it only goes wild when you cannot. */
  private shoot(f: Fight, look: Look, dt: number, mode: string, clock: number, w: Wall | null) {
    let from = this.base.from.clone(), to = this.base.to.clone(), speed = 5; const s = this.wide, lx = f.level.x - MID, lz = f.level.y - MID;
    if (!look.calm) {
      if (w) {
        const x = w.x - MID, z = w.y - MID, c = w.clock;
        if (w.phase === "scream" && c > 0.75 || w.phase === "wait") { from = V(x * 0.95, 215 * s, z + 370 * s); to = V(x, 10, z - 40); speed = 4; }
        if (w.phase === "chain") { const a = 0.75 - c * 0.45; from = V(Math.sin(a) * 760 * s, (270 + c * 170) * s, Math.cos(a) * 820 * s); to = V(0, 0, 20); speed = 2.6; }
        if (w.phase === "shape" || w.phase === "slam") { from = V(-150 * s, 330 * s, 1130 * s); to = V(0, w.phase === "slam" ? 130 : 215, -40); speed = 4; }
      } else if (mode === "finish") { from = V(lx + 170, 300 * s, lz + 420 * s); to = V(lx, 40, lz); speed = 3; }
      else if (mode === "won") { const a = Math.sin(clock * 0.35) * 0.35; from.applyAxisAngle(V(0, 1, 0), a); speed = 2; }
      else if (mode === "dead") { const m = f.me, p = V(m.x.at(-1)! - MID, 0, m.y.at(-1)! - MID); from.lerp(p, 0.16); to.lerp(p, 0.3); speed = 4; }
      else if (mode === "rewind") { from.multiplyScalar(1.12); speed = 6; }
    }
    const k = 1 - Math.exp(-dt * speed); this.from.lerp(from, k); this.to.lerp(to, k); const c = this.camera; c.position.copy(this.from);
    if (!look.calm && look.shake > 0) c.position.add(V(Math.sin(look.t * 91 + look.shake * 40), 0, Math.cos(look.t * 77 + look.shake * 50)).multiplyScalar(look.shake * 14));
    c.lookAt(this.to); c.updateMatrixWorld();
  }
}
