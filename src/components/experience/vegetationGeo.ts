import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Shared organic multi-lobe deciduous tree canopy geometry replacing repetitive spheres.
 * Combines 5 asymmetrically offset, flattened leafy lobes into a single draw-call-free
 * BufferGeometry usable across InstancedMeshes.
 */
export function createDeciduousCanopyGeometry(): THREE.BufferGeometry {
  const lobes: Array<[number, number, number, number, number, number]> = [
    // [tx, ty, tz, sx, sy, sz]
    [0.0, 0.22, 0.0, 0.62, 0.56, 0.6],
    [-0.36, -0.04, 0.22, 0.48, 0.42, 0.46],
    [0.38, 0.02, 0.14, 0.5, 0.4, 0.48],
    [0.08, -0.08, -0.34, 0.46, 0.38, 0.44],
    [-0.24, 0.12, -0.22, 0.4, 0.36, 0.4],
  ];

  const parts = lobes.map(([tx, ty, tz, sx, sy, sz], i) => {
    const g = new THREE.IcosahedronGeometry(1, 0);
    g.scale(sx, sy, sz);
    g.rotateY(i * 1.15);
    g.translate(tx, ty, tz);
    return g;
  });

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (!merged) {
    return new THREE.IcosahedronGeometry(0.85, 0);
  }
  merged.computeVertexNormals();
  return merged;
}

/** Low, irregular trimmed waterfront shrub / ornamental grass cluster geometry. */
export function createShrubClusterGeometry(): THREE.BufferGeometry {
  const parts = [
    { t: [0, 0, 0], s: [0.68, 0.42, 0.58], r: 0.2 },
    { t: [-0.38, -0.06, 0.18], s: [0.46, 0.32, 0.42], r: 1.1 },
    { t: [0.4, -0.08, -0.14], s: [0.48, 0.3, 0.44], r: 2.3 },
  ].map(({ t, s, r }) => {
    const g = new THREE.IcosahedronGeometry(1, 0);
    g.scale(s[0], s[1], s[2]);
    g.rotateY(r);
    g.translate(t[0], t[1], t[2]);
    return g;
  });

  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  if (!merged) {
    return new THREE.IcosahedronGeometry(0.65, 0);
  }
  merged.computeVertexNormals();
  return merged;
}
