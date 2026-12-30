import { expect, test } from "bun:test";
import * as THREE from "three";
import { GEARS, around, unpack } from "../src/three/props.ts";
const files = [...new Bun.Glob("*.bin").scanSync("assets/props")], data: Record<string, string> = {};
for (const f of files) data[f.slice(0, -4)] = Buffer.from(await Bun.file(`assets/props/${f}`).arrayBuffer()).toString("base64");
const world = (i: number) => { const set = new THREE.Group(); around(set, i); set.updateMatrixWorld(true); return set; };
const meshes = (set: THREE.Object3D) => { const all: THREE.Mesh[] = []; set.traverse(o => { if (o instanceof THREE.Mesh) all.push(o); }); return all; };
const size = (m: THREE.Mesh) => (m.geometry.index ?? m.geometry.getAttribute("position")).count / 3 * (m instanceof THREE.InstancedMesh ? m.count : 1);
/** Every triangle as it stands in the world, with its lowest and highest corner. */
function each(m: THREE.Mesh, see: (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, box: THREE.Box3) => void) {
  const at = m.geometry.getAttribute("position"), ix = m.geometry.index, own = new THREE.Matrix4(), v = [0, 1, 2].map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3], box = new THREE.Box3();
  for (let k = 0; k < (m instanceof THREE.InstancedMesh ? m.count : 1); k++) {
    if (m instanceof THREE.InstancedMesh) m.getMatrixAt(k, own); own.premultiply(m.matrixWorld);
    for (let t = 0; t < (ix ?? at).count; t += 3) { v.forEach((p, j) => p.fromBufferAttribute(at, ix ? ix.getX(t + j) : t + j).applyMatrix4(own)); see(...v, box.setFromPoints(v)); }
    if (!(m instanceof THREE.InstancedMesh)) own.identity();
  }
}
test("without models, or with damaged ones, the simple shapes stand in", () => {
  for (const bad of [undefined, { bedSingle: "AAAA" }, { bedSingle: "not base64!" }, { bedSingle: data.bedSingle!.slice(0, 400) }]) { if (bad) Object.assign(globalThis, { PROPS: bad }); for (let i = 0; i < 8; i++) expect(meshes(world(i)).length).toBe(1); }
  Object.assign(globalThis, { PROPS: data });
});
test("every model is used, and every used model is there", async () => {
  const source = await Bun.file("src/three/props.ts").text(), used = new Set([...source.matchAll(/put\("([^"]+)"/g), ...source.matchAll(/"(tree_\w+)"/g)].map(m => m[1]!)); expect([...used].sort()).toEqual(Object.keys(data).sort());
});
test("every model unpacks, stands on the floor and has a largest side of 1", () => {
  expect(files.length).toBeGreaterThan(30);
  for (const [name, d] of Object.entries(data)) {
    const m = unpack(d)!; expect(m, name).not.toBeNull(); const low = [1, 1, 1], high = [-1, -1, -1]; m.at.forEach((v, i) => { low[i % 3] = Math.min(low[i % 3]!, v / 32767); high[i % 3] = Math.max(high[i % 3]!, v / 32767); });
    expect(low[1]!).toBe(0); expect(Math.max(...high.map((h, i) => h - low[i]!))).toBeCloseTo(1, 3); expect(low[0]! + high[0]!).toBeCloseTo(0, 3); expect(low[2]! + high[2]!).toBeCloseTo(0, 3);
  }
});
for (let i = 0; i < 8; i++) test(`world ${i} is cheap and hides nothing`, () => {
  Object.assign(globalThis, { PROPS: data }); const set = world(i), all = meshes(set), triangles = all.reduce((n, m) => n + size(m), 0), bad: string[] = [];
  console.log(`world ${i}: ${Math.round(triangles)} triangles, ${all.length} draw calls, ${set.children.length} objects`);
  expect(triangles).toBeLessThan(90000); expect(all.length).toBeLessThanOrEqual(10); expect(all.length).toBeGreaterThan(3);
  all.forEach((m, n) => {
    expect(m.castShadow).toBe(false); const paint = m.geometry.getAttribute("color"), c = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
    for (let k = 0; k < paint.count; k++) { c.fromBufferAttribute(paint, k).getHSL(hsl); if ((hsl.h < 0.03 || hsl.h > 0.92) && hsl.s > 0.6 && hsl.l > 0.5) { bad.push(`mesh ${n} has the colour of a bullet`); break; } }
    let shown = 0; each(m, (a, b, d, q) => {
      if (Number.isNaN(a.x + b.y + d.z)) bad.push(`mesh ${n} is broken`);
      const at = `mesh ${n} at ${a.toArray().map(Math.round)}`, hit = (x0: number, x1: number, z0: number, z1: number) => q.max.x > x0 && q.min.x < x1 && q.max.z > z0 && q.min.z < z1, say = (s: string) => { if (shown++ < 3) bad.push(`${at} ${s}`); };
      if (q.max.y > 0 && hit(-470, 470, -470, 470)) say("rises into the arena");
      if (q.max.y > -20 && q.max.z > 430) say("hides the field from the front");
      if (q.max.y > 0 && hit(-130, 130, -640, -470)) say("stands where the clock sits behind its film");
      if (q.max.y > 195 && Math.hypot(Math.max(0, q.min.x, -q.max.x), Math.max(0, q.min.z, -q.max.z)) < 900) say("is in the way of the low cameras");
      if (i === 7 && q.max.y > 0) say("would stick out of the city of clocks");
      if (i > 4 && n === 0 || !(m instanceof THREE.InstancedMesh) || q.max.y < -235 || q.min.y > -185) return; const steps = Math.min(40, Math.ceil(q.min.distanceTo(q.max) / 25)); // the turning gears, which are sunk into the floor but must not cut a prop (small stars may pass)
      for (let u = 0; u <= steps; u++) for (let w = 0; w <= steps - u; w++) { const p = [0, 1, 2].map(j => a.getComponent(j) + (b.getComponent(j) - a.getComponent(j)) * u / steps + (d.getComponent(j) - a.getComponent(j)) * w / steps) as [number, number, number]; if (p[1] < -235 || p[1] > -185) continue; for (const [x, z, r] of GEARS) { const e = Math.hypot(p[0] - x, p[2] - z); if (e > r * 0.4 && e < r && !(i === 0 && x < 0)) return say(`cuts the gear at ${x}`); } }
    });
  });
  expect(bad).toEqual([]);
}, 60000);
test("a world is the same every time and shares nothing with the last one", () => {
  const a = meshes(world(1)), b = meshes(world(1)); a.forEach((m, k) => { expect(m.geometry).not.toBe(b[k]!.geometry); expect(m.material).not.toBe(b[k]!.material); if (m instanceof THREE.InstancedMesh) expect(m.instanceMatrix.array).toEqual((b[k] as THREE.InstancedMesh).instanceMatrix.array); });
});
