// Draws the game in 3D. The rules stay flat: arena (x, y) is floor (x, z), and nothing here changes the fight.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { INK, LOOKS } from "../boss.ts";
import { CROWD, GRID, part, type Crown } from "../crown.ts";
import { floor, hue, orb, stamp, type Scene as Look } from "../draw.ts";
import { BOSS_R, DROP_TIME, Fight, HZ, LOOP, MID, SHOT_SPEED, SIZE, handAngle, place, type Self } from "../sim.ts";
import { SLAM, type Wall } from "../wall.ts";
import { Army, extra } from "./army.ts";
import { Clock, YOU } from "./clock.ts";
import { LEAP, type Bite } from "../bite.ts";
import { Logo } from "./logo.ts";
import { HIGH, Many, TAU, V, ease, flat, join, lying, matcap, shine, solid } from "./kit.ts";

const MANY = 9000, PEGS = 120, BEAT = 0.5, CELL = 900;
export interface Frame { look: Look; dt: number; mode: string; clock: number; wall: Wall | null; crown: Crown | null; crowned: boolean; bite?: Bite | null; hover: { x: number; y: number } | null }

/** Selves for the title, circling the clock and shooting. They never die. */
function demo(index: number): Fight {
  const f = new Fight(index);
  for (let i = 0; i < 7; i++) {
    const s: Self = { x: [], y: [], shots: [], died: i !== 6, picks: [], claims: [], shields: [], triple: i % 3 === 2 ? 0 : Infinity };
    for (let k = 0; k <= LOOP * HZ; k++) { const t = k / HZ, a = i * 2.4 + t * TAU / LOOP * (i % 2 ? 2 : -2) + Math.sin(t * 1.9 + i) * 0.25, r = i * 5 + Math.sin(t * TAU / 5 + i * 2) * 14; s.x.push(MID + Math.cos(a) * (376 + r)); s.y.push(MID + Math.sin(a) * (225 + i * 14 + r)); } // wide of the letters
    for (let t = 0.2 + i * 0.03; t < LOOP; t += 0.24) { const k = Math.round(t * HZ), x = s.x[k]!, y = s.y[k]!; s.shots.push({ t, hit: t + (Math.hypot(x - MID, y - MID) - BOSS_R) / SHOT_SPEED, x, y, power: 1, kind: s.triple === 0 ? "triple" : "shot" }); }
    f.past.push(s);
  }
  return f;
}
export class Stage {
  private renderer: THREE.WebGLRenderer; private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(34, 1, 10, 6000);
  private base = { from: V(0, 1500, 800), to: V(0, 0, 15) }; private from = V(0, 1500, 800); private to = V(0, 0, 15); private wide = 1;
  /** where each piece of the giant was last, and how long ago it burst */
  private last = new Float32Array(MANY * 3); private many = 0; private splash = -1;
  private logo: Logo | null = null; /** the clock has just eaten the button, and spits the crumbs */ private fed = false; private set = new THREE.Group(); private built = ""; private clock!: Clock; private ghost: Clock | null = null; private gears: THREE.Object3D[] = []; private coins: THREE.Mesh[] = []; private demo: Fight | null = null; private stand = 0; private crownBig = 1;
  private army: Army; private beams: THREE.Group[] = []; private bolts: THREE.LineSegments; private warns: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>[] = []; private glow = new THREE.PointLight("#ffb74a", 0, 1400, 0.6); private sun = new THREE.DirectionalLight("#fff2dc", 1.9);
  private bullets: Many; private struck: Many; private red: Many; private gold: Many; private shots: Many; private rockets: Many; private bits: Many; private strips: Many; private pegs: Many; private trail: Many; private drops: Many; private halos: Many; private tails: Many; private rings: Many; private crowdies: Many; private tiles: Many; private mine: Many; private theirs: Many; private all: Many[];
  private tint = new THREE.Color(); private slow = 0; private sharp = Math.min(devicePixelRatio || 1, 1.5); private size = [1, 1];
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    const r = this.renderer, el = r.domElement, s = this.scene; el.style.cssText = "position:fixed;inset:0;z-index:-1"; el.setAttribute("aria-hidden", "true"); document.body.style.isolation = "isolate"; document.body.prepend(el); // or the page colour would cover it
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping;
    const room = new THREE.PMREMGenerator(r); s.environment = room.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.38;
    const sun = this.sun; sun.position.set(-380, 900, 260); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 1.5; Object.assign(sun.shadow.camera, { left: -580, right: 580, top: 580, bottom: -580, near: 100, far: 2200 });
    this.glow.position.set(0, 160, 0); s.add(sun, this.glow, this.set);
    const basic = () => new THREE.MeshBasicMaterial(), painted = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }), small = new THREE.SphereGeometry(5.6, 10, 7), ball = new THREE.SphereGeometry(1, 20, 14);
    this.bullets = new Many(s, ball, matcap("#fff1e8", "#ff5d73"), 1200, false, true); this.struck = new Many(s, ball, matcap("#ff5d73", "#ffffff"), 4);
    this.red = new Many(s, small, matcap("#fff1e8", "#ff5d73"), MANY); this.gold = new Many(s, small, matcap("#ffffff", "#ffc93d"), MANY);
    this.shots = new Many(s, new THREE.CapsuleGeometry(3.4, 12, 3, 8).rotateZ(Math.PI / 2), basic(), 1500, true); this.rockets = new Many(s, new THREE.SphereGeometry(1, 14, 10), basic(), 200, true);
    this.bits = new Many(s, new THREE.IcosahedronGeometry(1, 1), basic(), 500, true); this.strips = new Many(s, new THREE.BoxGeometry(2, 0.3, 0.8), new THREE.MeshStandardMaterial({ roughness: 0.5 }), 500, true, true);
    this.pegs = new Many(s, new THREE.BoxGeometry(17, 9, 8), new THREE.MeshStandardMaterial({ roughness: 0.4 }), PEGS, true, true); this.trail = new Many(s, new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.28, depthWrite: false }), 400, true);
    this.drops = new Many(s, new THREE.CylinderGeometry(18, 18, 7, 24), new THREE.MeshStandardMaterial({ roughness: 0.3 }), 6, true, true);
    const soft = (c: CanvasRenderingContext2D) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, 32); g.addColorStop(0, "rgba(255,255,255,.6)"); g.addColorStop(0.4, "rgba(255,255,255,.22)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(-32, -32, 64, 64); };
    this.halos = new Many(s, lying(1, 1), shine(soft), 700, true); this.rings = new Many(s, new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 24, true);
    this.tails = new Many(s, lying(46, 9).translate(-26, 0, 0), shine(c => { for (let x = -32; x < 32; x++) { const k = (x + 32) / 64; c.fillStyle = `rgba(255,255,255,${k * k * 0.6})`; c.fillRect(x, -28 * k, 1, 56 * k); } }), 1500, true);
    this.crowdies = new Many(s, extra(), painted(), CROWD, true, true);
    const mini = (rim: string, face: string, crown: boolean) => join([new THREE.CylinderGeometry(330, 300, 130, 16).translate(0, 65, 0), rim], [new THREE.CylinderGeometry(265, 265, 30, 16).translate(0, 130, 0), face], ...[-85, 85].map((x): [THREE.BufferGeometry, string] => [new THREE.CylinderGeometry(42, 42, 30, 8).translate(x, 150, -30), INK]), ...(crown ? [[new THREE.ConeGeometry(120, 170, 4).rotateX(-Math.PI / 2).translate(0, 90, -370), "#ffcf4a"] as [THREE.BufferGeometry, string]] : []));
    this.tiles = new Many(s, new THREE.BoxGeometry(CELL - 40, 1, CELL - 40).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ roughness: 0.8, envMapIntensity: 0.3 }), GRID * GRID, true); this.mine = new Many(s, mini("#ffc93d", "#ffffff", true), painted(), GRID * GRID); this.theirs = new Many(s, mini("#ffffff", "#b9a8c9", false), painted(), GRID * GRID, true);
    this.all = [this.bullets, this.struck, this.red, this.gold, this.shots, this.rockets, this.bits, this.strips, this.pegs, this.trail, this.drops, this.halos, this.tails, this.rings, this.crowdies, this.tiles, this.mine, this.theirs];
    for (let i = 0; i < 3; i++) { const w = new THREE.Mesh(new THREE.TorusGeometry(100, 4, 8, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ff5d73", transparent: true })); this.warns.push(w); s.add(w); }
    for (let i = 0; i < 6; i++) { // a burning hand: dark edge, red, white heart
      const g = new THREE.Group(); [[INK, 24, 6, -3], ["#ff3d57", 16, 10, 0], ["#ffe1e5", 5, 4, 5]].forEach(([color, w, h, y]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, h as number, w as number).translate(0.5, y as number, 0), new THREE.MeshBasicMaterial({ color: color as string, transparent: true })); g.add(m); }); const g2 = new THREE.Mesh(lying(1, 90).translate(0.5, -6, 0), shine(c => { const g = c.createLinearGradient(0, -32, 0, 32); g.addColorStop(0, "rgba(255,61,87,0)"); g.addColorStop(0.5, "rgba(255,61,87,.6)"); g.addColorStop(1, "rgba(255,61,87,0)"); c.fillStyle = g; c.fillRect(-32, -32, 64, 64); })); g.add(g2); this.beams.push(g); s.add(g);
    }
    this.bolts = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(MANY * 6), 3)), new THREE.LineBasicMaterial({ color: "#fff" })); this.bolts.frustumCulled = false; s.add(this.bolts);
    this.army = new Army(s);
  }
  resize(w: number, h: number) {
    this.size = [w, h]; this.renderer.setPixelRatio(this.sharp); this.renderer.setSize(w, h); const c = this.camera; c.aspect = w / h; c.updateProjectionMatrix(); this.wide = Math.max(1, 1.15 / c.aspect);
    // As close as it can be with the whole arena in view.
    const dir = V(0, 0.9, 0.44).normalize(), corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => V(x! * 412, 0, z! * 412));
    for (let d = 700; d < 5000; d += 20) { c.position.copy(this.base.to).addScaledVector(dir, d); c.lookAt(this.base.to); c.updateMatrixWorld(); if (corners.every(p => { const q = p.clone().project(c); return Math.abs(q.x) < 0.98 && Math.abs(q.y) < 0.97; })) break; }
    this.base.from.copy(c.position);
  }
  /** Slow computers get a softer picture and lose the shadows, but keep their speed. */
  private pace(dt: number) {
    if (dt <= 0) return; this.slow = dt > 0.0195 ? this.slow + dt : Math.max(0, this.slow - dt); if (this.slow < 1.5) return; this.slow = 0;
    if (this.sharp > 0.7) { this.sharp = Math.max(0.7, this.sharp * 0.8); this.renderer.setPixelRatio(this.sharp); this.renderer.setSize(this.size[0]!, this.size[1]!); } else this.sun.castShadow = false;
  }
  /** The arena point under a point on the screen. */
  pick(px: number, py: number): { x: number; y: number } {
    const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2), this.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -HIGH), V(0, 0, 0)); return hit ? { x: hit.x + MID, y: hit.z + MID } : { x: MID, y: 0 };
  }
  /** Where an arena point is on the screen. */
  project(x: number, y: number): [number, number] { const p = V(x - MID, HIGH, y - MID).project(this.camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; }

  private build(index: number, you: boolean) {
    const key = `${index} ${you}`; if (key === this.built) return; const first = !this.built; this.built = key; this.splash = -1;
    this.set.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); for (const x of [m.material].flat()) { (x as THREE.MeshStandardMaterial | undefined)?.map?.dispose(); x?.dispose(); } }); this.set.clear();
    const look = LOOKS[index]!; this.scene.background = new THREE.Color(look.back);
    const round = new THREE.Shape(), a = 412, q = 34; round.absarc(-a + q, -a + q, q, Math.PI, 1.5 * Math.PI); round.absarc(a - q, -a + q, q, 1.5 * Math.PI, TAU); round.absarc(a - q, a - q, q, 0, 0.5 * Math.PI); round.absarc(-a + q, a - q, q, 0.5 * Math.PI, Math.PI);
    const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(round, { depth: 46, bevelSize: 6, bevelThickness: 6, bevelSegments: 4 }).rotateX(Math.PI / 2).translate(0, -7, 0), flat({ color: look.line })); slab.receiveShadow = true;
    const art = new THREE.CanvasTexture(stamp(1024, c => { c.scale(1.28, 1.28); c.translate(-MID, -MID); c.beginPath(); c.roundRect(0, 0, SIZE, SIZE, 28); c.clip(); c.fillStyle = look.arena; c.fillRect(0, 0, SIZE, SIZE); floor(c, index, look.line); for (let r = 160; r < 400; r += 90) { c.strokeStyle = look.line; c.lineWidth = 3; c.beginPath(); c.arc(MID, MID, r, 0, 7); c.stroke(); } const v = c.createRadialGradient(MID, MID, 230, MID, MID, 560); v.addColorStop(0, "rgba(5,0,15,0)"); v.addColorStop(1, "rgba(5,0,15,.5)"); c.fillStyle = v; c.fillRect(0, 0, SIZE, SIZE); }) as HTMLCanvasElement);
    art.colorSpace = THREE.SRGBColorSpace; art.anisotropy = 8;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), flat({ map: art, transparent: true })); top.receiveShadow = true; top.position.y = 0.4;
    this.clock = new Clock(you ? YOU : index); this.set.add(slab, top, this.clock.group); this.ghost = index > 4 && !you ? new Clock(6, true) : null; if (this.ghost) this.set.add(this.ghost.group);
    this.gears = ([[-760, -420, 260, 1], [780, 300, 330, -1], [650, -640, 170, 1], [-690, 520, 200, -1]] as const).map(([x, z, r, d]) => {
      const g = new THREE.Shape(Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU, k = i % 4 < 2 ? r : r * 0.82; return new THREE.Vector2(Math.cos(a) * k, Math.sin(a) * k); })); g.holes.push(new THREE.Path().absarc(0, 0, r * 0.4, 0, 7, true));
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(g, { depth: 40, bevelSize: 5, bevelThickness: 5, bevelSegments: 2 }).rotateX(Math.PI / 2), flat({ color: look.arena })); m.position.set(x, -190, z); m.userData.turn = d; this.set.add(m); return m;
    });
    this.around(index);
    this.coins = new Fight(index).level.orbs.map(o => {
      const t = new THREE.CanvasTexture(stamp(128, c => { c.scale(2.4, 2.4); orb(c, o.kind, 0, 0, 0); }) as HTMLCanvasElement); t.colorSpace = THREE.SRGBColorSpace; const edge = solid("#fff", 0.3), face = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 }), m = new THREE.Mesh(new THREE.CylinderGeometry(25, 25, 9, 32), [edge, face, face]); m.castShadow = true; m.rotation.y = Math.PI / 2; this.set.add(m); return m;
    });
    if (!first) this.from.set(0, 2900 * this.wide, 700); // drop in from above
  }
  /** What lies around each arena. */
  private around(i: number) {
    const cone = (r: number, h: number, y: number) => new THREE.ConeGeometry(r, h, 9).translate(0, y, 0), book = (w: number, y: number, x: number) => new THREE.BoxGeometry(w, 20, 64).rotateY(x).translate(x * 20, y, 0);
    const shape = i === 0 ? join([new THREE.TorusGeometry(34, 13, 8, 9).rotateX(Math.PI / 2), "#6b2f86"]) : i === 1 ? join([cone(46, 80, 60), "#2c7a5f"], [cone(36, 70, 105), "#379670"], [new THREE.CylinderGeometry(9, 9, 40, 8), "#7a4420"]) : i === 2 ? join([new THREE.BoxGeometry(48, 48, 48), "#2b5fa8"], [new THREE.BoxGeometry(24, 52, 24), "#4ff0c0"])
      : i === 3 ? join([new THREE.OctahedronGeometry(38).scale(0.7, 1.2, 0.7), "#a8456a"]) : i === 4 ? join([book(90, 0, 0.2), "#8a4a2a"], [book(80, 21, -0.3), "#c08a4a"], [book(84, 42, 0.1), "#5e3420"]) : join([new THREE.OctahedronGeometry(9), "#ffffff"]);
    const night = i > 4, n = night ? 260 : 60, m = new Many(this.set, shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: night ? "#b9a8ff" : "#000", emissiveIntensity: 0.9 }), n); m.start();
    for (let k = 0; k < n; k++) { const a = k * 2.39996, r = night ? 560 + (k * 97) % 1900 : 600 + (k * 71) % 760; m.add(Math.cos(a) * r, night ? -500 + (k * 53) % 480 : -130 - (k * 37) % 90, Math.sin(a) * r, 0.6 + (k * 0.618 % 1) * 0.9, k); } m.done();
  }

  render(f: Fight, v: Frame) {
    const { look, dt, mode, clock, wall, crown } = v, title = mode === "title" || mode === "bite"; this.pace(dt);
    this.build(crown ? 6 : f.index, !!crown || (title && v.crowned));
    for (const m of this.all) m.start(); this.army.start(); for (const b of this.beams) b.visible = false; for (const w of this.warns) w.visible = false;
    for (const g of this.gears) g.rotation.y += dt * 0.12 * (look.calm ? 0 : g.userData.turn); this.set.visible = true;
    if (title && !this.logo && (!document.fonts || document.fonts.check('40px "Lilita One"'))) this.scene.add((this.logo = new Logo()).group);
    if (this.logo) { this.logo.group.visible = title; if (title) this.logo.update(clock, v.bite ?? null, look.calm); }
    if (crown) this.battle(crown, look, dt);
    else {
      if (title) { if (this.demo?.index !== f.index) this.demo = demo(f.index); f = this.demo; }
      this.fight(f, v, title);
    }
    this.burst(look); for (const m of this.all) m.done(); this.army.done();
    if (!crown) this.shoot(f, look, dt, mode, clock, wall);
    this.renderer.render(this.scene, this.camera);
  }
  private burst(look: Look) {
    for (const r of look.fx?.rings ?? []) if (r.age > 0) { const k = r.age / r.life; this.rings.add(r.x - MID, 5 + k * 12, r.y - MID, r.size * (1 - (1 - k) ** 3), 0, this.tint.set(r.color).multiplyScalar(0.7 * (1 - k))); }
    for (const b of look.fx?.bits ?? []) { const k = b.age / b.life, up = 20 + 4 * k * (1 - k) * (40 + (b.turn * 37) % 1 * 150); if (b.shape === "dot") this.bits.add(b.x - MID, up, b.y - MID, b.size * (1 - k), 0, b.color); else this.strips.add(b.x - MID, up * 1.6, b.y - MID, b.size, b.turn, b.color); }
  }
  private fight(f: Fight, { look, dt, mode, clock, wall, hover, bite }: Frame, title: boolean) {
    const l = title ? { ...f.level, x: MID, y: MID } : f.level, t = title ? clock % LOOP : look.t, calm = look.calm, twist = mode === "twist", beat = calm ? 0 : (1 - (t % BEAT) / BEAT) ** 3, still = look.dead && !look.rewinding, gone = !!look.gone, scream = wall?.phase === "scream" && !calm ? Math.sin(Math.min(1, wall.clock / 1.3) * Math.PI) : twist && !calm ? Math.max(0, Math.sin((clock - 3) * 3.4)) * (clock > 3 && clock < 3.92 ? 1 : 0) : 0;
    const p = bite?.pose; this.stand += ((title ? 1 : 0) - this.stand) * (1 - Math.exp(-dt * 7)); if (this.stand < 0.002) this.stand = 0;
    const apart = twist ? ease((clock - 3.2) / 0.9) * 170 : 0, m = f.me, mouse = title && hover ? this.pick(hover.x, hover.y) : null, eyes = mouse ? { x: mouse.x - MID, z: mouse.y - MID } : title ? undefined : { x: m.x[Math.min(m.x.length - 1, Math.round(t * HZ))]! - MID, z: m.y[Math.min(m.y.length - 1, Math.round(t * HZ))]! - MID };
    this.clock.update(dt, { x: l.x - MID + apart, z: l.y - MID, t: wall ? t + wall.clock * scream : t, hp: title || twist ? 1 : f.hp(t) / l.hp, army: title || twist ? 0 : Math.max(0, f.promise - f.pastDamage(t)) / l.hp, hurt: calm ? 0 : look.hurt, beat, crack: look.crack ?? 0, gone: gone || twist, mend: twist && clock > 1.5 ? (clock - 1.5) / 1.5 : undefined, scream, stand: p ? this.stand = p.stand : this.stand, size: title ? 1.15 : 1, eyes, ...(p && { z: p.z, up: p.up, size: p.size, maw: p.maw, squash: p.squash, scream: p.shiver * 0.3 }) });
    if (this.ghost) { const g = l.ghost, on = twist ? clock > 3.2 : !title && !!g && t < g.gone && !gone; this.ghost.group.visible = on; if (on) this.ghost.update(dt, { x: twist ? -apart : g!.x - MID, z: 0, t, hp: 0, beat, scream, eyes }); }
    l.orbs.forEach((o, i) => { const c = this.coins[i]!; c.visible = !title && !twist && f.orbThere(i, t); c.position.set(o.x - MID, 20 + Math.sin(t * 4 + i) * 5, o.y - MID); c.rotation.x = 0.35 + Math.sin(t * 3) * 0.15; });

    const shown = bite ? [] : title ? f.past.slice(0, 1 + Math.floor(clock / 1.1)) : f.everyone;
    shown.forEach((s, i) => {
      const me = s === m, color = me ? "#ffffff" : hue(i), k = Math.floor(t * HZ), nudge = me && wall ? look.wall : undefined;
      if (!(me && still)) this.army.add(s, i, t, l, color, me, nudge?.dx, nudge?.dy);
      if (k < s.x.length && !wall) for (let j = 1; j < 6; j++) { const q = k - j * 3; if (q >= 0) this.trail.add(s.x[q]! - MID, HIGH - 5, s.y[q]! - MID, 11 - j * 1.5, 0, color); }
      for (const shot of s.shots) {
        if (shot.t > t) break; if (shot.hit < t || shot.kind === "storm") continue;
        const dx = l.x - shot.x, dy = l.y - shot.y, d = Math.hypot(dx, dy) || 1, far = (t - shot.t) * SHOT_SPEED, x = shot.x + dx / d * far - MID, z = shot.y + dy / d * far - MID, a = -Math.atan2(dy, dx);
        if (shot.kind === "rocket" || shot.kind === "drop") { const z0 = shot.kind === "drop" ? 0.7 : 1, up = HIGH + Math.sin(Math.min(1, far / d) * Math.PI) * 70; [["#ffffff", 14], ["#ffd45e", 12], ["#ff9d2e", 9]].forEach(([c, r], j) => this.rockets.add(x - dx / d * 11 * j, up, z - dy / d * 11 * j, r as number * z0, 0, c as string)); this.halos.add(x, up - 8, z, 120 * z0, 0, "#ff8a2e"); }
        else for (const side of shot.kind === "triple" ? [-10, 0, 10] : [0]) this.shots.add(x - dy / d * side, HIGH + this.stand * far / d * 70, z + dx / d * side, 1, a, color), this.tails.add(x - dy / d * side, HIGH - 3 + this.stand * far / d * 70, z + dx / d * side, 1, a, color);
      }
    });
    if (title) this.fed = mode === "bite";
    if (title || twist) { this.crowd(null, dt, calm); return; }
    const ring = l.bullets[0]!.t0; if (t >= ring) this.fed = false;
    if (this.fed && t > 0.35) { // the crumbs land exactly where the first bullets begin
      const k = ease((t - 0.35) / (ring - 0.35)); for (const b of l.bullets) { if (b.t0 > ring) break; const [x, y] = place(b, ring); this.bullets.add((x - MID) * k, HIGH + Math.sin(k * Math.PI) * 190, (y - MID) * k, (b.r + 5) * (0.5 + k / 2)); }
    }
    if (!gone && !wall) {
      for (const b of l.bullets) { if (b.t0 > t) break; if (b.t1 < t) continue; const [x, y] = place(b, t), hit = still && look.killer === b; if (Math.abs(x - MID) > 405 || Math.abs(y - MID) > 405) continue; (hit ? this.struck : this.bullets).add(x - MID, HIGH, y - MID, (b.r + 5) * (hit ? 1.7 : still ? 0.7 : b.r > 12 ? 1 + Math.sin(t * 25) * 0.1 : 1)); }
      l.hands.forEach((h, i) => {
        if (t < h.on - 1) return; const g = this.beams[i]!, a = handAngle(h, t), co = Math.cos(a), si = Math.sin(a), ox = h.x - MID, oz = h.y - MID, edge = Math.min(co ? ((co > 0 ? 396 : -396) - ox) / co : 1e9, si ? ((si > 0 ? 396 : -396) - oz) / si : 1e9), warn = t < h.on;
        g.visible = true; g.position.set(ox + co * BOSS_R, HIGH, oz + si * BOSS_R); g.rotation.y = -a; g.scale.set(Math.max(1, Math.min(h.length, edge) - BOSS_R), 1, warn ? 0.35 : 1 + Math.sin(t * 30) * 0.06);
        g.children.forEach((c, j) => { c.visible = !warn || j === 1; if (j === 3) return; const x = (c as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material; x.opacity = warn ? 0.35 + Math.sin(t * 20) * 0.2 : 1; if (j === 1) x.color.set(still && look.killer === h ? "#ffffff" : "#ff3d57"); });
      });
      l.volleys.filter(v => t < v.t && t > v.t - 0.4).slice(0, 3).forEach((v, i) => { const w = 1 - (v.t - t) / 0.4, r = this.warns[i]!; r.visible = true; r.position.set(v.x - MID, 8, v.y - MID); r.scale.setScalar(1.05 - w * 0.12); r.material.opacity = 0.3 + w * 0.7; });
    }
    for (const d of f.drops(t)) { const left = d.t0 + DROP_TIME - t; if (left < 1.5 && Math.floor(left * 8) % 2) continue; this.drops.add(d.x - MID, 12 + Math.sin(t * 7) * 4, d.y - MID, 1, t * 2, hue(d.from)); this.rockets.add(d.x - MID, 26 + Math.sin(t * 7) * 4, d.y - MID, 8, 0, "#ffffff"); }
    const left = Math.ceil((1 - t / LOOP) * PEGS), late = t > LOOP - 5; // the wall of time around the edge falls away
    if (!gone) for (let i = 0; i < left; i++) { const p = (i + 0.5) / PEGS * 4, side = Math.floor(p), u = (p - side) * 770 - 385, [x, z] = [[u, -400], [400, u], [-u, 400], [-400, -u]][side]!; this.pegs.add(x!, 6 + (late && !calm ? beat * 8 : 0), z!, 1, side % 2 ? Math.PI / 2 : 0, late ? "#ffb62e" : "#fff0d0"); }
    this.crowd(wall, dt, calm);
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
      const k = phase === "slam" ? Math.min(1, c / SLAM) : 0, up = phase === "slam" ? 1 : ease(c / 1.1), a = up * 1.35 + k ** 2.6 * 1.55, hinge = 300 - 460 * up, size = 300 - 90 * k;
      for (let i = 0; i < n; i++) {
        const sx = w.you[i * 2]!, sy = w.you[i * 2 + 1]!, puff = Math.sqrt(Math.max(0, 1 - sx * sx - sy * sy)) * 130 * up * (i % 5 ? 1 : 0.8), x = k ? sx * size : w.bits[i * 4]! - MID, tall = k ? (1 - sy) * size : 300 - w.bits[i * 4 + 1]! + MID;
        const o = i * 3; this.last[o] = x + (l.x - MID) * k; this.last[o + 1] = Math.max(8, HIGH + tall * Math.sin(a) + puff * Math.cos(a)); this.last[o + 2] = hinge - tall * Math.cos(a) + puff * Math.sin(a);
        this.gold.add(this.last[o]!, this.last[o + 1]!, this.last[o + 2]!, 1.25);
      }
      this.splash = phase === "slam" ? 0 : -1; this.many = n; this.glow.intensity = 5; return;
    }
    const swell = (x: number, y: number) => { const d = Math.hypot(x - w.x0, y - w.y0); return calm ? 0 : Math.min(1, Math.max(0, (d - 90) / 160)) * (26 + Math.sin(x * 0.021 + c * 1.7) * 14 + Math.cos(y * 0.024 - c * 1.3) * 14); };
    if (phase === "scream") { for (let i = 0; i < w.gold; i++) { const X = xy[i * 2]!, Y = xy[i * 2 + 1]!, from = l.ghost && X < MID ? l.ghost : l, dx = X - from.x, dy = Y - from.y, k = Math.min(1, Math.max(0, (c - 0.15 - Math.hypot(dx, dy) / 900) / 0.4)), q = 1 - (1 - k) ** 3; if (k > 0) this.red.add(from.x + dx * q - MID, HIGH + swell(X, Y) * q + Math.sin(k * Math.PI) * 120, from.y + dy * q - MID); } return; }
    const line = this.bolts.geometry.getAttribute("position") as THREE.BufferAttribute, p = line.array as Float32Array; let k = 0;
    for (let i = 0; i < w.gold; i++) {
      const x = xy[i * 2]!, y = xy[i * 2 + 1]!, age = phase === "chain" ? c - w.hit[i]! : -1, h = HIGH + swell(x, y), pop = age >= 0 && age < 0.25 ? 1 - age / 0.25 : 0;
      (age >= 0 ? this.gold : this.red).add(x - MID, h + pop * 34, y - MID, 1 + pop * 0.7);
      const j = w.from[i]!; if (age >= 0 && age < 0.1 && j < n) { p[k++] = xy[j * 2]! - MID; p[k++] = HIGH + 14 + swell(xy[j * 2]!, xy[j * 2 + 1]!); p[k++] = xy[j * 2 + 1]! - MID; p[k++] = x - MID; p[k++] = h + 30; p[k++] = y - MID; if (i % 3 === 0) this.halos.add(x - MID, h + 26, y - MID, 90, 0, "#ffc24a"); }
    }
    this.gold.add(xy[w.gold * 2]! - MID, HIGH, xy[w.gold * 2 + 1]! - MID, 2.1 + (calm ? 0 : Math.sin(c * 9) * 0.4)); this.halos.add(xy[w.gold * 2]! - MID, HIGH - 8, xy[w.gold * 2 + 1]! - MID, 110 + Math.sin(c * 9) * 20, 0, "#ffb020");
    if (phase === "chain") { this.bolts.visible = k > 0; line.needsUpdate = true; this.bolts.geometry.setDrawRange(0, k / 3); this.glow.intensity = 3; }
  }

  /** You are the clock, and every life you ever played has come. */
  private battle(k: Crown, look: Look, dt: number) {
    this.bolts.visible = false; this.glow.intensity = 0; if (this.ghost) this.ghost.group.visible = false; for (const c of this.coins) c.visible = false;
    const t = k.t, calm = look.calm, beat = calm ? 0 : (1 - (t % BEAT) / BEAT) ** 3; this.crownBig += ((k.dead ? 1 : 1.25) - this.crownBig) * Math.min(1, dt * 3);
    this.stand = 0; this.clock.update(dt, { x: 0, z: 0, t, hp: k.hp, beat, hurt: calm ? 0 : Math.min(0.8, k.here / 1500), gone: k.dead, size: this.crownBig, aim: -Math.PI / 2 - k.aim, eyes: { x: Math.cos(k.aim) * 300, z: Math.sin(k.aim) * 300 } });
    if (k.dead && k.after > 1.6) return this.city(k.after - 1.6, look);
    const small = k.here > 400 ? 0.72 : 1, skip = Math.max(1, Math.ceil(k.here / 260));
    for (let i = 0; i < CROWD; i++) {
      const x = k.xy[i * 2]! - MID, z = k.xy[i * 2 + 1]! - MID; if (x < -5000) continue;
      const s = i === 0 ? 1.35 : small, down = t - k.fell[i]!, d = Math.hypot(x, z) || 1;
      if (!k.standing[i]) { if (down < 0.9) { const v = 260 + (i * 0.618 % 1) * 420; this.crowdies.add(x + x / d * v * down, HIGH + 480 * down - 700 * down * down, z + z / d * v * down, s * (1 - down / 0.9), down * 9, hue(i)); } continue; }
      const land = Math.min(t - k.selves[i * 5 + 4]!, k.home[i]! ? t - k.home[i]! : 9), drop = Math.max(0, 1 - land / 0.35); // they fall out of the sky
      this.crowdies.add(x, HIGH * s + Math.abs(Math.sin(t * 10 + i)) * 7 + drop * drop * 420, z, s, 0, hue(i));
      if (!k.dead && !drop && !(Math.floor(i / 6) % skip)) { const q = (t * 2.6 + i * 0.37) % 1 * 0.8; this.shots.add(x * (1 - q), HIGH + q * 24, z * (1 - q), 1, -Math.atan2(-z, -x), hue(i)); }
    }
    if (!k.dead) for (const b of k.hot) this.bullets.add(b.x - MID, HIGH + 4, b.y - MID, 18);
    const a = calm ? 0 : Math.sin(t * 0.12) * 0.25; this.glide(this.base.from.clone().multiply(V(1, 0.78, 1.35)).applyAxisAngle(V(0, 1, 0), a), V(0, 0, 10), dt, 2.5, look);
  }
  /** The camera pulls back. Your arena was one clock of 3,600, and together they are you. */
  private city(t: number, look: Look) {
    const base = this.base.from.length(), end = 84000 * this.wide, far = base * (end / base) ** (look.calm ? 1 : ease(t / 5.6)), lean = ease((t - 4.6) / 2.4) * 0.16, rise = ease((t - 4.4) / 1.9), hole = t > 8 && t < 8.18 ? 0.1 : ease((t - 6) / 0.7), dark = new THREE.Color("#120b22"), c = new THREE.Color(), own = new THREE.Color("#ffdf8a"), deep = far > base * 9; this.set.visible = !deep;
    for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
      if (!deep && x === GRID / 2 && y === GRID / 2) continue;
      const px = (x - GRID / 2) * CELL, pz = (y - GRID / 2) * CELL; if (!deep && Math.max(Math.abs(px), Math.abs(pz)) > far * 1.6) continue;
      const { me, dark: open, r } = part(x, y), kind = (x * 3 + y * 5) % 7, up = me ? rise * (Math.sqrt(1 - r * r) * 12000 - (open ? hole * 700 : 0)) : rise * ((x * 37 + y * 61) % 13) * 130;
      if (me) c.copy(own); else c.set(LOOKS[kind]!.arena); if (me && open) c.lerp(dark, hole);
      this.tiles.add(px, up, pz, 1, 0, c, 700 + up); const s = me && open ? 1 - hole : 1; if (s < 0.05) continue;
      if (me) this.mine.add(px, up, pz, s); else this.theirs.add(px, up, pz, 0.9, 0, LOOKS[kind]!.body);
    }
    const dir = this.base.from.clone().normalize().applyAxisAngle(V(1, 0, 0), lean), cam = this.camera; cam.near = far / 60; cam.far = far * 5; cam.updateProjectionMatrix();
    this.from.copy(dir).multiplyScalar(far); this.to.set(0, rise * 4500, 0); cam.position.copy(this.from).add(V(0, rise * 4500, 0)); cam.lookAt(this.to); cam.updateMatrixWorld();
  }

  /** The camera. Nearly straight down while you can be hurt; it only goes wild when you cannot. */
  private shoot(f: Fight, look: Look, dt: number, mode: string, clock: number, w: Wall | null) {
    let from = this.base.from.clone(), to = this.base.to.clone(), speed = 5; const s = this.wide, lx = f.level.x - MID, lz = f.level.y - MID;
    if (mode === "title") { const a = look.calm ? 0 : Math.sin(clock * 0.25) * 0.4; from = V(Math.sin(a) * 1150 * s, 560 * s, Math.cos(a) * 1150 * s); to = V(0, 70, 0); speed = 2.4; }
    else if (mode === "bite") { if (clock < LEAP) { from = V(0, 330 * s, 1180 * s); to = V(0, 60, 60); speed = 3; } else speed = 5; }
    else if (!look.calm) {
      if (w) {
        const x = w.x - MID, z = w.y - MID, c = w.clock;
        if (w.phase === "scream" && c > 0.75 || w.phase === "wait") { from = V(x * 0.95, 215 * s, z + 370 * s); to = V(x, 10, z - 40); speed = 4; }
        if (w.phase === "chain") { const a = 0.75 - c * 0.45; from = V(Math.sin(a) * 760 * s, (270 + c * 170) * s, Math.cos(a) * 820 * s); to = V(0, 0, 20); speed = 2.6; }
        if (w.phase === "shape" || w.phase === "slam") { from = V(-150 * s, 330 * s, 1130 * s); to = V(0, w.phase === "slam" ? 130 : 215, -40); speed = 4; }
      } else if (mode === "finish") { from = V(lx + 170, 300 * s, lz + 420 * s); to = V(lx, 40, lz); speed = 3; }
      else if (mode === "won") { from.applyAxisAngle(V(0, 1, 0), Math.sin(clock * 0.35) * 0.35); speed = 2; }
      else if (mode === "twist") { from = clock < 1.5 ? from : V(Math.sin(clock * 0.4) * 160, 330 * s, 760 * s); to = V(0, 40, 0); speed = 2.2; }
      else if (mode === "dead") { const m = f.me, p = V(m.x.at(-1)! - MID, 0, m.y.at(-1)! - MID); from.lerp(p, 0.16); to.lerp(p, 0.3); speed = 4; }
      else if (mode === "rewind") { from.multiplyScalar(1.12); speed = 6; }
    }
    this.glide(from, to, dt, speed, look);
  }
  private glide(from: THREE.Vector3, to: THREE.Vector3, dt: number, speed: number, look: Look) {
    const c = this.camera, k = look.calm ? 1 : 1 - Math.exp(-dt * speed); if (c.near !== 10) { c.near = 10; c.far = 6000; c.updateProjectionMatrix(); this.from.setLength(Math.min(this.from.length(), 4000)); }
    this.from.lerp(from, k); this.to.lerp(to, k); c.position.copy(this.from);
    if (!look.calm && look.shake > 0) c.position.add(V(Math.sin(look.t * 91 + look.shake * 40), 0, Math.cos(look.t * 77 + look.shake * 50)).multiplyScalar(look.shake * 14));
    c.lookAt(this.to); c.updateMatrixWorld();
  }
}
