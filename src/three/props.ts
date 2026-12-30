// The scenery outside each arena. Everything added to `set` is thrown away, with its shapes and paints, when the arena changes.
import * as THREE from "three";
import { Many, join } from "./kit.ts";

/** What lies around each arena. */
export function around(set: THREE.Object3D, i: number) {
  const cone = (r: number, h: number, y: number) => new THREE.ConeGeometry(r, h, 9).translate(0, y, 0), book = (w: number, y: number, x: number) => new THREE.BoxGeometry(w, 20, 64).rotateY(x).translate(x * 20, y, 0);
  const shape = i === 0 ? join([new THREE.TorusGeometry(34, 13, 8, 9).rotateX(Math.PI / 2), "#6b2f86"]) : i === 1 ? join([cone(46, 80, 60), "#2c7a5f"], [cone(36, 70, 105), "#379670"], [new THREE.CylinderGeometry(9, 9, 40, 8), "#7a4420"]) : i === 2 ? join([new THREE.BoxGeometry(48, 48, 48), "#2b5fa8"], [new THREE.BoxGeometry(24, 52, 24), "#4ff0c0"])
    : i === 3 ? join([new THREE.OctahedronGeometry(38).scale(0.7, 1.2, 0.7), "#a8456a"]) : i === 4 ? join([book(90, 0, 0.2), "#8a4a2a"], [book(80, 21, -0.3), "#c08a4a"], [book(84, 42, 0.1), "#5e3420"]) : join([new THREE.OctahedronGeometry(9), "#ffffff"]);
  const night = i > 4, n = night ? 260 : 60, m = new Many(set, shape, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: night ? "#b9a8ff" : "#000", emissiveIntensity: 0.9 }), n); m.start();
  for (let k = 0; k < n; k++) { const a = k * 2.39996, r = night ? 560 + (k * 97) % 1900 : 600 + (k * 71) % 760; m.add(Math.cos(a) * r, night ? -500 + (k * 53) % 480 : -130 - (k * 37) % 90, Math.sin(a) * r, 0.6 + (k * 0.618 % 1) * 0.9, k); } m.done();
}
