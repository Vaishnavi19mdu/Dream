import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BRIDGE_METRICS } from '../../utils/sceneConstants';
import { createSeededRandom } from '../../utils/textures';

type Pt2 = [number, number];

interface LetterSpec {
  char: string;
  xStart: number;
  xEnd: number;
  /** Open, delicate centerline strokes in normalized [0..1] x [0..1]. */
  strokes: Pt2[][];
}

function sampleCubic(p0: Pt2, p1: Pt2, p2: Pt2, p3: Pt2, steps = 18): Pt2[] {
  const pts: Pt2[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    pts.push([
      mt * mt * mt * p0[0] +
        3 * mt * mt * t * p1[0] +
        3 * mt * t * t * p2[0] +
        t * t * t * p3[0],
      mt * mt * mt * p0[1] +
        3 * mt * mt * t * p1[1] +
        3 * mt * t * t * p2[1] +
        t * t * t * p3[1],
    ]);
  }
  return pts;
}

/**
 * Anchored directly in world coordinates inside the Brooklyn-side suspension cable harp
 * (x = +66 .. +232 m), slightly shifted toward the right Gothic tower (x = +234 m).
 *
 * Because every vertex is mapped directly between the measured bridge deck and the soaring
 * main catenary cable, the upward diagonal inclination follows the bridge's real geometry
 * naturally with zero group-offset drift or floating above the cables.
 *
 * Word gaps: 11–12 m   |   Letter gaps: 5–6 m   |   Clear margin before tower: 2 m.
 */
const LETTERS: readonly LetterSpec[] = [
  // — "I" —
  {
    char: 'I',
    xStart: 66,
    xEnd: 75,
    strokes: [
      [[0.5, 0.0], [0.5, 1.0]],
      [[0.22, 0.99], [0.78, 0.99]],
      [[0.22, 0.01], [0.78, 0.01]],
    ],
  },

  // — Word gap: 11 m (75 .. 86) —

  // — "LOVE" —
  {
    char: 'L',
    xStart: 86,
    xEnd: 99,
    strokes: [
      [[0.14, 1.0], [0.14, 0.0]],
      [[0.14, 0.02], [0.92, 0.02]],
    ],
  },
  {
    char: 'O',
    xStart: 105,
    xEnd: 121,
    strokes: [
      sampleCubic([0.5, 1.0], [0.02, 1.0], [0.02, 0.0], [0.5, 0.0], 22),
      sampleCubic([0.5, 0.0], [0.98, 0.0], [0.98, 1.0], [0.5, 1.0], 22),
    ],
  },
  {
    char: 'V',
    xStart: 127,
    xEnd: 142,
    strokes: [
      [[0.08, 1.0], [0.5, 0.0]],
      [[0.5, 0.0], [0.92, 1.0]],
    ],
  },
  {
    char: 'E',
    xStart: 148,
    xEnd: 161,
    strokes: [
      [[0.16, 0.0], [0.16, 1.0]],
      [[0.16, 0.98], [0.92, 0.98]],
      [[0.16, 0.51], [0.78, 0.51]],
      [[0.16, 0.02], [0.92, 0.02]],
    ],
  },

  // — Word gap: 12 m (161 .. 173) —

  // — "YOU" —
  {
    char: 'Y',
    xStart: 173,
    xEnd: 190,
    strokes: [
      [[0.08, 1.0], [0.5, 0.48]],
      [[0.92, 1.0], [0.5, 0.48]],
      [[0.5, 0.48], [0.5, 0.0]],
    ],
  },
  {
    char: 'O',
    xStart: 196,
    xEnd: 213,
    strokes: [
      sampleCubic([0.5, 1.0], [0.02, 1.0], [0.02, 0.0], [0.5, 0.0], 22),
      sampleCubic([0.5, 0.0], [0.98, 0.0], [0.98, 1.0], [0.5, 1.0], 22),
    ],
  },
  {
    char: 'U',
    xStart: 218,
    xEnd: 232,
    strokes: [
      [[0.1, 1.0], [0.1, 0.34]],
      sampleCubic([0.1, 0.34], [0.1, -0.02], [0.9, -0.02], [0.9, 0.34], 22),
      [[0.9, 0.34], [0.9, 1.0]],
    ],
  },
];

/** Measured GLB outer south suspension cable Z coordinate. */
function getOuterCableZ(x: number): number {
  return -0.43 + x * 0.00237 + 13.55;
}

/** Measured GLB main catenary cable elevation (world Y). */
function getMainCableY(x: number): number {
  const half = Math.abs(BRIDGE_METRICS.manhattanTowerX);
  const t = Math.min(1, Math.abs(x) / half);
  return 50.8 + t * t * 32.2;
}

/** Measured GLB roadway deck truss elevation (world Y). */
function getDeckTrussY(x: number): number {
  const half = Math.abs(BRIDGE_METRICS.manhattanTowerX);
  const t = Math.min(1, Math.abs(x) / half);
  return 42.1 - t * t * 4.55;
}

/**
 * Maps normalized letter coordinate (u, v) strictly INSIDE the open space between the
 * main suspension cable and the vertical suspenders / roadway deck truss.
 */
function mapToCableEnvelope(
  letter: LetterSpec,
  u: number,
  v: number,
  depthOffset: number
): THREE.Vector3 {
  const x = THREE.MathUtils.lerp(letter.xStart, letter.xEnd, u);
  const yBot = getDeckTrussY(x) + 1.4;
  const yTop = getMainCableY(x) - 1.2;
  // Subtle upward diagonal lift following the soaring cable slope while staying 100% below it
  const y = THREE.MathUtils.lerp(yBot, yTop, 0.08 + v * 0.85);
  const z = getOuterCableZ(x) + depthOffset;
  return new THREE.Vector3(x, y, z);
}

/** Samples densely along each stroke centerline with subtle organic hand-woven scatter. */
function buildLetterAnchorCloud(
  letter: LetterSpec,
  rand: () => number
): { pts: THREE.Vector3[]; isTop: boolean[]; isBottom: boolean[] } {
  const pts: THREE.Vector3[] = [];
  const isTop: boolean[] = [];
  const isBottom: boolean[] = [];

  for (const stroke of letter.strokes) {
    const curvePts = stroke.map(([u, v]) => new THREE.Vector3(u, v, 0));
    const poly = new THREE.CatmullRomCurve3(curvePts);
    const len = poly.getLength();
    const n = Math.max(18, Math.round(len * 48));

    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = poly.getPoint(t);
      const tan = poly.getTangent(t);
      const perpX = -tan.y;
      const perpY = tan.x;

      // Delicate woven width tightened slightly so individual letterforms read crisply while remaining organic
      for (let side = 0; side < 2; side++) {
        const radial = (rand() - 0.5) * 0.118;
        const along = (rand() - 0.5) * 0.022;
        const u = THREE.MathUtils.clamp(p.x + perpX * radial + along, 0.0, 1.0);
        const v = THREE.MathUtils.clamp(p.y + perpY * radial + (rand() - 0.5) * 0.018, 0.0, 1.0);
        // Subtle 3D layering nestled between the outer cable and vertical suspenders
        const depth = (rand() - 0.5) * 1.1 - (side === 1 ? 0.55 : 0.0);
        pts.push(mapToCableEnvelope(letter, u, v, depth));
        isTop.push(v > 0.85);
        isBottom.push(v < 0.13);
      }
    }
  }

  return { pts, isTop, isBottom };
}

function addLineSegment(arr: number[], a: THREE.Vector3, b: THREE.Vector3) {
  arr.push(a.x, a.y, a.z, b.x, b.y, b.z);
}

function mergeGroup(list: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (list.length === 0) return null;
  const merged = mergeGeometries(list, false);
  list.forEach((g) => g.dispose());
  return merged;
}

/**
 * Woven Light-and-Wire "I LOVE YOU" Bridge Cable Intervention.
 * Built entirely from extremely fine, translucent champagne-ivory, warm gold, and bronze
 * strands anchored directly in world space between the Brooklyn Bridge's real main
 * suspension cable and roadway truss — never floating above the bridge or using solid text.
 */
export function DreamInstallation() {
  const built = useMemo(() => {
    const rand = createSeededRandom(1883);

    const ivoryLines: number[] = [];
    const goldLines: number[] = [];
    const bronzeLines: number[] = [];

    const ivoryTubes: THREE.BufferGeometry[] = [];
    const goldTubes: THREE.BufferGeometry[] = [];
    const bronzeTubes: THREE.BufferGeometry[] = [];

    const pushStrand = (
      a: THREE.Vector3,
      b: THREE.Vector3,
      materialPick: number,
      withTube: boolean,
      tubeRadius: number,
      sagAmount = 0.0
    ) => {
      const targetLines =
        materialPick < 0.48 ? ivoryLines : materialPick < 0.82 ? goldLines : bronzeLines;

      if (sagAmount > 0.01) {
        const mid = a.clone().lerp(b, 0.5);
        mid.y -= sagAmount;
        addLineSegment(targetLines, a, mid);
        addLineSegment(targetLines, mid, b);
        if (withTube) {
          const curve = new THREE.CatmullRomCurve3([a, mid, b]);
          const geo = new THREE.TubeGeometry(curve, 5, tubeRadius, 4, false);
          if (materialPick < 0.48) ivoryTubes.push(geo);
          else if (materialPick < 0.82) goldTubes.push(geo);
          else bronzeTubes.push(geo);
        }
      } else {
        addLineSegment(targetLines, a, b);
        if (withTube) {
          const curve = new THREE.LineCurve3(a, b);
          const geo = new THREE.TubeGeometry(curve, 1, tubeRadius, 4, false);
          if (materialPick < 0.48) ivoryTubes.push(geo);
          else if (materialPick < 0.82) goldTubes.push(geo);
          else bronzeTubes.push(geo);
        }
      }
    };

    const letterClouds = LETTERS.map((letter) => ({
      letter,
      cloud: buildLetterAnchorCloud(letter, rand),
    }));

    // 1. Extremely fine, irregular intertwined wire strands forming each letter inside the cables
    for (const { letter, cloud } of letterClouds) {
      const { pts, isTop, isBottom } = cloud;

      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const links = 3 + Math.floor(rand() * 2);
        let linked = 0;
        for (let attempt = 0; attempt < 28 && linked < links; attempt++) {
          const j = Math.floor(rand() * pts.length);
          if (j === i) continue;
          const b = pts[j];
          const d = a.distanceTo(b);
          if (d > 0.45 && d < 3.6) {
            pushStrand(a, b, rand(), rand() < 0.42, 0.044 + rand() * 0.028, d * 0.018);
            linked++;
          }
        }

        // Attach upper letter edges nearly vertically straight into the real main catenary cable
        if (isTop[i] && rand() < 0.42) {
          const cx = THREE.MathUtils.clamp(a.x + (rand() - 0.5) * 1.6, letter.xStart, letter.xEnd);
          const anchorTop = new THREE.Vector3(cx, getMainCableY(cx), getOuterCableZ(cx));
          pushStrand(a, anchorTop, rand(), rand() < 0.16, 0.032, 0.12);
        }

        // Attach lower letter edges nearly vertically straight down into the roadway truss
        if (isBottom[i] && rand() < 0.42) {
          const dx = THREE.MathUtils.clamp(a.x + (rand() - 0.5) * 1.6, letter.xStart, letter.xEnd);
          const anchorBot = new THREE.Vector3(dx, getDeckTrussY(dx) + 0.4, getOuterCableZ(dx));
          pushStrand(a, anchorBot, rand(), rand() < 0.16, 0.032, 0.08);
        }
      }
    }

    // 2. Subtle vertical/diagonal veil threads merging the phrase gently into the existing cable harp
    for (let x = 62; x <= 232; x += 5.5) {
      const topY = getMainCableY(x);
      const botY = getDeckTrussY(x) + 0.6;
      const z = getOuterCableZ(x) - 0.8;
      // Very faint gossamer vertical veil thread following the real suspenders
      pushStrand(
        new THREE.Vector3(x, botY, z),
        new THREE.Vector3(x, topY, z),
        0.2,
        false,
        0.025,
        0.0
      );
    }

    // Soft internal lacing threads strictly *within* LOVE and YOU (keeps word gaps crisp)
    const withinWordPairs = [
      [1, 2], // L-O
      [2, 3], // O-V
      [3, 4], // V-E
      [5, 6], // Y-O
      [6, 7], // O-U
    ];
    for (const [li, ri] of withinWordPairs) {
      const leftPts = letterClouds[li].cloud.pts;
      const rightPts = letterClouds[ri].cloud.pts;
      for (let k = 0; k < 4; k++) {
        const a = leftPts[Math.floor(rand() * leftPts.length)];
        const b = rightPts[Math.floor(rand() * rightPts.length)];
        if (a.distanceTo(b) < 14) {
          pushStrand(a, b, rand(), false, 0.028, 0.55 + rand() * 0.45);
        }
      }
    }

    // Delicate trailing filaments attaching U gently to the right Gothic stone tower (x = 234)
    const uPts = letterClouds[letterClouds.length - 1].cloud.pts;
    for (let k = 0; k < 10; k++) {
      const a = uPts[Math.floor(rand() * uPts.length)];
      const ty = THREE.MathUtils.clamp(a.y + (rand() - 0.5) * 4, 42, 78);
      pushStrand(a, new THREE.Vector3(234.1, ty, getOuterCableZ(234.1)), rand(), false, 0.03, 0.35);
    }

    // Layered depth echo tucked behind inside the vertical suspender plane for natural parallax
    for (let i = 0; i < letterClouds.length; i++) {
      const { pts } = letterClouds[i].cloud;
      for (let k = 0; k < 18; k++) {
        const a = pts[Math.floor(rand() * pts.length)];
        const b = pts[Math.floor(rand() * pts.length)];
        if (a.distanceTo(b) < 4.5) {
          pushStrand(
            a.clone().add(new THREE.Vector3(0, 0, -1.8)),
            b.clone().add(new THREE.Vector3(0, 0, -1.8)),
            0.65,
            false,
            0.028,
            0.08
          );
        }
      }
    }

    const mkLineGeo = (arr: number[]) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      return geo;
    };

    return {
      ivoryLineGeo: mkLineGeo(ivoryLines),
      goldLineGeo: mkLineGeo(goldLines),
      bronzeLineGeo: mkLineGeo(bronzeLines),
      ivoryTubeGeo: mergeGroup(ivoryTubes),
      goldTubeGeo: mergeGroup(goldTubes),
      bronzeTubeGeo: mergeGroup(bronzeTubes),
    };
  }, []);

  const materials = useMemo(() => {
    // Refined warm ivory, champagne gold & shadowed bronze — crisper strand legibility without changing palette
    const ivoryLine = new THREE.LineBasicMaterial({
      color: '#f2ead9',
      transparent: true,
      opacity: 0.7,
    });
    const goldLine = new THREE.LineBasicMaterial({
      color: '#e0bf7e',
      transparent: true,
      opacity: 0.72,
    });
    const bronzeLine = new THREE.LineBasicMaterial({
      color: '#96704c',
      transparent: true,
      opacity: 0.6,
    });

    const ivoryTube = new THREE.MeshStandardMaterial({
      color: '#f0e8d7',
      emissive: new THREE.Color('#d2be98'),
      emissiveIntensity: 0.22,
      metalness: 0.82,
      roughness: 0.2,
      transparent: true,
      opacity: 0.9,
      envMapIntensity: 1.75,
    });
    const goldTube = new THREE.MeshStandardMaterial({
      color: '#e2bf76',
      emissive: new THREE.Color('#a87c3a'),
      emissiveIntensity: 0.24,
      metalness: 0.84,
      roughness: 0.22,
      transparent: true,
      opacity: 0.88,
      envMapIntensity: 1.8,
    });
    const bronzeTube = new THREE.MeshStandardMaterial({
      color: '#946b45',
      emissive: new THREE.Color('#6a4a2c'),
      emissiveIntensity: 0.08,
      metalness: 0.8,
      roughness: 0.3,
      transparent: true,
      opacity: 0.82,
      envMapIntensity: 1.45,
    });

    return { ivoryLine, goldLine, bronzeLine, ivoryTube, goldTube, bronzeTube };
  }, []);

  useEffect(() => {
    return () => {
      built.ivoryLineGeo.dispose();
      built.goldLineGeo.dispose();
      built.bronzeLineGeo.dispose();
      built.ivoryTubeGeo?.dispose();
      built.goldTubeGeo?.dispose();
      built.bronzeTubeGeo?.dispose();
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [built, materials]);

  // Fixed directly in world space — locked strictly inside the bridge suspension cables across all orbits & zooms
  return (
    <group name="i-love-you-woven-cable-installation">
      <lineSegments name="ily-web-ivory-lines" geometry={built.ivoryLineGeo} material={materials.ivoryLine} />
      <lineSegments name="ily-web-gold-lines" geometry={built.goldLineGeo} material={materials.goldLine} />
      <lineSegments name="ily-web-bronze-lines" geometry={built.bronzeLineGeo} material={materials.bronzeLine} />

      {built.ivoryTubeGeo && (
        <mesh name="ily-web-ivory-strands" geometry={built.ivoryTubeGeo} material={materials.ivoryTube} />
      )}
      {built.goldTubeGeo && (
        <mesh name="ily-web-gold-strands" geometry={built.goldTubeGeo} material={materials.goldTube} />
      )}
      {built.bronzeTubeGeo && (
        <mesh name="ily-web-bronze-strands" geometry={built.bronzeTubeGeo} material={materials.bronzeTube} />
      )}
    </group>
  );
}
