// Packs the scenery models into small files for the game. Run by hand: bun tools/props.ts <folder with 0-5/*.glb>
// Each file: vertex count and index count (uint16), positions (int16 x 3), indices (uint8 up to 256 vertices, or uint16), sRGB colours (uint8 x 3).
import { mkdir } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { Color, Matrix4, Quaternion, Vector3 } from "three";

interface Accessor { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string; normalized?: boolean; sparse?: unknown }
interface Info { index: number; extensions?: { KHR_texture_transform?: { offset?: [number, number]; scale?: [number, number]; rotation?: number } } }
interface Node { mesh?: number; children?: number[]; matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }
interface Gltf {
  accessors: Accessor[]; bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[]; nodes: Node[]; scene?: number; scenes: { nodes: number[] }[];
  meshes: { primitives: { attributes: Record<string, number>; indices?: number; material?: number; mode?: number }[] }[];
  materials?: { pbrMetallicRoughness?: { baseColorFactor?: number[]; baseColorTexture?: Info } }[]; textures?: { source: number }[]; images?: { uri?: string; bufferView?: number }[];
}
type Pixels = { w: number; h: number; data: Uint8ClampedArray };
/** Models that no world uses. */
const SKIP = new Set(["pillow", "pillowBlue", "mushroom_redGroup", "rock_smallA"]);
const from = process.argv[2]; if (!from) throw new Error("Usage: bun tools/props.ts <folder with 0-5/*.glb>");
const root = resolve(from), out = "assets/props"; await mkdir(out, { recursive: true });

/** Reads one model as corners (x, y, z) and one sRGB colour for each triangle. */
async function read(path: string) {
  const file = Buffer.from(await Bun.file(path).arrayBuffer()); if (file.toString("latin1", 0, 4) !== "glTF") throw new Error(`${path} is not a GLB file`);
  const size = file.readUInt32LE(12), g = JSON.parse(file.toString("utf8", 20, 20 + size)) as Gltf, bin = file.subarray(28 + size);
  const values = (i: number, width: number) => {
    const a = g.accessors[i]!, v = g.bufferViews[a.bufferView]!; if (a.sparse) throw new Error(`${path}: sparse data is not supported`);
    const bytes = ({ 5121: 1, 5123: 2, 5125: 4, 5126: 4 } as Record<number, number>)[a.componentType]; if (!bytes) throw new Error(`${path}: number type ${a.componentType} is not supported`);
    const list = new Float64Array(a.count * width), start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), step = v.byteStride ?? bytes * width;
    for (let k = 0; k < a.count; k++) for (let j = 0; j < width; j++) { const o = start + k * step + j * bytes; list[k * width + j] = a.componentType === 5126 ? bin.readFloatLE(o) : bin.readUIntLE(o, bytes) / (a.normalized ? 256 ** bytes - 1 : 1); }
    return list;
  };
  const pictures = new Map<number, Pixels>();
  const picture = async (texture: number) => {
    const n = g.textures![texture]!.source; let p = pictures.get(n); if (p) return p;
    const { uri, bufferView } = g.images![n]!; let data: Buffer;
    if (bufferView !== undefined) { const v = g.bufferViews[bufferView]!, o = v.byteOffset ?? 0; data = bin.subarray(o, o + v.byteLength); }
    else { const at = resolve(dirname(path), decodeURIComponent(uri ?? "")); if (!at.startsWith(root + sep)) throw new Error(`${path}: picture outside the folder`); data = Buffer.from(await Bun.file(at).arrayBuffer()); }
    const image = await loadImage(data), c = createCanvas(image.width, image.height).getContext("2d"); c.drawImage(image, 0, 0);
    pictures.set(n, p = { w: image.width, h: image.height, data: c.getImageData(0, 0, image.width, image.height).data }); return p;
  };
  const corners: number[] = [], colors: number[] = [], p = new Vector3();
  const walk = async (n: number, above: Matrix4): Promise<void> => {
    const node = g.nodes[n]!, m = node.matrix ? new Matrix4().fromArray(node.matrix) : new Matrix4().compose(new Vector3(...node.translation ?? [0, 0, 0]), new Quaternion(...node.rotation ?? [0, 0, 0, 1]), new Vector3(...node.scale ?? [1, 1, 1])); m.premultiply(above);
    for (const s of node.mesh === undefined ? [] : g.meshes[node.mesh]!.primitives) {
      if ((s.mode ?? 4) !== 4) throw new Error(`${path}: only triangles are supported`);
      const at = values(s.attributes.POSITION!, 3), order = s.indices === undefined ? Array.from({ length: at.length / 3 }, (_, i) => i) : values(s.indices, 1), paint = g.materials?.[s.material ?? -1]?.pbrMetallicRoughness, info = paint?.baseColorTexture;
      const factor = paint?.baseColorFactor ?? [1, 1, 1], image = info ? await picture(info.index) : null, uv = info ? values(s.attributes.TEXCOORD_0!, 2) : null, move = info?.extensions?.KHR_texture_transform; if (move?.rotation) throw new Error(`${path}: turned textures are not supported`);
      for (let i = 0; i < order.length; i += 3) {
        const abc = [order[i]!, order[i + 1]!, order[i + 2]!]; if (m.determinant() < 0) abc.reverse();
        for (const k of abc) { p.fromArray(at, k * 3).applyMatrix4(m); corners.push(p.x, p.y, p.z); }
        const c = new Color(factor[0], factor[1], factor[2]);
        if (image && uv) { // the colour in the middle of the triangle
          const [u, v] = [0, 1].map(j => { const q = (uv[abc[0]! * 2 + j]! + uv[abc[1]! * 2 + j]! + uv[abc[2]! * 2 + j]!) / 3 * (move?.scale?.[j] ?? 1) + (move?.offset?.[j] ?? 0); return q - Math.floor(q); });
          const o = (Math.min(image.h - 1, Math.floor(v! * image.h)) * image.w + Math.min(image.w - 1, Math.floor(u! * image.w))) * 4; c.multiply(new Color().setRGB(image.data[o]! / 255, image.data[o + 1]! / 255, image.data[o + 2]! / 255, "srgb"));
        }
        const hex = c.getHex(); colors.push(hex >> 16, hex >> 8 & 255, hex & 255);
      }
    }
    for (const k of node.children ?? []) await walk(k, m);
  };
  for (const n of g.scenes[g.scene ?? 0]!.nodes) await walk(n, new Matrix4());
  return { corners, colors };
}
/** Centres the model on the floor with its largest side 1, joins equal corners and rounds everything. */
function pack({ corners, colors }: Awaited<ReturnType<typeof read>>) {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]; corners.forEach((v, i) => { low[i % 3] = Math.min(low[i % 3]!, v); high[i % 3] = Math.max(high[i % 3]!, v); });
  const side = Math.max(...high.map((h, i) => h - low[i]!)), zero = [(low[0]! + high[0]!) / 2, low[1]!, (low[2]! + high[2]!) / 2];
  const seen = new Map<string, number>(), at: number[] = [], paint: number[] = [], order: number[] = [];
  for (let t = 0; t < colors.length / 3; t++) {
    const rgb = colors.slice(t * 3, t * 3 + 3), abc = [0, 1, 2].map(k => [0, 1, 2].map(j => Math.round((corners[t * 9 + k * 3 + j]! - zero[j]!) / side * 32767))); if (new Set(abc.map(String)).size < 3) continue;
    for (const q of abc) { const key = `${q} ${rgb}`; let n = seen.get(key); if (n === undefined) { seen.set(key, n = seen.size); at.push(...q); paint.push(...rgb); } order.push(n); }
  }
  if (seen.size > 65535 || order.length > 65535) throw new Error("model too large");
  const bytes = (a: Uint16Array | Int16Array | Uint8Array) => new Uint8Array(a.buffer);
  return { triangles: order.length / 3, data: Buffer.concat([bytes(new Uint16Array([seen.size, order.length])), bytes(new Int16Array(at)), bytes(seen.size > 256 ? new Uint16Array(order) : new Uint8Array(order)), new Uint8Array(paint)]), box: high.map((h, i) => ((h - low[i]!) / side).toFixed(2)).join(" x "), colors: [...new Set(Array.from({ length: paint.length / 3 }, (_, i) => "#" + paint.slice(i * 3, i * 3 + 3).map(v => v.toString(16).padStart(2, "0")).join("")))] };
}
let total = 0;
for (const f of [...new Bun.Glob("[0-5]/*.glb").scanSync(root)].sort()) {
  const [world, name] = f.replace(/\.glb$/, "").split(/[\\/]/) as [string, string]; if (SKIP.has(name)) { console.log(`${world} ${name}: left out`); continue; }
  const p = pack(await read(resolve(root, f))); total += p.data.length; await Bun.write(`${out}/${name}.bin`, p.data);
  console.log(`${world} ${name}: ${p.triangles} triangles, ${p.data.length} bytes, ${p.box}, ${p.colors.slice(0, 8).join(" ")}${p.colors.length > 8 ? ` and ${p.colors.length - 8} more` : ""}`);
}
console.log(`${(total / 1024).toFixed(0)} KB, ${(total / 768).toFixed(0)} KB in the page`);
