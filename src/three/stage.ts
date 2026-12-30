// Draws the game in 3D. The rules stay flat: arena (x, y) is floor (x, z), and nothing here changes the fight.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { INK, LOOKS } from "../boss.ts";
import { CROWD, GRID, part, type Crown } from "../crown.ts";
import { floor, hue, orb, stamp, type Scene as Look } from "../draw.ts";
import { BOSS_R, DROP_TIME, Fight, HAND_R, HZ, LOOP, MID, SAVE, SHOT_SPEED, SIZE, handAngle, killer, place, type Self, YOU } from "../sim.ts";
import { IMPACT, REACH, STOP, dice, type Wall } from "../wall.ts";
import type { Act } from "../act.ts";
import { direct, perform, type Direction } from "./acts.ts";
import { Army, extra } from "./army.ts";
import { Clock } from "./clock.ts";
import { BACK, LANDED, type Home } from "../home.ts";
import type { Rubble } from "../rubble.ts";
import { LEAP, type Bite } from "../bite.ts";
import { Logo } from "./logo.ts";
import { HIGH, Many, TAU, V, ease, flat, join, lying, matcap, shine, solid } from "./kit.ts";

const MANY = 9000, PEGS = 120, BEAT = 0.5, CELL = 900;
export interface Frame { look: Look; dt: number; mode: string; clock: number; wall: Wall | null; crown: Crown | null; crowned: boolean; bite?: Bite | null; home?: Home | null; rubble?: Rubble | null; act?: Act | null; hover: { x: number; y: number } | null }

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
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(34, 1, 10, 6000);
  base = { from: V(0, 1500, 800), to: V(0, 0, 15) }; from = V(0, 1500, 800); to = V(0, 0, 15); wide = 1;
  /** 1 while time runs backwards, when the light turns cold */ mood = 0;
  logo: Logo | null = null; /** the clock has just eaten the button, and spits the crumbs */ fed = false; set = new THREE.Group(); built = ""; clock!: Clock; ghost: Clock | null = null; gears: THREE.Object3D[] = []; coins: THREE.Mesh[] = []; demo: Fight | null = null; stand = 0; crownBig = 1;
  army: Army; beams: THREE.Group[] = []; aura = new THREE.Mesh(new THREE.TorusGeometry(REACH, 2, 8, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffd45e" })); warns: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>[] = []; glow = new THREE.PointLight("#ffb74a", 0, 1400, 0.6); sun = new THREE.DirectionalLight("#fff2dc", 1.9);
  bullets: Many; struck: Many; red: Many; gold: Many; shots: Many; rockets: Many; bits: Many; strips: Many; pegs: Many; trail: Many; drops: Many; halos: Many; tails: Many; rings: Many; crowdies: Many; tiles: Many; mine: Many; theirs: Many; motes: Many; horizon = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.MeshBasicMaterial({ color: "#ffb35c", side: THREE.BackSide })); prints: Many; danger: Many; lumps: Many; plan: Direction = {}; scraps: Many[]; paint = new Map<string, THREE.Color>(); all: Many[];
  tint = new THREE.Color(); slow = 0; sharp = Math.min(devicePixelRatio || 1, 1.5); size = [1, 1];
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
    const cog = join([new THREE.CylinderGeometry(7, 7, 4, 10), "#fff"], ...[0, 1, 2, 3].map((i): [THREE.BufferGeometry, string] => [new THREE.BoxGeometry(18, 4, 3.6).rotateY(i * Math.PI / 4), "#fff"]), [new THREE.CylinderGeometry(3, 3, 4.4, 8), INK]);
    this.scraps = [cog, new THREE.BoxGeometry(12, 4, 7), new THREE.CylinderGeometry(2, 2, 16, 6).rotateZ(Math.PI / 2), new THREE.DodecahedronGeometry(5)].map((g, i) => new Many(s, g, i ? new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.25 }) : painted(), 3100, true, true));
    this.prints = new Many(s, new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2).scale(5, 1, 9), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 300, true); this.danger = new Many(s, new THREE.RingGeometry(0.94, 1, 56).rotateX(-Math.PI / 2), basic(), 24, true); this.lumps = new Many(s, ball, basic(), 60, true);
    this.motes = new Many(s, small, basic(), MANY, true); s.add(this.horizon);
    this.all = [this.motes, this.prints, this.danger, this.lumps, ...this.scraps, this.bullets, this.struck, this.red, this.gold, this.shots, this.rockets, this.bits, this.strips, this.pegs, this.trail, this.drops, this.halos, this.tails, this.rings, this.crowdies, this.tiles, this.mine, this.theirs];
    for (let i = 0; i < 3; i++) { const w = new THREE.Mesh(new THREE.TorusGeometry(100, 4, 8, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ff5d73", transparent: true })); this.warns.push(w); s.add(w); }
    for (let i = 0; i < 6; i++) { // a burning hand: dark edge, red, white heart
      const g = new THREE.Group(); [[INK, HAND_R * 2, 6, -3], ["#ff3d57", 13, 10, 0], ["#ffe1e5", 4, 4, 5]].forEach(([color, w, h, y]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, h as number, w as number).translate(0.5, y as number, 0), new THREE.MeshBasicMaterial({ color: color as string, transparent: true })); g.add(m); }); const g2 = new THREE.Mesh(lying(1, 90).translate(0.5, -6, 0), shine(c => { const g = c.createLinearGradient(0, -32, 0, 32); g.addColorStop(0, "rgba(255,61,87,0)"); g.addColorStop(0.5, "rgba(255,61,87,.6)"); g.addColorStop(1, "rgba(255,61,87,0)"); c.fillStyle = g; c.fillRect(-32, -32, 64, 64); })); g.add(g2); this.beams.push(g); s.add(g);
    }
    s.add(this.aura);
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
  pace(dt: number) {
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

  build(index: number) {
    const key = String(index); if (key === this.built) return; const first = !this.built; this.built = key;
    this.set.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); for (const x of [m.material].flat()) { (x as THREE.MeshStandardMaterial | undefined)?.map?.dispose(); x?.dispose(); } }); this.set.clear();
    const look = LOOKS[index]!; this.scene.background = new THREE.Color(look.back);
    const round = new THREE.Shape(), a = 412, q = 34; round.absarc(-a + q, -a + q, q, Math.PI, 1.5 * Math.PI); round.absarc(a - q, -a + q, q, 1.5 * Math.PI, TAU); round.absarc(a - q, a - q, q, 0, 0.5 * Math.PI); round.absarc(-a + q, a - q, q, 0.5 * Math.PI, Math.PI);
    const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(round, { depth: 46, bevelSize: 6, bevelThickness: 6, bevelSegments: 4 }).rotateX(Math.PI / 2).translate(0, -7, 0), flat({ color: look.line })); slab.receiveShadow = true;
    const art = new THREE.CanvasTexture(stamp(1024, c => { c.scale(1.28, 1.28); c.translate(-MID, -MID); c.beginPath(); c.roundRect(0, 0, SIZE, SIZE, 28); c.clip(); c.fillStyle = look.arena; c.fillRect(0, 0, SIZE, SIZE); floor(c, index, look.line); for (let r = 160; r < 400; r += 90) { c.strokeStyle = look.line; c.lineWidth = 3; c.beginPath(); c.arc(MID, MID, r, 0, 7); c.stroke(); } const v = c.createRadialGradient(MID, MID, 230, MID, MID, 560); v.addColorStop(0, "rgba(5,0,15,0)"); v.addColorStop(1, "rgba(5,0,15,.5)"); c.fillStyle = v; c.fillRect(0, 0, SIZE, SIZE); }) as HTMLCanvasElement);
    art.colorSpace = THREE.SRGBColorSpace; art.anisotropy = 8;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2), flat({ map: art, transparent: true })); top.receiveShadow = true; top.position.y = 0.4;
    this.clock = new Clock(index); this.set.add(slab, top, this.clock.group); this.ghost = index === 5 || index === 6 ? new Clock(6, true) : null; if (this.ghost) this.set.add(this.ghost.group);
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
  around(i: number) {
    const cone = (r: number, h: number, y: number) => new THREE.ConeGeometry(r, h, 9).translate(0, y, 0), book = (w: number, y: number, x: number) => new THREE.BoxGeometry(w, 20, 64).rotateY(x).translate(x * 20, y, 0);
    const shape = i === 0 ? join([new THREE.TorusGeometry(34, 13, 8, 9).rotateX(Math.PI / 2), "#6b2f86"]) : i === 1 ? join([cone(46, 80, 60), "#2c7a5f"], [cone(36, 70, 105), "#379670"], [new THREE.CylinderGeometry(9, 9, 40, 8), "#7a4420"]) : i === 2 ? join([new THREE.BoxGeometry(48, 48, 48), "#2b5fa8"], [new THREE.BoxGeometry(24, 52, 24), "#4ff0c0"])
      : i === 3 ? join([new THREE.OctahedronGeometry(38).scale(0.7, 1.2, 0.7), "#a8456a"]) : i === 4 ? join([book(90, 0, 0.2), "#8a4a2a"], [book(80, 21, -0.3), "#c08a4a"], [book(84, 42, 0.1), "#5e3420"]) : join([new THREE.OctahedronGeometry(9), "#ffffff"]);
    const night = i > 4, n = night ? 260 : 60, m = new Many(this.set, shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: night ? "#b9a8ff" : "#000", emissiveIntensity: 0.9 }), n); m.start();
    for (let k = 0; k < n; k++) { const a = k * 2.39996, r = night ? 560 + (k * 97) % 1900 : 600 + (k * 71) % 760; m.add(Math.cos(a) * r, night ? -500 + (k * 53) % 480 : -130 - (k * 37) % 90, Math.sin(a) * r, 0.6 + (k * 0.618 % 1) * 0.9, k); } m.done();
  }

  render(f: Fight, v: Frame) {
    const { look, dt, mode, clock, wall, crown } = v, title = mode === "title" || mode === "bite"; this.pace(dt);
    this.build(crown ? YOU : f.index);
    for (const m of this.all) m.start(); this.army.start(); for (const b of this.beams) b.visible = false; for (const w of this.warns) w.visible = false; this.horizon.visible = false;
    for (const g of this.gears) g.rotation.y += dt * 0.12 * (look.calm ? 0 : g.userData.turn); this.set.visible = true;
    this.mood += ((!crown && f.dir < 0 || mode === "turn" ? 1 : 0) - this.mood) * Math.min(1, dt * 6); this.sun.color.set("#fff2dc").lerp(this.tint.set("#5fd6ff"), this.mood); this.sun.intensity = 1.9 - this.mood * 0.5;
    if (title && !this.logo && (!document.fonts || document.fonts.check('40px "Lilita One"'))) this.scene.add((this.logo = new Logo()).group);
    if (this.logo) { this.logo.group.visible = title; if (title) this.logo.update(clock, v.bite ?? null, look.calm); }
    this.plan = v.act ? direct(this, v.act, look) : {};
    if (crown) this.battle(crown, look, dt);
    else {
      if (title) { if (this.demo?.index !== f.index || this.demo.level.name === "You" && this.demo.level.bullets.length !== f.level.bullets.length) this.demo = demo(f.index); f = this.demo; }
      this.fight(f, v, title);
    }
    if (v.rubble) this.litter(v.rubble, f.index); this.burst(look); for (const m of this.all) m.done(); this.army.done();
    if (!crown) this.shoot(f, look, dt, mode, clock, wall, v.act);
    this.renderer.render(this.scene, this.camera);
  }
  /** Loose pieces in the colours of clock `index`. */
  litter(r: Rubble, index: number, fade = 1) {
    const k = LOOKS[index]!, colors = [k.body, "#ffcf4a", k.ink, "#ffffff", k.line, "#c9c2d8"].map(c => { let q = this.paint.get(c); if (!q) this.paint.set(c, q = new THREE.Color(c)); return q; });
    for (let i = 0; i < r.n; i++) { const o = i * 6, x = r.p[o]!, y = r.p[o + 1]!, z = r.p[o + 2]!; if (y < -700) continue; const s = (0.6 + dice(i, 7) * 0.75) * fade; if (s > 0.02) this.scraps[i % 4]!.tumble(x, y, z, s, i * 1.7 + (x + z) * 0.03, dice(i, 8) * 0.9 + (y > 40 ? y * 0.05 : 0), colors[(i >> 2) % 6]); }
  }
  burst(look: Look) {
    for (const r of look.fx?.rings ?? []) if (r.age > 0) { const k = r.age / r.life; this.rings.add(r.x - MID, 5 + k * 12, r.y - MID, r.size * (1 - (1 - k) ** 3), 0, this.tint.set(r.color).multiplyScalar(0.7 * (1 - k))); }
    for (const b of look.fx?.bits ?? []) { const k = b.age / b.life, up = 20 + 4 * k * (1 - k) * (40 + (b.turn * 37) % 1 * 150); if (b.shape === "dot") this.bits.add(b.x - MID, up, b.y - MID, b.size * (1 - k), 0, b.color); else this.strips.add(b.x - MID, up * 1.6, b.y - MID, b.size, b.turn, b.color); }
  }
  fight(f: Fight, { look, dt, mode, clock, wall, hover, bite, home, act }: Frame, title: boolean) {
    const l = title ? { ...f.level, x: MID, y: MID } : f.level, t = title ? clock % LOOP : look.t, calm = look.calm, twist = mode === "twist", beat = calm ? 0 : (1 - (t % BEAT) / BEAT) ** 3, still = look.dead && !look.rewinding, gone = !!look.gone, scream = wall && !calm && wall.phase !== "impact" ? wall.phase === "scream" ? Math.sin(Math.min(1, wall.clock / 1.5) * Math.PI) : wall.phase === "dash" ? 0 : 0.22 : twist && !calm ? Math.max(0, Math.sin((clock - 3) * 3.4)) * (clock > 3 && clock < 3.92 ? 1 : 0) : 0;
    const p = bite?.pose; this.stand += ((title ? 1 : 0) - this.stand) * (1 - Math.exp(-dt * 7)); if (this.stand < 0.002) this.stand = 0;
    const apart = twist ? ease((clock - 3.2) / 0.9) * 170 : 0, m = f.me, mouse = title && hover ? this.pick(hover.x, hover.y) : null, eyes = mouse ? { x: mouse.x - MID, z: mouse.y - MID } : title ? undefined : { x: m.x[Math.min(m.x.length - 1, Math.round(t * HZ))]! - MID, z: m.y[Math.min(m.y.length - 1, Math.round(t * HZ))]! - MID };
    this.clock.update(dt, { x: l.x - MID + apart, z: l.y - MID, t: wall ? t + wall.clock * scream : t, hp: title || twist ? 1 : f.hp(t) / l.hp, army: title || twist ? 0 : Math.max(0, f.promise - f.pastDamage(t)) / l.hp, hurt: calm ? 0 : look.hurt, beat, crack: look.crack ?? 0, gone: gone || twist, mend: twist && clock > 1.5 ? (clock - 1.5) / 1.5 : undefined, scream, ...(act && this.plan.pose), ...(mode === "turn" && { aim: -t / LOOP * TAU + ease(clock / 1.5) ** 2 * TAU * 4, maw: Math.sin(Math.min(1, clock / 1.4) * Math.PI) * 0.8, squash: calm ? 0 : Math.sin(clock * 26) * 0.07, scream: clock * 0.2 }), stand: p ? this.stand = p.stand : this.stand, size: title ? 1.15 : 1, eyes, ...(p && { z: p.z, up: p.up, size: p.size, maw: p.maw, squash: p.squash, scream: p.shiver * 0.3 }), ...(wall?.phase === "impact" && !calm && wall.clock > STOP && { up: Math.abs(Math.sin((wall.clock - STOP) * 6.5)) * 190 * Math.exp((STOP - wall.clock) * 2.4), squash: 0.45 * Math.exp((STOP - wall.clock) * 3.2) * Math.cos((wall.clock - STOP) * 16) }), ...(home && { hp: 0.02, hurt: home.full * (0.5 + Math.sin(clock * 40) * 0.5), size: 1 + home.full * 0.55 + (clock > LANDED && !calm ? Math.sin(clock * 90) * 0.05 : 0), maw: clock > 3 ? home.full * 1.1 : 0, squash: home.full * 0.14 * Math.sin(clock * 23), crack: home.full * 1.3 }), ...(wall?.phase === "scream" && { maw: Math.min(1.15, scream * 1.5) }) });
    this.clock.group.visible = !(act && this.plan.hideClock);
    if (this.ghost) { const g = l.ghost, on = twist ? clock > 3.2 : !title && !!g && t < g.gone && !gone; this.ghost.group.visible = on; if (on) this.ghost.update(dt, { x: twist ? -apart : g!.x - MID, z: 0, t, hp: 0, beat, scream, eyes }); }
    l.orbs.forEach((o, i) => { const c = this.coins[i]!; c.visible = !title && !twist && !(act && !act.selves) && f.orbThere(i, t); c.position.set(o.x - MID, 20 + Math.sin(t * 4 + i) * 5, o.y - MID); c.rotation.x = 0.35 + Math.sin(t * 3) * 0.15; });

    if (act) perform(this, act, look);
    const shown = act && !act.selves ? [f.me] : bite ? [] : title ? f.past.slice(0, 1 + Math.floor(clock / 1.1)) : f.everyone;
    shown.forEach((s, i) => {
      const me = s === m, color = me ? "#ffffff" : s.gold ? "#ffd45e" : hue(i), k = Math.floor(t * HZ), nudge = me ? look.wall : undefined;
      if (!(me && still)) this.army.add(s, i, me ? Math.min(t, f.t) : t, act && !me ? act : l, color, me, nudge?.dx, nudge?.dy);
      if (k < s.x.length && !wall && !act) for (let j = 1; j < 6; j++) { const q = k + (s.back ? j : -j) * 3; if (q >= 0 && q < s.x.length && (s.born ?? 0) <= t) this.trail.add(s.x[q]! - MID, HIGH - 5, s.y[q]! - MID, 11 - j * 1.5, 0, color); }
      if (!act) for (const shot of s.shots) {
        if (shot.t > t) break; if (shot.hit < t || shot.kind === "storm") continue;
        const dx = l.x - shot.x, dy = l.y - shot.y, d = Math.hypot(dx, dy) || 1, far = (shot.back ? shot.hit - t : t - shot.t) * SHOT_SPEED, x = shot.x + dx / d * far - MID, z = shot.y + dy / d * far - MID, a = -Math.atan2(dy, dx);
        if (shot.kind === "rocket" || shot.kind === "drop") { const z0 = shot.kind === "drop" ? 0.7 : 1, up = HIGH + Math.sin(Math.min(1, far / d) * Math.PI) * 70; [["#ffffff", 14], ["#ffd45e", 12], ["#ff9d2e", 9]].forEach(([c, r], j) => this.rockets.add(x - dx / d * 11 * j, up, z - dy / d * 11 * j, r as number * z0, 0, c as string)); this.halos.add(x, up - 8, z, 120 * z0, 0, "#ff8a2e"); }
        else for (const side of shot.kind === "triple" ? [-10, 0, 10] : [0]) this.shots.add(x - dy / d * side, HIGH + this.stand * far / d * 70, z + dx / d * side, 1, a, color), this.tails.add(x - dy / d * side, HIGH - 3 + this.stand * far / d * 70, z + dx / d * side, 1, a, color);
      }
    });
    if (title) this.fed = mode === "bite";
    if (title || twist) { this.crowd(null, dt, calm); return; }
    const ring = l.bullets[0]!.t0; if (t >= ring) this.fed = false;
    if (this.fed && t > 0.35) { // the crumbs land exactly where the first bullets begin
      const k = ease((t - 0.35) / (ring - 0.35)); for (const b of l.bullets) { if (b.t0 > ring) break; const [x, y] = place(b, ring); this.bullets.add((x - MID) * k, HIGH + Math.sin(k * Math.PI) * 190, (y - MID) * k, b.r * (0.5 + k / 2)); }
    }
    if (home) home.each((x, y, r, gold) => { const X = x - MID, Z = y - MID, d = Math.hypot(X, Z), up = HIGH + (clock > BACK ? Math.max(0, d - 60) * 0.12 : 0); if (gold < 0.5) this.bullets.add(X, up, Z, r); else this.gold.add(X, up, Z, r / 5.6); });
    if (!gone && !wall && !home && (!act || act.bullets)) {
      const odd = f.dir < 0; if (odd && !calm) for (let i = 0; i < 4; i++) { const k = ((20 - t) * 0.55 + i / 4) % 1; this.rings.add(l.x - MID, 4, l.y - MID, 620 - k * 540, 0, this.tint.set("#5ce1e6").multiplyScalar(0.18 * Math.sin(k * Math.PI))); } // time drains into the clock
      const quake = mode === "turn" && !calm ? 1 + clock * 4 : 0;
      for (const b of l.bullets) { if (b.t0 > t) break; if (b.t1 < t) continue; const [x0, y0] = place(b, t), x = x0 + Math.sin(clock * 70 + b.a * 9) * quake, y = y0 + Math.cos(clock * 63 + b.a * 7) * quake, hit = still && look.killer === b; if (Math.abs(x - MID) > 405 || Math.abs(y - MID) > 405) continue; if (odd) { const [a, c] = place(b, t + 0.05); this.tails.add(x - MID, HIGH - 2, y - MID, 1.7, -Math.atan2(y - c, x - a), "#5ce1e6"); } (hit ? this.struck : this.bullets).add(x - MID, HIGH, y - MID, b.r * (hit ? 1.7 : still ? 0.8 : b.r > 12 ? 0.96 + Math.sin(t * 25) * 0.04 : 1)); }
      l.hands.forEach((h, i) => {
        if (t < h.on - 1) return; const g = this.beams[i]!, a = handAngle(h, t), co = Math.cos(a), si = Math.sin(a), ox = h.x - MID, oz = h.y - MID, edge = Math.min(co ? ((co > 0 ? 396 : -396) - ox) / co : 1e9, si ? ((si > 0 ? 396 : -396) - oz) / si : 1e9), warn = t < h.on;
        g.visible = true; g.position.set(ox + co * BOSS_R, HIGH, oz + si * BOSS_R); g.rotation.y = -a; g.scale.set(Math.max(1, Math.min(h.length, edge) - BOSS_R), 1, warn ? 0.35 : 1);
        g.children.forEach((c, j) => { c.visible = !warn || j === 1; if (j === 3) return; const x = (c as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material; x.opacity = warn ? 0.35 + Math.sin(t * 20) * 0.2 : 1; if (j === 1) x.color.set(still && look.killer === h ? "#ffffff" : "#ff3d57"); });
      });
      l.volleys.filter(v => t < v.t && t > v.t - 0.4).slice(0, 3).forEach((v, i) => { const w = 1 - (v.t - t) / 0.4, r = this.warns[i]!; r.visible = true; r.position.set(v.x - MID, 8, v.y - MID); r.scale.setScalar(1.05 - w * 0.12); r.material.opacity = 0.3 + w * 0.7; });
    }
    if (!act || act.selves) for (const d of f.drops(t)) { const left = d.t0 + DROP_TIME - t; if (left < 1.5 && Math.floor(left * 8) % 2) continue; this.drops.add(d.x - MID, 12 + Math.sin(t * 7) * 4, d.y - MID, 1, t * 2, hue(d.from)); this.rockets.add(d.x - MID, 26 + Math.sin(t * 7) * 4, d.y - MID, 8, 0, "#ffffff"); }
    const doom = mode === "play" ? f.doomed(t) : null; if (doom && doom.t - t < 4) { // where past you is about to die, and the bullet that does it
      const k = doom.t - t, x = doom.x - MID, z = doom.y - MID; this.danger.add(x, 5, z, SAVE, 0, "#ffd45e"); this.danger.add(x, 6, z, SAVE + k * 70, 0, "#ffffff"); this.halos.add(x, 4, z, 190, 0, "#ffd45e");
      const b = killer(l, doom.x, doom.y, doom.t); if (b && "r0" in b && b.t0 <= t) { const [bx, by] = place(b, t); this.halos.add(bx - MID, HIGH, by - MID, 120, 0, "#ffffff"); this.rings.add(bx - MID, HIGH, by - MID, 24, 0, "#ffffff"); }
    }
    const left = Math.ceil((1 - t / LOOP) * PEGS), late = t > LOOP - 5; // the wall of time around the edge falls away
    if (!gone && !this.plan.bare) for (let i = 0; i < left; i++) { const p = (i + 0.5) / PEGS * 4, side = Math.floor(p), u = (p - side) * 770 - 385, [x, z] = [[u, -400], [400, u], [-u, 400], [-400, -u]][side]!; this.pegs.add(x!, 6 + (late && !calm ? beat * 8 : 0), z!, 1, side % 2 ? Math.PI / 2 : 0, late ? "#ffb62e" : "#fff0d0"); }
    this.crowd(wall, dt, calm);
  }

  /** The sea of bullets you dash through, and the gold ball you make of it. */
  crowd(w: Wall | null, dt: number, calm: boolean) {
    this.glow.intensity = 0; this.glow.position.set(0, 160, 0); this.aura.visible = false; if (!w) return;
    const { xy, clock: c, phase, level: l } = w, X = l.x - MID, Z = l.y - MID, after = phase === "impact" ? Math.max(0, c - STOP) : 0;
    const swell = (x: number, y: number) => { const d = Math.hypot(x - w.x, y - w.y); return calm ? 0 : Math.min(1, Math.max(0, (d - 60) / 160)) * (14 + Math.sin(x * 0.021 + c * 1.7) * 9 + Math.cos(y * 0.024 - c * 1.3) * 9); };
    if (after < 0.8) for (let i = 0; i < w.n; i++) {
      if (w.hit[i]! < 1e5) continue; const x = xy[i * 2]!, y = xy[i * 2 + 1]!;
      if (phase === "scream") { const from = l.ghost && x < MID ? l.ghost : l, dx = x - from.x, dy = y - from.y, k = Math.min(1, Math.max(0, (c - 0.15 - Math.hypot(dx, dy) / 900) / 0.4)), q = 1 - (1 - k) ** 3; if (k > 0) this.red.add(from.x + dx * q - MID, HIGH + swell(x, y) * q + Math.sin(k * Math.PI) * 120, from.y + dy * q - MID); continue; }
      if (!after) { this.red.add(x - MID, HIGH + swell(x, y), y - MID); continue; }
      const dx = x - l.x, dy = y - l.y, d = Math.hypot(dx, dy) || 1, v = Math.max(0, after - d / 2600) * (900 + (i * 0.618 % 1) * 700); // whatever is left is blown away
      this.red.add(x - MID + dx / d * v, HIGH + v * 0.35 * (0.4 + i * 0.377 % 1), y - MID + dy / d * v, 1 - after / 0.8);
    }
    const x = w.x - MID, z = w.y - MID;
    if (phase === "dash") {
      this.aura.visible = true; this.aura.position.set(x, 9, z); this.halos.add(x, 8, z, REACH * 4.4, 0, "#ffb020"); const speed = Math.hypot(w.vx, w.vy);
      if (speed > 60) for (let j = 1; j < 9; j++) this.trail.add(x - w.vx * j * 0.012, HIGH, z - w.vy * j * 0.012, 13 - j, 0, j % 2 ? "#ffffff" : "#ffd45e");
    }
    if (phase !== "impact" || c < STOP) { const m = w.mass; for (let j = 0; j < w.caught; j++) this.gold.add(w.bits[j * 4]! - MID, Math.max(6, m.h + w.rise[j]! * m.size), w.bits[j * 4 + 1]! - MID, 1.15); if (w.caught && phase !== "dash") { this.halos.add(m.x - MID, m.h, m.y - MID, m.size * 5, 0, "#ffb020"); this.glow.position.set(m.x - MID, m.h + 60, m.y - MID); this.glow.intensity = 4; } return; }
    const k = after / (IMPACT - STOP); // the ball bursts on the clock
    for (let j = 0; j < w.caught; j++) {
      const a = dice(j, 1) * TAU, v = 160 + dice(j, 2) * 1250, up = 150 + dice(j, 3) * 1000, y = 60 + up * after - 1500 * after * after, d = v * after * (1 - after * 0.25);
      this.gold.add(X + Math.cos(a) * d, y > 8 ? y : 8 + Math.abs(Math.sin(after * 9 + j)) * 26 * (1 - k), Z + Math.sin(a) * d, 1.3 * (1 - k * k));
    }
    if (!calm) for (let j = 0; j < 14; j++) this.halos.add(X, 20 + j * 55 * Math.min(1, after * 9), Z, (230 + w.share * 500) * (1 - k) ** 2, 0, j % 2 ? "#ffd45e" : "#fff"); // a pillar of light
    this.glow.intensity = 14 * (1 - k) ** 2;
  }

  /** You are the clock, and every life you ever played has come. */
  battle(k: Crown, look: Look, dt: number) {
    this.aura.visible = false; this.glow.intensity = 0; if (this.ghost) this.ghost.group.visible = false; for (const c of this.coins) c.visible = false;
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
  city(t: number, look: Look) {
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
  shoot(f: Fight, look: Look, dt: number, mode: string, clock: number, w: Wall | null, act?: Act | null) {
    let from = this.base.from.clone(), to = this.base.to.clone(), speed = 5; const s = this.wide, lx = f.level.x - MID, lz = f.level.y - MID;
    if (mode === "title") { const a = look.calm ? 0 : Math.sin(clock * 0.25) * 0.4; from = V(Math.sin(a) * 1150 * s, 560 * s, Math.cos(a) * 1150 * s); to = V(0, 70, 0); speed = 2.4; }
    else if (mode === "bite") { if (clock < LEAP) { from = V(0, 330 * s, 1180 * s); to = V(0, 60, 60); speed = 3; } else speed = 5; }
    else if (!look.calm) {
      if (act) { const p = this.plan; if (p.from) from = p.from; if (p.to) to = p.to; speed = p.speed ?? 3; }
      else if (w) {
        const x = w.x - MID, z = w.y - MID, c = w.clock, dx = x - lx, dz = z - lz, d = Math.hypot(dx, dz) || 1;
        if (w.phase === "scream") { if (c < 0.95) { from = V(lx, 250 * s, lz + 330 * s); to = V(lx, 60, lz - 10); speed = 6; } }
        else if (w.phase === "dash") { from.lerp(V(x, 0, z), 0.14); to.lerp(V(x, 0, z), 0.2); speed = 6; }
        else if (w.phase === "impact") { from = V(lx + 190 * s, 330 * s, lz + 640 * s); to = V(lx, 75, lz); speed = 7; }
        else { from = V(x + dx / d * 420 * s, 330 * s, z + dz / d * 420 * s); to = V(lx + dx * 0.25, 90, lz + dz * 0.25); speed = 5; }
      } else if (mode === "finish") {
        if (clock < BACK) { from = V(lx + 150, 300 * s, lz + 430 * s); to = V(lx, 40, lz); speed = 4; } // its face, then the whole sky of bullets, then its face again
        else if (clock < LANDED - 1.1) { const a = -0.5 + (clock - BACK) * 0.28; from = V(lx + Math.sin(a) * 1150 * s, 480 * s, lz + Math.cos(a) * 1150 * s); to = V(lx, 30, lz); speed = 2.6; }
        else { from = V(lx, 230 * s, lz + 470 * s); to = V(lx, 60, lz); speed = 2.4; }
      }
      else if (mode === "turn") { from = V(lx + 60, 330 * s, lz + 430 * s); to = V(lx, 40, lz); speed = 4; }
      else if (mode === "won") { from.applyAxisAngle(V(0, 1, 0), Math.sin(clock * 0.35) * 0.35); speed = 2; }
      else if (mode === "twist") { from = clock < 1.5 ? from : V(Math.sin(clock * 0.4) * 160, 330 * s, 760 * s); to = V(0, 40, 0); speed = 2.2; }
      else if (mode === "dead") { const p = V(f.here[0] - MID, 0, f.here[1] - MID); from.lerp(p, 0.16); to.lerp(p, 0.3); speed = 4; }
      else if (mode === "rewind") { from.multiplyScalar(1.12); speed = 6; }
    }
    this.glide(from, to, dt, speed, look);
  }
  glide(from: THREE.Vector3, to: THREE.Vector3, dt: number, speed: number, look: Look) {
    const c = this.camera, k = look.calm ? 1 : 1 - Math.exp(-dt * speed); if (c.near !== 10) { c.near = 10; c.far = 6000; c.updateProjectionMatrix(); this.from.setLength(Math.min(this.from.length(), 4000)); }
    this.from.lerp(from, k); this.to.lerp(to, k); c.position.copy(this.from);
    if (!look.calm && look.shake > 0) c.position.add(V(Math.sin(look.t * 91 + look.shake * 40), 0, Math.cos(look.t * 77 + look.shake * 50)).multiplyScalar(look.shake * 14));
    c.lookAt(this.to); c.updateMatrixWorld();
  }
}
