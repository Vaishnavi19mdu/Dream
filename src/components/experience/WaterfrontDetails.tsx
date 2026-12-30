import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createSeededRandom } from '../../utils/textures';
import {
  createDeciduousCanopyGeometry,
  createShrubClusterGeometry,
} from './vegetationGeo';

interface PierConfig {
  side: 'manhattan' | 'brooklyn';
  z: number;
  length: number;
  width: number;
  kind: 'seaport' | 'timber' | 'concrete';
}

interface WorkboatConfig {
  position: [number, number, number];
  rotationY: number;
  scale?: number;
  kind: 'tug' | 'barge' | 'ferry';
  phase: number;
}

interface WaterfrontDetailsProps {
  getManhattanShoreX: (z: number) => number;
  getBrooklynShoreX: (z: number) => number;
}

/**
 * Matches Skyline.tsx buildShorelineGeometry({ bevelSize: 3.0 }).
 * Previous waterfront wall geometry sat at offset -2.6..+2.2 m, meaning the
 * extruded landmass bevel swallowed the entire seawall face and coping!
 * Starting visible riverward faces at +3.2..+9.5 m guarantees crisp,
 * unobstructed seawalls, buttresses, footings, railings & promenades.
 */
const SHORE_BEVEL = 3.2;

const PIERS: readonly PierConfig[] = [
  // Manhattan: structured Seaport glass/limestone piers with illuminated arcade decks
  { side: 'manhattan', z: -225, length: 68, width: 34, kind: 'seaport' },
  { side: 'manhattan', z: 195, length: 74, width: 38, kind: 'seaport' },
  // Brooklyn: modest working timber & concrete docks joined solidly to the boardwalk
  { side: 'brooklyn', z: 225, length: 62, width: 28, kind: 'timber' },
  { side: 'brooklyn', z: 105, length: 48, width: 22, kind: 'concrete' },
  { side: 'brooklyn', z: -175, length: 56, width: 26, kind: 'timber' },
];

/** Builds a continuous curved extruded ribbon hugging the exact organic shoreline contour. */
function buildCurvedRibbon(
  shoreFn: (z: number) => number,
  riverDir: 1 | -1,
  zMin: number,
  zMax: number,
  steps: number,
  startOffsetFromShore: number,
  endOffsetFromShore: number,
  bottomY: number,
  topY: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i <= steps; i++) {
    const z = zMin + (i / steps) * (zMax - zMin);
    const x = shoreFn(z) + riverDir * startOffsetFromShore;
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  }
  for (let i = steps; i >= 0; i--) {
    const z = zMin + (i / steps) * (zMax - zMin);
    const x = shoreFn(z) + riverDir * endOffsetFromShore;
    shape.lineTo(x, -z);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: topY - bottomY,
    bevelEnabled: false,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bottomY, 0);
  geo.computeVertexNormals();
  return geo;
}

/** Small moored tugboat / workboat / barge resting cleanly on y = 0. */
function Workboat({
  config,
  mats,
}: {
  config: WorkboatConfig;
  mats: Record<string, THREE.Material>;
}) {
  const ref = useRef<THREE.Group | null>(null);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.position.y = Math.sin(t * 0.85 + config.phase) * 0.12;
    ref.current.rotation.z = Math.sin(t * 0.65 + config.phase * 1.4) * 0.016;
    ref.current.rotation.x = Math.cos(t * 0.55 + config.phase * 0.8) * 0.01;
  });

  const s = config.scale ?? 1;

  if (config.kind === 'barge') {
    return (
      <group
        ref={ref}
        position={config.position}
        rotation={[0, config.rotationY, 0]}
        scale={s}
        name="brooklyn-work-barge"
      >
        <mesh position={[0, 1.15, 0]} material={mats.hullDark} castShadow receiveShadow>
          <boxGeometry args={[34, 2.5, 11.5]} />
        </mesh>
        <mesh position={[0, 2.55, 0]} material={mats.hullRust}>
          <boxGeometry args={[31, 0.75, 9.8]} />
        </mesh>
        <mesh position={[-4, 4.2, 0]} material={mats.shedMetal} castShadow>
          <boxGeometry args={[17, 2.8, 7.2]} />
        </mesh>
        <mesh position={[15, 2.9, 4.2]} material={mats.timberDark}>
          <cylinderGeometry args={[0.42, 0.42, 1.2, 6]} />
        </mesh>
        <mesh position={[-15, 2.9, -4.2]} material={mats.timberDark}>
          <cylinderGeometry args={[0.42, 0.42, 1.2, 6]} />
        </mesh>
        <mesh position={[16, 3.2, 0]} material={mats.lampGlow}>
          <sphereGeometry args={[0.55, 6, 6]} />
        </mesh>
      </group>
    );
  }

  return (
    <group
      ref={ref}
      position={config.position}
      rotation={[0, config.rotationY, 0]}
      scale={s}
      name={`brooklyn-${config.kind}`}
    >
      <mesh position={[0, 1.15, 0]} material={mats.hullDark} castShadow receiveShadow>
        <boxGeometry args={[19, 2.4, 7.8]} />
      </mesh>
      <mesh position={[9.8, 1.25, 0]} material={mats.hullRust} castShadow>
        <cylinderGeometry args={[3.1, 3.6, 2.3, 8]} />
      </mesh>
      <mesh position={[-9.5, 1.2, 0]} material={mats.hullRust}>
        <boxGeometry args={[1.4, 2.2, 7.0]} />
      </mesh>
      <mesh position={[-0.7, 3.5, 0]} material={mats.cabinWhite} castShadow>
        <boxGeometry args={[10.5, 2.4, 5.5]} />
      </mesh>
      <mesh position={[1.8, 5.75, 0]} material={mats.cabinWhite} castShadow>
        <boxGeometry args={[5.0, 2.4, 4.4]} />
      </mesh>
      <mesh position={[1.85, 5.9, 0]} material={mats.lampGlow}>
        <boxGeometry args={[5.2, 0.85, 4.5]} />
      </mesh>
      <mesh position={[-2.6, 5.7, 0]} material={mats.hullRust}>
        <cylinderGeometry args={[0.68, 0.78, 3.0, 8]} />
      </mesh>
      <mesh position={[-0.5, 9.0, 0]} material={mats.darkSteel}>
        <cylinderGeometry args={[0.14, 0.2, 5.2, 6]} />
      </mesh>
      <mesh position={[-0.5, 11.6, 0]} material={mats.lampGlow}>
        <sphereGeometry args={[0.42, 6, 6]} />
      </mesh>
    </group>
  );
}

/**
 * Unmistakable multi-level East River waterfront cleared cleanly PAST Skyline.tsx's 3.0 m bevel:
 * - Level 0: Wet-granite waterline apron (+6.8..+11.2 m from shore) + heavy timber fender piles
 * - Level 1: Bold ashlar concrete/stone seawall (+0.8..+5.5 m) with pronounced pale coping (+5.5..+6.2 m)
 *            and projecting vertical masonry buttresses every 26 m
 * - Level 2: Multi-level paved pedestrian promenade (alternating light-limestone & slate-granite bays),
 *            bold cantilevered viewing belvederes with white/stone pergolas, benches & glowing lanterns
 * - Manhattan: Structured urban granite promenade, geometric planter islands, Seaport 2-tier glass arcade piers
 * - Brooklyn: Relaxed timber boardwalk, raised lush grassy park terraces, irregular multi-toned tree groves,
 *             3 connected working docks with sheds, subtle dock crane derrick & moored harbor workboats
 */
export function WaterfrontDetails({
  getManhattanShoreX,
  getBrooklynShoreX,
}: WaterfrontDetailsProps) {
  const buttressRef = useRef<THREE.InstancedMesh | null>(null);
  const fenderRef = useRef<THREE.InstancedMesh | null>(null);
  const pavingTileRef = useRef<THREE.InstancedMesh | null>(null);
  const upperStepRef = useRef<THREE.InstancedMesh | null>(null);
  const railPostRef = useRef<THREE.InstancedMesh | null>(null);
  const railBarRef = useRef<THREE.InstancedMesh | null>(null);
  const benchSeatRef = useRef<THREE.InstancedMesh | null>(null);
  const benchLegRef = useRef<THREE.InstancedMesh | null>(null);
  const planterCurbRef = useRef<THREE.InstancedMesh | null>(null);
  const planterBedRef = useRef<THREE.InstancedMesh | null>(null);
  const shrubRef = useRef<THREE.InstancedMesh | null>(null);
  const treeTrunkRef = useRef<THREE.InstancedMesh | null>(null);
  const treeCrownRef = useRef<THREE.InstancedMesh | null>(null);
  const lampPostRef = useRef<THREE.InstancedMesh | null>(null);
  const lampHeadRef = useRef<THREE.InstancedMesh | null>(null);
  const pilingRef = useRef<THREE.InstancedMesh | null>(null);
  const bollardRef = useRef<THREE.InstancedMesh | null>(null);

  const mats = useMemo(() => {
    return {
      wetGranite: new THREE.MeshStandardMaterial({
        color: '#3f4750',
        roughness: 0.7,
        metalness: 0.1,
      }),
      wallConcrete: new THREE.MeshStandardMaterial({
        color: '#9e978c',
        roughness: 0.88,
        metalness: 0.04,
      }),
      wallAccent: new THREE.MeshStandardMaterial({
        color: '#7f7a72',
        roughness: 0.9,
        metalness: 0.05,
      }),
      copingStone: new THREE.MeshStandardMaterial({
        color: '#cec6b9',
        roughness: 0.8,
        metalness: 0.06,
      }),
      pavingStone: new THREE.MeshStandardMaterial({
        color: '#d4ccc0',
        roughness: 0.86,
        metalness: 0.04,
      }),
      timberDeck: new THREE.MeshStandardMaterial({
        color: '#8e6f56',
        roughness: 0.9,
        metalness: 0.04,
      }),
      concreteDeck: new THREE.MeshStandardMaterial({
        color: '#a29c94',
        roughness: 0.86,
        metalness: 0.05,
      }),
      timberDark: new THREE.MeshStandardMaterial({
        color: '#4f3f33',
        roughness: 0.94,
        metalness: 0.04,
      }),
      darkSteel: new THREE.MeshStandardMaterial({
        color: '#252c34',
        roughness: 0.48,
        metalness: 0.78,
      }),
      pergolaWhite: new THREE.MeshStandardMaterial({
        color: '#dad2c6',
        roughness: 0.65,
        metalness: 0.14,
      }),
      pavilionGlass: new THREE.MeshStandardMaterial({
        color: '#94adc2',
        emissive: '#e5c99f',
        emissiveIntensity: 0.24,
        roughness: 0.24,
        metalness: 0.6,
        envMapIntensity: 1.35,
      }),
      brickShed: new THREE.MeshStandardMaterial({
        color: '#9c5f4c',
        roughness: 0.88,
        metalness: 0.05,
      }),
      shedMetal: new THREE.MeshStandardMaterial({
        color: '#66717c',
        roughness: 0.58,
        metalness: 0.54,
      }),
      craneYellow: new THREE.MeshStandardMaterial({
        color: '#c2924a',
        roughness: 0.54,
        metalness: 0.46,
      }),
      grassBed: new THREE.MeshStandardMaterial({
        color: '#3f543b',
        roughness: 0.96,
        metalness: 0.0,
      }),
      shrubGreen: new THREE.MeshStandardMaterial({
        color: '#364d33',
        roughness: 0.95,
        metalness: 0.0,
      }),
      treeGreen: new THREE.MeshStandardMaterial({
        color: '#c2cfa9',
        roughness: 0.94,
        metalness: 0.0,
      }),
      hullDark: new THREE.MeshStandardMaterial({
        color: '#252f39',
        roughness: 0.72,
        metalness: 0.3,
      }),
      hullRust: new THREE.MeshStandardMaterial({
        color: '#9c4838',
        roughness: 0.8,
        metalness: 0.16,
      }),
      cabinWhite: new THREE.MeshStandardMaterial({
        color: '#dcd5c8',
        roughness: 0.68,
        metalness: 0.12,
      }),
      lampGlow: new THREE.MeshBasicMaterial({
        color: '#ffdfaa',
      }),
    };
  }, []);

  // Riverward ribbons cleared cleanly PAST the 3.0 m landmass bevel so the ENTIRE seawall reads boldly!
  const wallGeos = useMemo(() => {
    const zMin = -1680;
    const zMax = 1620;
    const segs = 92;
    return {
      // Wet-granite submerged/waterline riprap step projecting cleanly out to +11.2 m
      mFooting: buildCurvedRibbon(getManhattanShoreX, 1, zMin, zMax, segs, 3.0, 11.4, -1.6, 1.35),
      bFooting: buildCurvedRibbon(getBrooklynShoreX, -1, zMin, zMax, segs, 3.0, 11.4, -1.6, 1.35),
      // Bold continuous ashlar concrete seawall (+0.8..+5.5 m) extending cleanly riverward (+8.2 m)
      mWall: buildCurvedRibbon(getManhattanShoreX, 1, zMin, zMax, segs, -12.0, 8.2, 0.8, 5.45),
      bWall: buildCurvedRibbon(getBrooklynShoreX, -1, zMin, zMax, segs, -12.0, 8.0, 0.8, 5.15),
      // Bright stone coping parapet cap lip overhanging the seawall face
      mCoping: buildCurvedRibbon(getManhattanShoreX, 1, zMin, zMax, segs, 4.8, 9.0, 5.38, 6.18),
      bCoping: buildCurvedRibbon(getBrooklynShoreX, -1, zMin, zMax, segs, 4.6, 8.8, 5.08, 5.88),
      // Brooklyn relaxed timber boardwalk overlay + Manhattan pale-granite promenade band
      mPromenade: buildCurvedRibbon(getManhattanShoreX, 1, zMin, zMax, segs, -14.5, 5.2, 4.1, 4.95),
      bBoardwalk: buildCurvedRibbon(getBrooklynShoreX, -1, zMin, zMax, segs, -15.5, 5.0, 4.1, 4.85),
      // Brooklyn raised grassy park lawn terrace stepping up behind the boardwalk
      bParkLawn: buildCurvedRibbon(getBrooklynShoreX, -1, -1400, 1360, 72, -32.0, -14.0, 4.0, 5.35),
    };
  }, [getManhattanShoreX, getBrooklynShoreX]);

  // Bold projecting viewing belvederes with pergolas, benches, lanterns & planters
  const belvederes = useMemo(
    () => [
      { side: 'manhattan' as const, z: -380, depth: 22, width: 62, pergola: true },
      { side: 'manhattan' as const, z: 335, depth: 24, width: 68, pergola: true },
      { side: 'brooklyn' as const, z: -330, depth: 18, width: 52, pergola: false },
      { side: 'brooklyn' as const, z: 365, depth: 22, width: 60, pergola: true },
    ],
    []
  );

  const workboats = useMemo<readonly WorkboatConfig[]>(() => {
    const p1x = getBrooklynShoreX(225) - SHORE_BEVEL - 32;
    const p2x = getBrooklynShoreX(105) - SHORE_BEVEL - 24;
    const p3x = getBrooklynShoreX(-175) - SHORE_BEVEL - 28;
    return [
      { position: [p1x, 0, 255], rotationY: 0.08, kind: 'tug', scale: 1.0, phase: 0.2 },
      { position: [p1x - 18, 0, 195], rotationY: -0.05, kind: 'barge', scale: 1.0, phase: 1.7 },
      { position: [p2x - 18, 0, 128], rotationY: 0.2, kind: 'ferry', scale: 0.9, phase: 3.1 },
      { position: [p3x - 10, 0, -148], rotationY: -0.1, kind: 'tug', scale: 0.94, phase: 4.5 },
    ];
  }, [getBrooklynShoreX]);

  const details = useMemo(() => {
    const rand = createSeededRandom(3205);
    const dummy = new THREE.Object3D();

    const buttresses: THREE.Matrix4[] = [];
    const fenders: THREE.Matrix4[] = [];
    const pavingTiles: { matrix: THREE.Matrix4; color: THREE.Color }[] = [];
    const upperSteps: THREE.Matrix4[] = [];
    const railPosts: THREE.Matrix4[] = [];
    const railBars: THREE.Matrix4[] = [];
    const benchSeats: THREE.Matrix4[] = [];
    const benchLegs: THREE.Matrix4[] = [];
    const planterCurbs: THREE.Matrix4[] = [];
    const planterBeds: THREE.Matrix4[] = [];
    const shrubs: THREE.Matrix4[] = [];
    const treeTrunks: THREE.Matrix4[] = [];
    const treeCrowns: { matrix: THREE.Matrix4; color: THREE.Color }[] = [];
    const lampPosts: THREE.Matrix4[] = [];
    const lampHeads: THREE.Matrix4[] = [];
    const pilings: THREE.Matrix4[] = [];
    const bollards: THREE.Matrix4[] = [];

    const nearPierOpening = (side: 'manhattan' | 'brooklyn', z: number) => {
      if (Math.abs(z) < 32) return true;
      for (const p of PIERS) {
        if (p.side === side && Math.abs(z - p.z) < p.width * 0.56) return true;
      }
      return false;
    };

    const addBench = (bx: number, by: number, bz: number, rotY: number) => {
      dummy.position.set(bx, by + 0.72, bz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(1.6, 0.36, 5.2);
      dummy.updateMatrix();
      benchSeats.push(dummy.matrix.clone());

      for (const off of [-1.9, 1.9]) {
        const lx = bx + Math.sin(rotY) * off;
        const lz = bz + Math.cos(rotY) * off;
        dummy.position.set(lx, by + 0.34, lz);
        dummy.scale.set(1.3, 0.68, 0.34);
        dummy.updateMatrix();
        benchLegs.push(dummy.matrix.clone());
      }
    };

    const addLamp = (lx: number, baseY: number, lz: number, h = 7.4) => {
      dummy.position.set(lx, baseY + h * 0.5, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.38, h, 0.38);
      dummy.updateMatrix();
      lampPosts.push(dummy.matrix.clone());

      dummy.position.set(lx, baseY + h + 0.55, lz);
      dummy.scale.set(1.25, 1.25, 1.25);
      dummy.updateMatrix();
      lampHeads.push(dummy.matrix.clone());
    };

    const addTree = (tx: number, baseY: number, tz: number, scale: number, tintHex: string) => {
      const trunkH = scale * 0.78;
      dummy.position.set(tx, baseY + trunkH * 0.5, tz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.5, trunkH, 0.5);
      dummy.updateMatrix();
      treeTrunks.push(dummy.matrix.clone());

      dummy.position.set(tx, baseY + trunkH + scale * 0.44, tz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(scale * 1.05, scale * 0.85, scale * 1.05);
      dummy.updateMatrix();
      treeCrowns.push({ matrix: dummy.matrix.clone(), color: new THREE.Color(tintHex) });
    };

    // High-contrast alternating limestone/granite vs timber promenade bays clearly legible from above!
    const mPavingPalette = ['#d8cfc2', '#6e737b', '#cdc4b6', '#83848a'];
    const bPavingPalette = ['#a07f62', '#82644b', '#b08e70', '#8d6e54'];
    const mLeaves = ['#354c33', '#425937', '#2f452e'];
    const bLeaves = ['#3c5835', '#4c6239', '#344c31', '#54663d'];

    for (const side of ['manhattan', 'brooklyn'] as const) {
      const isM = side === 'manhattan';
      const shoreFn = isM ? getManhattanShoreX : getBrooklynShoreX;
      const riverDir = isM ? 1 : -1;
      const landDir = -riverDir;
      const baseTop = isM ? 6.18 : 5.88;

      // 1. Substantial battered stone seawall buttresses & waterline timber fenders projecting riverward
      for (let z = -1520; z <= 1520; z += 24) {
        if (Math.abs(z) < 28) continue;
        const bx = shoreFn(z) + riverDir * 8.6;
        // Heavy lower masonry revetment base anchored at waterline
        dummy.position.set(bx, 1.85, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(3.2, 3.3, 3.4);
        dummy.updateMatrix();
        buttresses.push(dummy.matrix.clone());

        // Stepped upper stone pilaster pier meeting coping
        dummy.position.set(bx - riverDir * 0.35, 4.35, z);
        dummy.scale.set(2.3, 2.7, 2.4);
        dummy.updateMatrix();
        buttresses.push(dummy.matrix.clone());

        if (z % 48 === 0) {
          const fx = shoreFn(z) + riverDir * 11.1;
          dummy.position.set(fx, 1.5, z);
          dummy.scale.set(1.25, 5.2, 1.25);
          dummy.updateMatrix();
          fenders.push(dummy.matrix.clone());
        }
      }

      // 2. High-contrast alternating promenade paving panels
      for (let z = -1320; z <= 1320; z += 26) {
        if (Math.abs(z) < 30) continue;
        const x1 = shoreFn(z - 13);
        const x2 = shoreFn(z + 13);
        const yaw = Math.atan2(x2 - x1, 26);
        const px = shoreFn(z) + landDir * 4.5;
        dummy.position.set(px, (isM ? 4.98 : 4.88) + 0.12, z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(17.5, 0.24, 22.8);
        dummy.updateMatrix();
        const pal = isM ? mPavingPalette : bPavingPalette;
        pavingTiles.push({
          matrix: dummy.matrix.clone(),
          color: new THREE.Color(pal[Math.abs(Math.floor(z / 26)) % pal.length]),
        });

        // Subtle stepped retaining curb dividing lower boardwalk from upper street/park
        const sx = shoreFn(z) + landDir * 13.8;
        dummy.position.set(sx, isM ? 5.25 : 5.45, z);
        dummy.scale.set(1.6, 1.1, 25.0);
        dummy.updateMatrix();
        upperSteps.push(dummy.matrix.clone());
      }

      // 3. Bold, clearly visible dark steel seawall balustrade right on top of the stone coping
      const railStep = 18;
      for (let z = -1260; z < 1260; z += railStep) {
        if (nearPierOpening(side, z) || nearPierOpening(side, z + railStep)) continue;
        const xA = shoreFn(z) + riverDir * 8.1;
        const xB = shoreFn(z + railStep) + riverDir * 8.1;
        const mx = (xA + xB) * 0.5;
        const mz = z + railStep * 0.5;
        const segLen = Math.hypot(xB - xA, railStep);
        const yaw = Math.atan2(xB - xA, railStep);

        dummy.position.set(xA, baseTop + 1.05, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.45, 2.1, 0.45);
        dummy.updateMatrix();
        railPosts.push(dummy.matrix.clone());

        for (const hOff of [1.95, 1.15]) {
          dummy.position.set(mx, baseTop + hOff, mz);
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(0.32, 0.24, segLen + 0.2);
          dummy.updateMatrix();
          railBars.push(dummy.matrix.clone());
        }
      }

      // 4. Distinct planter islands, low shrubs & vibrant multi-toned urban trees
      const planterStep = isM ? 72 : 84;
      for (let z = -1120; z <= 1120; z += planterStep) {
        if (nearPierOpening(side, z) || Math.abs(z) < 48) continue;
        const pz = z + (isM ? 0 : (rand() - 0.5) * 18);
        const px = shoreFn(pz) + landDir * (isM ? 9.0 : 21.5 + (rand() - 0.5) * 3.5);
        const pw = isM ? 8.2 : 11.5 + rand() * 3.5;
        const pd = isM ? 24.0 : 26.0 + rand() * 12.0;
        const pBaseY = isM ? 5.15 : 5.38;

        dummy.position.set(px, pBaseY + 0.55, pz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(pw, 1.1, pd);
        dummy.updateMatrix();
        planterCurbs.push(dummy.matrix.clone());

        dummy.position.set(px, pBaseY + 1.12, pz);
        dummy.scale.set(pw - 1.4, 0.24, pd - 1.4);
        dummy.updateMatrix();
        planterBeds.push(dummy.matrix.clone());

        const sCount = isM ? 4 : 6 + Math.floor(rand() * 3);
        for (let s = 0; s < sCount; s++) {
          const sx = px + (rand() - 0.5) * (pw - 2.6);
          const sz = pz + (rand() - 0.5) * (pd - 3.2);
          const sr = (isM ? 1.5 : 2.1) + rand() * 1.4;
          dummy.position.set(sx, pBaseY + 1.2 + sr * 0.48, sz);
          dummy.rotation.set(0, rand() * Math.PI, 0);
          dummy.scale.set(sr * 1.3, sr * 0.72, sr * 1.2);
          dummy.updateMatrix();
          shrubs.push(dummy.matrix.clone());
        }

        const tCount = isM ? 2 : 2 + Math.floor(rand() * 2);
        const pal = isM ? mLeaves : bLeaves;
        for (let t = 0; t < tCount; t++) {
          const tx = px + (rand() - 0.5) * (pw - 3.4);
          const tz = pz + (t === 0 ? -pd * 0.24 : pd * 0.24) + (rand() - 0.5) * 4;
          addTree(
            tx,
            pBaseY + 1.2,
            tz,
            (isM ? 4.6 : 5.8) + rand() * 2.4,
            pal[Math.floor(rand() * pal.length)]
          );
        }
      }

      // 5. Clearly visible human-scale NYC pedestrian lamps & river-facing seating benches
      const lampStep = isM ? 42 : 54;
      for (let z = -1180; z <= 1180; z += lampStep) {
        if (Math.abs(z) < 34 || nearPierOpening(side, z)) continue;
        const lx = shoreFn(z) + riverDir * 6.4;
        addLamp(lx, baseTop, z, isM ? 7.6 : 6.8);

        if (rand() < 0.72) {
          const bx = shoreFn(z + 10) + riverDir * 2.4;
          addBench(bx, isM ? 5.05 : 4.95, z + 10, isM ? 0 : Math.PI);
        }
      }
    }

    // 6. Belvedere furniture, railings & warm beacons
    for (const bv of belvederes) {
      const isM = bv.side === 'manhattan';
      const shoreFn = isM ? getManhattanShoreX : getBrooklynShoreX;
      const riverDir = isM ? 1 : -1;
      const outerX = shoreFn(bv.z) + riverDir * (SHORE_BEVEL + bv.depth - 0.8);
      const midX = shoreFn(bv.z) + riverDir * (SHORE_BEVEL + bv.depth * 0.5);

      addLamp(outerX - riverDir * 2.2, 6.2, bv.z - bv.width * 0.4, 7.2);
      addLamp(outerX - riverDir * 2.2, 6.2, bv.z + bv.width * 0.4, 7.2);
      addBench(midX, 6.2, bv.z - 11, isM ? 0 : Math.PI);
      addBench(midX, 6.2, bv.z + 11, isM ? 0 : Math.PI);

      // Bold perimeter railing
      dummy.position.set(outerX, 8.1, bv.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.4, 0.34, bv.width);
      dummy.updateMatrix();
      railBars.push(dummy.matrix.clone());
      for (const s of [-1, 1]) {
        dummy.position.set(
          shoreFn(bv.z) + riverDir * (SHORE_BEVEL + bv.depth * 0.5),
          8.1,
          bv.z + s * (bv.width * 0.5 - 0.3)
        );
        dummy.scale.set(bv.depth, 0.34, 0.4);
        dummy.updateMatrix();
        railBars.push(dummy.matrix.clone());
      }
    }

    // 7. Pier pilings, bollards, railings & entry lamps
    for (const pier of PIERS) {
      const shoreX =
        pier.side === 'manhattan' ? getManhattanShoreX(pier.z) : getBrooklynShoreX(pier.z);
      const dir = pier.side === 'manhattan' ? 1 : -1;
      const cx = shoreX + dir * (SHORE_BEVEL + 4.8 + pier.length * 0.5);

      for (let c = 0; c < 5; c++) {
        for (let r = 0; r < 2; r++) {
          const px = cx - pier.length * 0.44 + (c / 4) * pier.length * 0.88;
          const pz = pier.z - pier.width * 0.44 + r * pier.width * 0.88;
          dummy.position.set(px, -0.6, pz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1.2, 1.0, 1.2);
          dummy.updateMatrix();
          pilings.push(dummy.matrix.clone());

          if (pier.kind !== 'seaport' && c > 0) {
            dummy.position.set(px, 4.35, pz + (r === 0 ? 1.1 : -1.1));
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            bollards.push(dummy.matrix.clone());
          }
        }
      }

      for (const sideS of [-1, 1]) {
        dummy.position.set(cx, 5.25, pier.z + sideS * (pier.width * 0.5 - 0.4));
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(pier.length - 2, 0.28, 0.34);
        dummy.updateMatrix();
        railBars.push(dummy.matrix.clone());
      }
      addLamp(shoreX + dir * (SHORE_BEVEL + 7.5), 4.6, pier.z - pier.width * 0.46, 7.2);
      addLamp(shoreX + dir * (SHORE_BEVEL + 7.5), 4.6, pier.z + pier.width * 0.46, 7.2);
    }

    return {
      buttresses,
      fenders,
      pavingTiles,
      upperSteps,
      railPosts,
      railBars,
      benchSeats,
      benchLegs,
      planterCurbs,
      planterBeds,
      shrubs,
      treeTrunks,
      treeCrowns,
      lampPosts,
      lampHeads,
      pilings,
      bollards,
    };
  }, [getManhattanShoreX, getBrooklynShoreX, belvederes]);

  useEffect(() => {
    const applyM = (mesh: THREE.InstancedMesh | null, matsArr: THREE.Matrix4[]) => {
      if (!mesh || matsArr.length === 0) return;
      matsArr.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    const applyC = (
      mesh: THREE.InstancedMesh | null,
      items: { matrix: THREE.Matrix4; color: THREE.Color }[]
    ) => {
      if (!mesh || items.length === 0) return;
      items.forEach((it, i) => {
        mesh.setMatrixAt(i, it.matrix);
        mesh.setColorAt(i, it.color);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    };

    applyM(buttressRef.current, details.buttresses);
    applyM(fenderRef.current, details.fenders);
    applyC(pavingTileRef.current, details.pavingTiles);
    applyM(upperStepRef.current, details.upperSteps);
    applyM(railPostRef.current, details.railPosts);
    applyM(railBarRef.current, details.railBars);
    applyM(benchSeatRef.current, details.benchSeats);
    applyM(benchLegRef.current, details.benchLegs);
    applyM(planterCurbRef.current, details.planterCurbs);
    applyM(planterBedRef.current, details.planterBeds);
    applyM(shrubRef.current, details.shrubs);
    applyM(treeTrunkRef.current, details.treeTrunks);
    applyC(treeCrownRef.current, details.treeCrowns);
    applyM(lampPostRef.current, details.lampPosts);
    applyM(lampHeadRef.current, details.lampHeads);
    applyM(pilingRef.current, details.pilings);
    applyM(bollardRef.current, details.bollards);
  }, [details]);

  useEffect(() => {
    return () => {
      Object.values(wallGeos).forEach((g) => g.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [wallGeos, mats]);

  const { canopyGeo, shrubGeo } = useMemo(
    () => ({
      canopyGeo: createDeciduousCanopyGeometry(),
      shrubGeo: createShrubClusterGeometry(),
    }),
    []
  );

  useEffect(() => {
    return () => {
      canopyGeo.dispose();
      shrubGeo.dispose();
    };
  }, [canopyGeo, shrubGeo]);

  // Subtle harbor derrick crane perched on Brooklyn main timber pier (z=225)
  const craneBaseX = getBrooklynShoreX(225) - (SHORE_BEVEL + 36);

  return (
    <group name="east-river-waterfront-system">
      {/* Bold continuous curved seawalls, waterline granite aprons, coping & multi-level promenades */}
      <mesh name="manhattan-waterline-footing" geometry={wallGeos.mFooting} material={mats.wetGranite} />
      <mesh name="brooklyn-waterline-footing" geometry={wallGeos.bFooting} material={mats.wetGranite} />
      <mesh name="manhattan-retaining-wall" geometry={wallGeos.mWall} material={mats.wallConcrete} receiveShadow />
      <mesh name="brooklyn-retaining-wall" geometry={wallGeos.bWall} material={mats.wallAccent} receiveShadow />
      <mesh name="manhattan-wall-coping" geometry={wallGeos.mCoping} material={mats.copingStone} receiveShadow />
      <mesh name="brooklyn-wall-coping" geometry={wallGeos.bCoping} material={mats.copingStone} receiveShadow />
      <mesh name="manhattan-lower-promenade" geometry={wallGeos.mPromenade} material={mats.concreteDeck} receiveShadow />
      <mesh name="brooklyn-timber-boardwalk" geometry={wallGeos.bBoardwalk} material={mats.timberDeck} receiveShadow />
      <mesh name="brooklyn-park-terrace-lawn" geometry={wallGeos.bParkLawn} material={mats.grassBed} receiveShadow />

      {/* Projecting viewing belvederes with architectural pergolas */}
      {belvederes.map((bv, i) => {
        const isM = bv.side === 'manhattan';
        const shoreFn = isM ? getManhattanShoreX : getBrooklynShoreX;
        const riverDir = isM ? 1 : -1;
        const cx = shoreFn(bv.z) + riverDir * (SHORE_BEVEL + bv.depth * 0.5 - 1.5);
        return (
          <group key={`bv-${i}`} name={`viewing-belvedere-${bv.side}-${i}`}>
            <mesh position={[cx, 2.8, bv.z]} material={mats.wallConcrete} receiveShadow castShadow>
              <boxGeometry args={[bv.depth, 5.6, bv.width]} />
            </mesh>
            <mesh position={[cx, 5.95, bv.z]} material={mats.copingStone} receiveShadow>
              <boxGeometry args={[bv.depth + 1.2, 0.68, bv.width + 1.2]} />
            </mesh>
            {bv.pergola && (
              <>
                {/* Crisp white-stone waterfront pavilion pergola columns & open trellis roof */}
                {[-1, 1].map((sx) =>
                  [-1, 0, 1].map((sz) => (
                    <mesh
                      key={`col-${sx}-${sz}`}
                      position={[cx + sx * (bv.depth * 0.34), 9.6, bv.z + sz * (bv.width * 0.32)]}
                      material={mats.pergolaWhite}
                    >
                      <boxGeometry args={[1.1, 7.0, 1.1]} />
                    </mesh>
                  ))
                )}
                <mesh position={[cx, 13.4, bv.z]} material={mats.pergolaWhite} castShadow>
                  <boxGeometry args={[bv.depth * 0.82, 0.9, bv.width * 0.78]} />
                </mesh>
              </>
            )}
          </group>
        );
      })}

      {/* Connected piers: Seaport 2-tier glass arcade (Manhattan) & working docks + crane (Brooklyn) */}
      {PIERS.map((pier, idx) => {
        const shoreX =
          pier.side === 'manhattan' ? getManhattanShoreX(pier.z) : getBrooklynShoreX(pier.z);
        const dir = pier.side === 'manhattan' ? 1 : -1;
        const cx = shoreX + dir * (SHORE_BEVEL + 4.8 + pier.length * 0.5);
        const deckMat = pier.kind === 'timber' ? mats.timberDeck : mats.concreteDeck;

        return (
          <group key={`pier-${idx}`} name={`waterfront-pier-${idx}`}>
            {/* Solid masonry abutment bridge linking pier directly onto seawall */}
            <mesh position={[shoreX + dir * (SHORE_BEVEL + 3.0), 3.0, pier.z]} material={mats.wallConcrete} receiveShadow>
              <boxGeometry args={[14, 4.8, pier.width + 3.5]} />
            </mesh>
            <mesh position={[cx, 2.0, pier.z]} receiveShadow castShadow material={deckMat}>
              <boxGeometry args={[pier.length, 4.0, pier.width]} />
            </mesh>
            <mesh position={[cx, 4.18, pier.z]} material={mats.copingStone}>
              <boxGeometry args={[pier.length + 1.2, 0.52, pier.width + 1.2]} />
            </mesh>

            {pier.kind === 'seaport' && (
              <>
                {/* Two-tier South Street Seaport-inspired glowing glass arcade pavilion */}
                <mesh position={[cx - dir * 5, 7.6, pier.z]} material={mats.pavilionGlass} castShadow>
                  <boxGeometry args={[pier.length * 0.62, 6.4, pier.width * 0.68]} />
                </mesh>
                <mesh position={[cx - dir * 5, 11.2, pier.z]} material={mats.pergolaWhite} castShadow>
                  <boxGeometry args={[pier.length * 0.72, 1.0, pier.width * 0.78]} />
                </mesh>
                <mesh position={[cx - dir * 9, 13.8, pier.z]} material={mats.pavilionGlass}>
                  <boxGeometry args={[pier.length * 0.44, 4.2, pier.width * 0.52]} />
                </mesh>
                <mesh position={[cx - dir * 9, 16.2, pier.z]} material={mats.pergolaWhite}>
                  <boxGeometry args={[pier.length * 0.5, 0.85, pier.width * 0.58]} />
                </mesh>
              </>
            )}

            {pier.kind === 'timber' && (
              <>
                <mesh
                  position={[cx - dir * 10, 6.8, pier.z - 2.6]}
                  material={idx === 2 ? mats.brickShed : mats.shedMetal}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[pier.length * 0.44, 5.2, pier.width * 0.52]} />
                </mesh>
                <mesh position={[cx - dir * 10, 9.75, pier.z - 2.6]} material={mats.darkSteel}>
                  <boxGeometry args={[pier.length * 0.48, 0.72, pier.width * 0.58]} />
                </mesh>
                {/* Grounded waterfront loading yard apron & stacked cargo crates tying dock to street */}
                <mesh position={[shoreX + dir * -12, 4.35, pier.z]} material={mats.concreteDeck} receiveShadow>
                  <boxGeometry args={[28, 0.7, pier.width + 18]} />
                </mesh>
                <mesh position={[cx + dir * 8, 5.2, pier.z + 5.5]} material={mats.timberDeck} castShadow>
                  <boxGeometry args={[5.4, 2.1, 3.6]} />
                </mesh>
                <mesh position={[cx + dir * 13.8, 5.0, pier.z + 5.5]} material={mats.craneYellow} castShadow>
                  <boxGeometry args={[4.2, 1.8, 3.1]} />
                </mesh>
              </>
            )}

            {pier.kind === 'concrete' && (
              <>
                {/* Industrial concrete dock service yard & utility shed */}
                <mesh position={[shoreX + dir * -11, 4.35, pier.z]} material={mats.concreteDeck} receiveShadow>
                  <boxGeometry args={[24, 0.7, pier.width + 14]} />
                </mesh>
                <mesh position={[cx - dir * 8, 6.4, pier.z]} material={mats.shedMetal} castShadow>
                  <boxGeometry args={[pier.length * 0.36, 4.6, pier.width * 0.48]} />
                </mesh>
              </>
            )}
          </group>
        );
      })}

      {/* Subtle harbor derrick crane beside Brooklyn timber dock (z = 225) */}
      <group name="brooklyn-dock-crane" position={[craneBaseX, 4.4, 232]}>
        <mesh position={[0, 4.5, 0]} material={mats.craneYellow} castShadow>
          <boxGeometry args={[4.2, 9.0, 4.2]} />
        </mesh>
        <mesh position={[0, 9.6, 0]} material={mats.darkSteel}>
          <boxGeometry args={[5.2, 1.6, 5.2]} />
        </mesh>
        <mesh position={[-8.5, 16.5, 0]} rotation={[0, 0, 0.62]} material={mats.craneYellow} castShadow>
          <boxGeometry args={[1.5, 22.0, 1.5]} />
        </mesh>
      </group>

      {/* Instanced waterfront elements */}
      <instancedMesh ref={buttressRef} name="seawall-buttresses" args={[undefined, undefined, details.buttresses.length]} material={mats.copingStone}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={fenderRef} name="waterline-fenders" args={[undefined, undefined, details.fenders.length]} material={mats.timberDark}>
        <cylinderGeometry args={[0.6, 0.75, 1, 6]} />
      </instancedMesh>
      <instancedMesh ref={pavingTileRef} name="promenade-paving-tiles" args={[undefined, undefined, details.pavingTiles.length]} material={mats.pavingStone} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={upperStepRef} name="promenade-upper-curbs" args={[undefined, undefined, details.upperSteps.length]} material={mats.copingStone} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={railPostRef} name="promenade-rail-posts" args={[undefined, undefined, details.railPosts.length]} material={mats.darkSteel}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={railBarRef} name="promenade-rail-bars" args={[undefined, undefined, details.railBars.length]} material={mats.darkSteel}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={benchSeatRef} name="promenade-bench-seats" args={[undefined, undefined, details.benchSeats.length]} material={mats.timberDeck}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={benchLegRef} name="promenade-bench-legs" args={[undefined, undefined, details.benchLegs.length]} material={mats.darkSteel}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={planterCurbRef} name="waterfront-planter-curbs" args={[undefined, undefined, details.planterCurbs.length]} material={mats.copingStone}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={planterBedRef} name="waterfront-planter-beds" args={[undefined, undefined, details.planterBeds.length]} material={mats.grassBed}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh
        ref={shrubRef}
        name="waterfront-shrubs"
        args={[shrubGeo, mats.shrubGreen, details.shrubs.length]}
      />
      <instancedMesh ref={treeTrunkRef} name="waterfront-tree-trunks" args={[undefined, undefined, details.treeTrunks.length]} material={mats.timberDark}>
        <cylinderGeometry args={[0.7, 1.0, 1, 5]} />
      </instancedMesh>
      <instancedMesh
        ref={treeCrownRef}
        name="waterfront-tree-crowns"
        args={[canopyGeo, mats.treeGreen, details.treeCrowns.length]}
      />
      <instancedMesh ref={lampPostRef} name="waterfront-lamp-posts" args={[undefined, undefined, details.lampPosts.length]} material={mats.darkSteel}>
        <cylinderGeometry args={[0.6, 0.9, 1, 6]} />
      </instancedMesh>
      <instancedMesh ref={lampHeadRef} name="waterfront-lamp-globes" args={[undefined, undefined, details.lampHeads.length]} material={mats.lampGlow}>
        <sphereGeometry args={[0.55, 6, 6]} />
      </instancedMesh>
      <instancedMesh ref={pilingRef} name="waterfront-pier-pilings" args={[undefined, undefined, details.pilings.length]} material={mats.timberDark}>
        <cylinderGeometry args={[0.9, 1.05, 5.8, 6]} />
      </instancedMesh>
      <instancedMesh ref={bollardRef} name="waterfront-mooring-bollards" args={[undefined, undefined, details.bollards.length]} material={mats.darkSteel}>
        <cylinderGeometry args={[0.5, 0.6, 1.3, 6]} />
      </instancedMesh>

      {/* Moored harbor workboats along Brooklyn docks */}
      {workboats.map((wb, i) => (
        <Workboat key={`wb-${i}`} config={wb} mats={mats} />
      ))}
    </group>
  );
}
