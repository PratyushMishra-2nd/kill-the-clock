// The scenery outside each arena. Everything added to `set` is thrown away, with its shapes and paints, when the arena changes.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LOOKS } from "../boss.ts";
import { Many, TAU, join } from "./kit.ts";

declare const PROPS: Record<string, string>; // name to base64 model, filled in by tools/build.ts; the format is in tools/props.ts
interface Model { at: Int16Array; order: Uint8Array | Uint16Array; paint: Uint8Array }
/** Where one copy stands: x, height of its foot, z, size of its longest side, turn, and height if it is stretched. */
type Spot = [x: number, y: number, z: number, size: number, turn?: number, tall?: number];
/** Repaints a model from `dark` to `light` by how bright it was, and keeps some of its own colour. */
interface Tone { dark: string; light: string; keep?: number }
type Part = [THREE.BufferGeometry, string];

export function unpack(data: string): Model | null {
  try {
    const b = Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer, [n, m] = new Uint16Array(b, 0, 2) as unknown as [number, number], wide = n > 256 ? 2 : 1, mid = 4 + n * 6, end = mid + m * wide;
    if (!n || !m || m % 3 || b.byteLength !== end + n * 3) return null;
    const order = wide === 2 ? new Uint16Array(b, mid, m) : new Uint8Array(b, mid, m); return order.some(k => k >= n) ? null : { at: new Int16Array(b, 4, n * 3), order, paint: new Uint8Array(b, end) };
  } catch { return null; }
}
let models: Map<string, Model> | null = null;
/** Every model, or null if they are missing or damaged. */
function load() {
  if (models || typeof PROPS !== "object") return models; const all = new Map<string, Model>();
  for (const [name, data] of Object.entries(PROPS)) { const m = unpack(data); if (!m) return null; all.set(name, m); }
  return models = all;
}
/** A new shape from a model, repainted. `flat` lays a standing model on its back. */
function shape(m: Model, { dark, light, keep = 0.2 }: Tone, flat = false) {
  const n = m.order.length, at = new Float32Array(n * 3), paint = new Float32Array(n * 3), a = new THREE.Color(dark), b = new THREE.Color(light), c = new THREE.Color(), own = new THREE.Color();
  m.order.forEach((k, i) => {
    for (let j = 0; j < 3; j++) at[i * 3 + j] = m.at[k * 3 + j]! / 32767;
    const [r, g, u] = [m.paint[k * 3]! / 255, m.paint[k * 3 + 1]! / 255, m.paint[k * 3 + 2]! / 255] as const; own.setRGB(r, g, u, THREE.SRGBColorSpace).multiplyScalar(0.45);
    c.copy(a).lerp(b, (r * 0.3 + g * 0.59 + u * 0.11) ** 1.6).lerp(own, keep).toArray(paint, i * 3);
  });
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(at, 3)).setAttribute("color", new THREE.BufferAttribute(paint, 3));
  if (flat) { g.rotateX(-Math.PI / 2); g.computeBoundingBox(); const q = g.boundingBox!; g.translate(0, -q.min.y, -(q.min.z + q.max.z) / 2); }
  g.computeVertexNormals(); return g;
}
/** Soft light without reflections: cheap, and as bright as the arena floor. */
function matte() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * .42;"); }; m.customProgramCacheKey = () => "matte"; return m;
}
const box = (x: number, y: number, z: number, w: number, h: number, d: number, turn = 0) => new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z);
/** Copies of one shape. Each is a little lighter or darker than the next. */
function copies(set: THREE.Object3D, g: THREE.BufferGeometry, spots: Spot[], vary = 0.12) {
  const m = new Many(set, g, matte(), spots.length, true), c = new THREE.Color(); m.start(); spots.forEach(([x, y, z, s, turn = 0, tall = s], k) => m.add(x, y, z, s, turn, c.setScalar(1 - vary * (k * 0.618 % 1)), tall)); m.done();
}
/** A round floor that fades into the dark, with a flat pattern on it. */
function ground(set: THREE.Object3D, i: number, y: number, near: string, ...marks: Part[]) {
  const g = new THREE.RingGeometry(0.1, 2700, 48, 9).rotateX(-Math.PI / 2).toNonIndexed(), at = g.getAttribute("position"), paint = new Float32Array(at.count * 3), a = new THREE.Color(near), b = new THREE.Color(LOOKS[i]!.back), c = new THREE.Color();
  for (let k = 0; k < at.count; k++) c.copy(a).lerp(b, Math.min(1, Math.max(0, (Math.hypot(at.getX(k), at.getZ(k)) - 800) / 1200))).toArray(paint, k * 3); g.setAttribute("color", new THREE.BufferAttribute(paint, 3)).deleteAttribute("uv");
  const m = new THREE.Mesh(mergeGeometries([g, join(...marks)])!, new THREE.MeshBasicMaterial({ vertexColors: true })); m.position.y = y; set.add(m);
}
/** The four big gears that stage.ts lets float outside: x, z, radius. */
export const GEARS = [[-760, -420, 260], [780, 300, 330], [650, -640, 170], [-690, 520, 200]] as const;
type Put = (name: string, tone: Tone, spots: Spot[], flat?: boolean) => void;

/** The arena is the clock on a bedside table, next to a giant's bed. */
function bedroom(set: THREE.Object3D, put: Put) {
  const y = -480, wood = { dark: "#2a0f3e", light: "#6a4082" }, cloth = { dark: "#2e1144", light: "#5f3c80", keep: 0.06 };
  ground(set, 0, y, "#341349", ...Array.from({ length: 13 }, (_, k): Part => [box(-1500 + k * 250, 2, 0, 9, 2, 2400), "#270c39"]));
  put("cabinetBedDrawerTable", wood, [[0, y, 0, 850, 0, 412], [40, y, -800, 700, 0, 350]]);
  put("bedSingle", cloth, [[-905, y, 0, 1700, 0, 1560]]); put("rugRound", { dark: "#3d1856", light: "#6d3f8c", keep: 0 }, [[800, y + 4, -140, 1000]]);
  put("lampRoundTable", { dark: "#5b3a66", light: "#f0c078", keep: 0.1 }, [[220, y + 345, -610, 210]]); put("lampRoundFloor", { dark: "#5b3a66", light: "#f0c078", keep: 0.1 }, [[780, y, 300, 660]]);
  put("books", { dark: "#3c1a55", light: "#9a72b8", keep: 0.25 }, [[-170, y + 345, -600, 180, 0.3], [720, y + 8, -290, 280, -0.5]]); put("pottedPlant", { dark: "#2b1440", light: "#5f8f8a", keep: 0.25 }, [[1010, y, -330, 560]]);
}
/** A clearing among tall pines. */
function forest(set: THREE.Object3D, put: Put) {
  const y = -205, leaf = { dark: "#0d3029", light: "#348468", keep: 0.12 }, trees: Spot[][] = [[], [], [], []], low: Spot[][] = [[], [], [], [], []];
  const free = (x: number, z: number, r: number) => (Math.abs(x) > 450 + r || Math.abs(z) > 450 + r) && GEARS.every(([a, b, q]) => Math.hypot(x - a, z - b) > q + r);
  for (let k = 0; k < 330; k++) {
    const a = k * 2.39996, r = 540 + (k * 71) % 1150, x = Math.cos(a) * r * 1.1, z = Math.sin(a) * r, far = Math.hypot(x, z), v = k * 0.618 % 1, s = far > 1000 ? 390 + v * 130 : 230 + v * 150;
    if (z > 380 || Math.abs(x) < 190 && z > -760 || !free(x, z, s * 0.2)) continue; trees[k % 4]!.push([x, y, z, s, k]);
  }
  for (let k = 0; k < 150; k++) { const a = k * 2.39996 + 1, r = 520 + (k * 53) % 520, x = Math.cos(a) * r, z = Math.sin(a) * r, s = 70 + (k * 0.618 % 1) * 80; if (free(x, z, s * 0.6) && trees.flat().every(t => Math.hypot(t[0] - x, t[2] - z) > s * 0.5 + 40)) low[k % 5]!.push([x, y, z, s, k]); }
  ground(set, 1, y, "#133f33", ...Array.from({ length: 26 }, (_, k): Part => [new THREE.CircleGeometry(70 + k * 37 % 90, 9).rotateX(-Math.PI / 2).translate(Math.cos(k * 2.4) * (560 + k * 83 % 700), 2 + k * 0.1, Math.sin(k * 2.4) * (560 + k * 83 % 700)), k % 2 ? "#1a4c3d" : "#0f362c"]));
  (["tree_pineDefaultA", "tree_pineRoundA", "tree_pineTallA", "tree_pineSmallB"] as const).forEach((name, k) => put(name, leaf, [...trees[k]!, ...(k === 1 ? [[780, y, 300, 370, 1] as Spot] : []), ...(k === 3 ? [[-760, y, -420, 300, 1] as Spot] : [])]));
  put("mushroom_tanGroup", { dark: "#3a2a18", light: "#c79a63", keep: 0.2 }, [...low[0]!, [-600, y, 60, 190, 1], [560, y, -330, 170, 2]]); put("stump_round", { dark: "#2b1d12", light: "#8f6a42", keep: 0.15 }, [...low[1]!, [-190, y, -590, 230, 0.4], [620, y, -160, 200, 2]]);
  put("plant_bushLarge", leaf, low[2]!); put("rock_largeA", { dark: "#12332c", light: "#5b7f72", keep: 0.05 }, [...low[3]!, ...low[4]!, [180, y, -600, 300, 1.2]]);
}
/** The arena is one chip on a huge board. */
function circuit(set: THREE.Object3D, put: Put) {
  const y = -205, wire = "#2b5a96", marks: Part[] = [];
  for (let k = 0; k < 9; k++) { // wires leave the arena on every side, then bend away
    const u = -320 + k * 80, out = 560 + Math.abs(k - 4) * 34; for (const s of [-1, 1]) {
      marks.push([box(s * out / 2, 2, u, out, 3, 9), wire], [box(u, 2, s * out / 2, 9, 3, out), wire], [box(s * (out + 700), 2, u + (k - 4) * 60, 1400, 3, 9), wire], [box(s * out, 2, u + (k - 4) * 30, 9, 3, Math.abs(k - 4) * 60 + 9), wire], [box(u + (k - 4) * 60, 2, s * (out + 600), 9, 3, 1200), wire], [box(u + (k - 4) * 30, 2, s * out, Math.abs(k - 4) * 60 + 9, 3, 9), wire]);
      marks.push([new THREE.CylinderGeometry(15, 15, 5, 10).translate(s * out, 3, u), "#4a86c4"], [new THREE.CylinderGeometry(15, 15, 5, 10).translate(u, 3, s * out), "#4a86c4"]);
    }
  }
  ground(set, 2, y, "#12305a", ...marks); const metal = { dark: "#14233f", light: "#7fa3cf", keep: 0.1 };
  put("chip-dip8", metal, [...[-300, -100, 100, 300].map((x): Spot => [x, y, -620, 170]), ...[-640, -820, -1000].flatMap((x): Spot[] => [[x, y, -30, 170], [x, y, 190, 170]]), ...[-1150, 1150].flatMap((x): Spot[] => [-600, -350, -100].map(z => [x, y, z, 210])), ...[-300, -100, 100, 300].map((x): Spot => [x, y, -880, 200])]);
  put("cpu", { dark: "#123a4c", light: "#3f8f94", keep: 0.15 }, [[700, y, -250, 330], [-700, y, -880, 300], [980, y, -880, 330]], true);
  put("voltage-regulator", metal, [...[930, 1010, 1090].map((x): Spot => [x, y, -210, 210, 0]), ...[-440, 440].flatMap((x): Spot[] => [[x, y, -760, 200, 0]])]);
  const can = join([new THREE.CylinderGeometry(0.5, 0.5, 0.9, 14).translate(0, 0.45, 0), "#28508c"], [new THREE.CylinderGeometry(0.42, 0.42, 0.04, 14).translate(0, 0.92, 0), "#7fa3cf"], [box(0, 0.945, 0, 0.6, 0.02, 0.06), "#1c3866"], [box(0, 0.945, 0, 0.06, 0.02, 0.6), "#1c3866"]);
  copies(set, can, [[780, y, 300, 180], [-760, y, -420, 140], [650, y, -640, 95], [-690, y, 520, 110], ...[-560, -1100].flatMap((x): Spot[] => [[x, y, -60, 80], [x, y, 80, 80], [x, y, 220, 80]]), ...[-400, 400].map((x): Spot => [x, y, -560, 80]), ...[-200, 0, 200].map((x): Spot => [x, y, -750, 80])]);
}
/** Tea for giants, with cards and dominoes. */
function tea(set: THREE.Object3D, put: Put) {
  const y = -205, china = { dark: "#5a2c4a", light: "#a47a94", keep: 0.08 }, cake = { dark: "#4a2030", light: "#c08f66", keep: 0.3 }, checks: Part[] = [];
  for (let a = -7; a <= 7; a++) for (let b = -7; b <= 4; b++) if ((a + b) % 2 && Math.hypot(a, b) < 7.3 && (Math.abs(a) > 1 || Math.abs(b) > 1)) checks.push([box(a * 190, 1, b * 190, 190, 2, 190), "#572a46"]);
  ground(set, 3, y, "#401b33", ...checks);
  put("kettle", { dark: "#4d2547", light: "#9c749c", keep: 0.15 }, [[-345, y, -720, 440, 0.5]]); put("cup-saucer", china, [[-715, y, 80, 400], [295, y, -690, 330], [-1090, y, 210, 300]]); put("cup-tea", china, [[-715, y + 22, 80, 290, 0.6], [295, y + 18, -690, 240, 2.4], [-1090, y + 16, 210, 220, 1]]);
  put("donut-sprinkles", cake, [[640, y, -190, 260, 0.4], [860, y, -300, 260, 1.9], [745, y + 86, -250, 250, 3], [-20, y, -610, 190, 1]]); put("cupcake", cake, [[780, y, 300, 220], [-760, y, -420, 175, 1], [1080, y, -240, 260, 2], [-990, y, -790, 300]]);
  const card = join([box(0, 0.01, 0, 0.7, 0.02, 1), "#8a6480"], [box(0, 0.02, 0, 0.62, 0.012, 0.92), "#a98499"], [box(0, 0.026, 0, 0.24, 0.012, 0.24, Math.PI / 4), "#5a2446"], [box(-0.23, 0.026, -0.36, 0.08, 0.012, 0.08, Math.PI / 4), "#5a2446"], [box(0.23, 0.026, 0.36, 0.08, 0.012, 0.08, Math.PI / 4), "#5a2446"]);
  copies(set, card, [[130, y + 3, -600, 200, 0.5], [500, y + 3, -330, 210, -0.4], [-510, y + 3, -80, 190, 0.7], [-545, y + 3, 200, 200, -0.5], [-340, y + 3, 570, 220, 0.3], [330, y + 3, 560, 220, -0.5], [980, y + 3, -80, 210, 1.1], [-1010, y + 3, -60, 220, 0.2], [80, y + 3, -860, 240, -0.7]]);
  const domino = join([box(0, 0.5, 0, 0.5, 1, 0.14), "#2b1226"], [box(0, 0.5, 0.075, 0.4, 0.015, 0.01), "#a98499"], ...[[-0.11, 0.7], [0.11, 0.86], [0, 0.78], [-0.11, 0.2], [0.11, 0.2], [-0.11, 0.36], [0.11, 0.36]].map(([x, h]): Part => [box(x!, h!, 0.075, 0.08, 0.08, 0.01), "#a98499"]));
  copies(set, domino.rotateX(-Math.PI / 2).translate(0, 0.07, 0.5), [[-60, y, -500, 120, 1.1], [60, y, -760, 120, 0.3], [-545, y, -110, 120, 2.2], [520, y, -40, 130, 0.5], [560, y, -400, 120, -0.8], [-520, y, 255, 120, 1], [-400, y, 500, 120, -0.4], [240, y, 540, 120, 1.9], [960, y, -480, 130, 1.4]]);
}
/** Shelves behind, a reading chair and candles on piles of books. */
function library(set: THREE.Object3D, put: Put) {
  const y = -480, wood = { dark: "#26160a", light: "#80572f", keep: 0.08 }, top = y + 396, carpet = { dark: "#3a2010", light: "#5c3719", keep: 0 };
  ground(set, 4, y, "#2f1c0d", ...Array.from({ length: 15 }, (_, k): Part => [box(0, 2, -1500 + k * 200, 3000, 2, 8), "#23140a"]));
  const cases: Spot[] = [[-200, y, -640, 400, 0, 400], [200, y, -640, 400, 0, 400], ...[-1000, -500, 0, 500, 1000].map((x): Spot => [x, y, -1130, 500, 0, 700]), [-1130, y, 60, 520, Math.PI / 2, 560], [1240, y, -300, 520, -Math.PI / 2, 640]];
  const row = join(...Array.from({ length: 12 }, (_, k): Part => { const h = 0.7 + k * 0.618 % 1 * 0.3; return [box(-0.46 + k * 0.083, h / 2, 0, 0.068, h, 0.24), ["#6e3a20", "#8a6530", "#4d3a26", "#5b4a2a", "#7a4a2a"][k * 3 % 5]!]; }));
  copies(set, row, cases.flatMap(([x, , z, s, turn = 0, tall = s], k) => [0.09, 0.39, 0.69].map((h, j): Spot => [x, y + h * tall, z, s * 0.88, turn + (k + j) % 2 * Math.PI, tall * 0.24])), 0.3);
  put("rugRound", carpet, [[0, y + 4, 0, 2000]]); put("bookcaseClosedWide", wood, cases);
  put("bookcaseOpen", wood, [[-1080, y, -820, 640, 0.5], [890, y, -900, 640, -0.4]]); put("loungeChair", { dark: "#3a2010", light: "#8f5f33", keep: 0.1 }, [[-715, y, 75, 340, 0.9]]); put("coatRackStanding", wood, [[780, y, 300, 640]]);
  const page = "#b39a72", pile = join(...([["#6e3a20", 0.2], ["#8a6530", -0.25], ["#4d3a26", 0.1], ["#7a4a2a", -0.1]] as const).flatMap(([cover, turn], k): Part[] => [[box(0, k * 0.25 + 0.115, 0, 0.94, 0.17, 0.66, turn), page], [box(0, k * 0.25 + 0.015, 0, 1, 0.03, 0.72, turn), cover], [box(0, k * 0.25 + 0.215, 0, 1, 0.03, 0.72, turn), cover], [box(-0.485 * Math.cos(turn), k * 0.25 + 0.115, 0.485 * Math.sin(turn), 0.03, 0.2, 0.72, turn), cover]]));
  copies(set, pile, [[690, y, -260, 370, 0.3], [1040, y, -210, 300, 1.2], [-300, top, -650, 110, 1.4], [-560, y, 270, 200, 0.6], [-480, y, -30, 220, 1.9]]);
  put("candles", { dark: "#3a220e", light: "#ffcf7d", keep: 0.15 }, [[690, y + 366, -260, 230], [300, top, -640, 130, 1], [1040, y + 297, -210, 170, 2]]);
  put("book-standing", { dark: "#331b0d", light: "#b98a52", keep: 0.3 }, [-370, -215, -190, -165, -140, 130, 155, 180, 205].map((x, k): Spot => [x, top, -640, 78 + k * 37 % 14, Math.PI]));
}
/** Planets far below, clouds at the edge, and stars everywhere. */
function sky(set: THREE.Object3D, i: number, put: Put) {
  const side = i === 6 ? -1 : 1, ink = LOOKS[i]!.line, far = { dark: ink, light: "#9a8be0", keep: 0.35 }; stars(set, i);
  put("planet-ringed", { dark: ink, light: i === 7 ? "#d9b36a" : "#a08ad8", keep: 0.3 }, [[side * 860, -950, -330, 640, 0.5], ...(i === 7 ? [[-980, -1500, 420, 560, 2] as Spot] : [])]); put("planet-purple", far, [[side * -940, -1050, -60, 560, 1], [side * 240, -1300, -1080, 420, 2]]);
  const clouds: [number, number, number, number][] = [[-600, -130, 230, 0.4], [-590, 230, 210, 2.8], [600, -330, 220, 0.3], [890, -400, 260, 3], [-330, -590, 260, 0.1], [-110, -660, 330, 3.1], [190, -600, 270, 0.2], [430, -790, 300, 0], [-560, -930, 320, 0.4], [-1010, -90, 260, 1], [1040, -60, 280, 0.2]];
  put("cloud", { dark: ink, light: i === 5 ? "#8878c8" : "#7480cc", keep: 0 }, clouds.map(([x, z, s, turn]): Spot => [x * side, -8 - s * 0.6, z, s, turn]));
  put("star", { dark: "#6b5a8a", light: "#ffe3a0", keep: 0.3 }, Array.from({ length: 22 }, (_, k): Spot => { const a = k * 2.39996 + 0.5, r = 620 + (k * 97) % 560; return [Math.cos(a) * r, -330 - (k * 53) % 260, Math.sin(a) * r, 34 + k * 17 % 30, k]; }), true);
}
function stars(set: THREE.Object3D, i: number) { scatter(set, i, new THREE.OctahedronGeometry(9), "#ffffff"); }
function scatter(set: THREE.Object3D, i: number, g: THREE.BufferGeometry, color?: string) {
  const night = i > 4, n = night ? 260 : 60, m = new Many(set, color ? join([g, color]) : g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: night ? "#b9a8ff" : "#000", emissiveIntensity: 0.9 }), n); m.start();
  for (let k = 0; k < n; k++) { const a = k * TAU * 0.381966, r = night ? 560 + (k * 97) % 1900 : 600 + (k * 71) % 760; m.add(Math.cos(a) * r, night ? -500 + (k * 53) % 460 : -130 - (k * 37) % 90, Math.sin(a) * r, 0.6 + (k * 0.618 % 1) * 0.9, k); } m.done();
}
/** One simple shape for each world, for when the models are missing. */
function simple(set: THREE.Object3D, i: number) {
  if (i > 4) return stars(set, i); const cone = (r: number, h: number, y: number) => new THREE.ConeGeometry(r, h, 9).translate(0, y, 0), book = (w: number, y: number, x: number) => new THREE.BoxGeometry(w, 20, 64).rotateY(x).translate(x * 20, y, 0);
  scatter(set, i, i === 0 ? join([new THREE.TorusGeometry(34, 13, 8, 9).rotateX(Math.PI / 2), "#6b2f86"]) : i === 1 ? join([cone(46, 80, 60), "#2c7a5f"], [cone(36, 70, 105), "#379670"], [new THREE.CylinderGeometry(9, 9, 40, 8), "#7a4420"]) : i === 2 ? join([new THREE.BoxGeometry(48, 48, 48), "#2b5fa8"], [new THREE.BoxGeometry(24, 52, 24), "#4ff0c0"])
    : i === 3 ? join([new THREE.OctahedronGeometry(38).scale(0.7, 1.2, 0.7), "#a8456a"]) : join([book(90, 0, 0.2), "#8a4a2a"], [book(80, 21, -0.3), "#c08a4a"], [book(84, 42, 0.1), "#5e3420"]));
}
/** What lies around each arena. */
export function around(set: THREE.Object3D, i: number): void {
  const all = load(); if (!all) return simple(set, i);
  const put: Put = (name, tone, spots, flat) => { const m = all.get(name); if (m) copies(set, shape(m, tone, flat), spots); };
  if (i > 4) sky(set, i, put); else [bedroom, forest, circuit, tea, library][i]!(set, put);
}
