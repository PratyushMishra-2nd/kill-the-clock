// Small helpers shared by everything solid.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { INK } from "../boss.ts";
import { stamp } from "../draw.ts";

export const TAU = Math.PI * 2, HIGH = 17;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), ease = (k: number) => { const q = Math.min(1, Math.max(0, k)); return q * q * (3 - 2 * q); };
/** A thin violet light around the edge of a shape, so that it stands out from a dark floor. */
export function rim<T extends THREE.Material>(m: T): T {
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "outgoingLight += vec3(.2, .16, .36) * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);\n#include <opaque_fragment>"); };
  m.customProgramCacheKey = () => "rim"; return m;
}
export const solid = (color: string, rough = 0.45, metal = 0) => rim(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
/** Light that only adds, painted by `paint` on a flat square. */
export function shine(paint: (c: CanvasRenderingContext2D) => void) {
  const t = new THREE.CanvasTexture(stamp(64, paint) as HTMLCanvasElement); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
}
export const lying = (w: number, h: number) => new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2);
/** For large flat things: full colour, no shine, soft shadows. */
export const flat = (o: { color?: string; map?: THREE.Texture; transparent?: boolean }) => new THREE.MeshLambertMaterial({ ...o, emissive: o.map ? "#fff" : o.color, emissiveMap: o.map ?? null, emissiveIntensity: 0.52 });
/** Joins shapes into one, each in its own colour. */
export function join(...parts: [THREE.BufferGeometry, string][]) {
  return mergeGeometries(parts.map(([g, color]) => {
    const p = g.index ? g.toNonIndexed() : g; p.deleteAttribute("uv"); const c = new THREE.Color(color), n = p.getAttribute("position").count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    return p.setAttribute("color", new THREE.BufferAttribute(a, 3));
  }))!;
}
/** A flat outline (x, z pairs) given thickness, lying on the floor with its top at `y`. */
export function plate(points: number[], depth: number, y: number, bevel = 4) {
  const s = new THREE.Shape(Array.from({ length: points.length / 2 }, (_, i) => new THREE.Vector2(points[i * 2], points[i * 2 + 1])));
  return new THREE.ExtrudeGeometry(s, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 }).rotateX(Math.PI / 2).translate(0, y, 0);
}
/** Paints a ball so that every side looks like the flat bullet: bright heart, colour, dark edge. */
export function matcap(heart: string, color: string) {
  const t = new THREE.CanvasTexture(stamp(128, c => { const g = c.createRadialGradient(0, 0, 4, 0, 0, 64); g.addColorStop(0, heart); g.addColorStop(0.36, heart); g.addColorStop(0.46, color); g.addColorStop(0.72, color); g.addColorStop(0.8, INK); c.fillStyle = g; c.fillRect(-64, -64, 128, 128); }) as HTMLCanvasElement);
  t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshMatcapMaterial({ matcap: t });
}
/** Many copies of one shape, drawn together. Call `start`, `add` for each, then `done`. */
export class Many {
  readonly mesh: THREE.InstancedMesh; private n = 0; private m: Float32Array; private color = new THREE.Color();
  constructor(scene: THREE.Object3D, g: THREE.BufferGeometry, mat: THREE.Material, max: number, private tinted = false, shadow = false) {
    this.mesh = new THREE.InstancedMesh(g, mat, max); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.m = this.mesh.instanceMatrix.array as Float32Array; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (tinted) this.mesh.setColorAt(0, this.color); scene.add(this.mesh);
  }
  start() { this.n = 0; }
  private tint(color?: string | THREE.Color) { if (color && this.tinted) this.mesh.setColorAt(this.n, this.color.set(color)); this.n++; }
  /** `turn` spins it on the floor; `tall` stretches it upwards. */
  add(x: number, y: number, z: number, s = 1, turn = 0, color?: string | THREE.Color, tall = s) {
    if (this.n >= this.mesh.instanceMatrix.count) return; const m = this.m, k = this.n * 16, co = turn ? Math.cos(turn) * s : s, si = turn ? Math.sin(turn) * s : 0;
    m[k] = co; m[k + 1] = 0; m[k + 2] = -si; m[k + 4] = 0; m[k + 5] = tall; m[k + 6] = 0; m[k + 8] = si; m[k + 9] = 0; m[k + 10] = co; m[k + 12] = x; m[k + 13] = y; m[k + 14] = z; m[k + 15] = 1; this.tint(color);
  }
  /** Like `add`, but pulled out to `long` times its length in the direction it points. */
  dart(x: number, y: number, z: number, s: number, long: number, turn: number, color?: string | THREE.Color) {
    if (this.n >= this.mesh.instanceMatrix.count) return; const m = this.m, k = this.n * 16, a = Math.cos(turn), b = Math.sin(turn), l = s * long;
    m[k] = a * l; m[k + 1] = 0; m[k + 2] = -b * l; m[k + 4] = 0; m[k + 5] = s; m[k + 6] = 0; m[k + 8] = b * s; m[k + 9] = 0; m[k + 10] = a * s; m[k + 12] = x; m[k + 13] = y; m[k + 14] = z; m[k + 15] = 1; this.tint(color);
  }
  /** Like `add`, but tipped over by `lean` as well: for loose pieces. */
  tumble(x: number, y: number, z: number, s: number, turn: number, lean: number, color?: string | THREE.Color) {
    if (this.n >= this.mesh.instanceMatrix.count) return; const m = this.m, k = this.n * 16, a = Math.cos(turn), b = Math.sin(turn), c = Math.cos(lean), d = Math.sin(lean);
    m[k] = a * s; m[k + 1] = 0; m[k + 2] = -b * s; m[k + 4] = b * d * s; m[k + 5] = c * s; m[k + 6] = a * d * s; m[k + 8] = b * c * s; m[k + 9] = -d * s; m[k + 10] = a * c * s; m[k + 12] = x; m[k + 13] = y; m[k + 14] = z; m[k + 15] = 1; this.tint(color);
  }
  put(o: THREE.Object3D, color?: string) { if (this.n >= this.mesh.instanceMatrix.count) return; o.updateMatrix(); o.matrix.toArray(this.m, this.n * 16); this.tint(color); }
  done() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; if (this.tinted) this.mesh.instanceColor!.needsUpdate = true; }
}
