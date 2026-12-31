import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GWENS_ROADWAY_BOUNDS as B } from '../camera/gwensPlatformConfig';
import { createSeededRandom } from '../../utils/textures';

const MAX_ACTIVE_CARS = 2;
const SPAWN_INTERVAL_MIN = 9.5;
const SPAWN_INTERVAL_MAX = 11.5;

interface ActiveCar {
  active: boolean;
  x: number;
  laneIdx: number;
  speed: number;
  length: number;
  width: number;
  bodyHeight: number;
  cabinHeight: number;
  wheelRadius: number;
  color: THREE.Color;
}

const CAR_PALETTE = [
  '#2c343f',
  '#dad6cd',
  '#5d6872',
  '#8a3b32',
  '#d9aa38',
  '#384c60',
  '#adb5bc',
] as const;

/** Procedural concrete paving texture with subtle slab variation, expansion joints & foot-traffic wear. */
function createPromenadePavingTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rand = createSeededRandom(8842);
    ctx.fillStyle = '#92887e';
    ctx.fillRect(0, 0, size, size);

    const cols = 4;
    const rows = 4;
    const cw = size / cols;
    const rh = size / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const shade = Math.floor(136 + (rand() - 0.5) * 18);
        const warm = Math.floor(shade - 6 + (rand() - 0.5) * 6);
        const cool = Math.floor(warm - 8 + (rand() - 0.5) * 5);
        ctx.fillStyle = `rgb(${shade}, ${warm}, ${cool})`;
        ctx.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);
      }
    }

    // Fine granite aggregate speckle & gentle weathered wear
    for (let i = 0; i < 6500; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const alpha = 0.04 + rand() * 0.07;
      ctx.fillStyle = rand() < 0.5 ? `rgba(240,232,222,${alpha})` : `rgba(58,52,46,${alpha})`;
      const s = 1 + rand() * 2;
      ctx.fillRect(x, y, s, s);
    }

    // Crisp recessed slab joint lines
    ctx.strokeStyle = 'rgba(54, 48, 42, 0.52)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= cols; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cw, 0);
      ctx.lineTo(i * cw, size);
      ctx.stroke();
    }
    for (let j = 0; j <= rows; j++) {
      ctx.beginPath();
      ctx.moveTo(0, j * rh);
      ctx.lineTo(size, j * rh);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(92, 1.4);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Procedural worn urban asphalt texture for the covered highway lanes. */
function createAsphaltTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rand = createSeededRandom(3197);
    ctx.fillStyle = '#33373e';
    ctx.fillRect(0, 0, size, size);

    // Subtle longitudinal tire-wear bands
    const band = ctx.createLinearGradient(0, 0, 0, size);
    band.addColorStop(0.0, 'rgba(20,22,26,0.28)');
    band.addColorStop(0.24, 'rgba(72,76,84,0.16)');
    band.addColorStop(0.5, 'rgba(22,24,28,0.22)');
    band.addColorStop(0.76, 'rgba(72,76,84,0.16)');
    band.addColorStop(1.0, 'rgba(20,22,26,0.28)');
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 4200; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const v = rand() < 0.5 ? 210 : 18;
      ctx.fillStyle = `rgba(${v},${v},${v},${0.04 + rand() * 0.06})`;
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(78, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Substantial shore-to-shore East River waterfront viaduct matching *The Amazing Spider-Man 2*:
 * - Thick engineered concrete deck slab (1.35 m) + stepped edge fascia aprons
 * - Deep longitudinal plate girders (2.2 m) with lower flange plates & transverse crossbeams
 * - Substantial 1.15 m steel H-columns with bolted plinths, knee braces & submerged caissons
 * - 2.05 m deep structural steel roof framework, trusses, purlins & standing-seam ribs
 * - Textured pedestrian promenade with taller 1.34 m curved-bar steel railing + warm wood cap
 * - Slim classic NYC waterfront pedestrian streetlights & low tapered safety posts (NO black cylinders)
 * - Sparse controlled traffic: max 2 active cars, ~10 s arrivals, strictly inside roadway lanes
 */
export function GwensPlatform() {
  const caissonRef = useRef<THREE.InstancedMesh | null>(null);
  const baseplateRef = useRef<THREE.InstancedMesh | null>(null);
  const columnRef = useRef<THREE.InstancedMesh | null>(null);
  const bentBeamRef = useRef<THREE.InstancedMesh | null>(null);
  const floorBeamRef = useRef<THREE.InstancedMesh | null>(null);
  const braceRef = useRef<THREE.InstancedMesh | null>(null);
  const kneeBraceRef = useRef<THREE.InstancedMesh | null>(null);
  const roofTrussRef = useRef<THREE.InstancedMesh | null>(null);
  const trussWebRef = useRef<THREE.InstancedMesh | null>(null);
  const purlinRef = useRef<THREE.InstancedMesh | null>(null);
  const railPostRef = useRef<THREE.InstancedMesh | null>(null);
  const railFlangeRef = useRef<THREE.InstancedMesh | null>(null);
  const railBalusterRef = useRef<THREE.InstancedMesh | null>(null);
  const lampPoleRef = useRef<THREE.InstancedMesh | null>(null);
  const lampBaseRef = useRef<THREE.InstancedMesh | null>(null);
  const lampArmRef = useRef<THREE.InstancedMesh | null>(null);
  const lampGlobeRef = useRef<THREE.InstancedMesh | null>(null);
  const safetyPostRef = useRef<THREE.InstancedMesh | null>(null);
  const safetyCollarRef = useRef<THREE.InstancedMesh | null>(null);
  const laneDashRef = useRef<THREE.InstancedMesh | null>(null);
  const overheadLampRef = useRef<THREE.InstancedMesh | null>(null);
  const southPostRef = useRef<THREE.InstancedMesh | null>(null);

  const carBodyRef = useRef<THREE.InstancedMesh | null>(null);
  const carCabinRef = useRef<THREE.InstancedMesh | null>(null);
  const carWheelRef = useRef<THREE.InstancedMesh | null>(null);
  const carHeadlightRef = useRef<THREE.InstancedMesh | null>(null);
  const carTaillightRef = useRef<THREE.InstancedMesh | null>(null);

  const spanLen = B.xEast - B.xWest; // 956 m
  const spanMidX = (B.xEast + B.xWest) * 0.5;
  const totalWidth = B.zRoadLand - B.zPromenadeRiver; // 27.5 m
  const totalMidZ = (B.zRoadLand + B.zPromenadeRiver) * 0.5;
  const promWidth = B.zRoadRiver - B.zPromenadeRiver; // 9.5 m
  const promMidZ = (B.zRoadRiver + B.zPromenadeRiver) * 0.5;
  const roadWidth = B.zRoadLand - B.zRoadRiver; // 18.0 m
  const roadMidZ = (B.zRoadLand + B.zRoadRiver) * 0.5;

  const { mats, textures } = useMemo(() => {
    const promTex = createPromenadePavingTexture();
    const asphaltTex = createAsphaltTexture();

    return {
      textures: [promTex, asphaltTex],
      mats: {
        promenade: new THREE.MeshStandardMaterial({
          map: promTex,
          color: '#d4ccc3',
          roughness: 0.9,
          metalness: 0.04,
        }),
        asphalt: new THREE.MeshStandardMaterial({
          map: asphaltTex,
          color: '#c8ccd2',
          roughness: 0.9,
          metalness: 0.05,
        }),
        concrete: new THREE.MeshStandardMaterial({
          color: '#8f8980',
          roughness: 0.87,
          metalness: 0.04,
        }),
        concreteDark: new THREE.MeshStandardMaterial({
          color: '#5b5854',
          roughness: 0.92,
          metalness: 0.03,
        }),
        steelGirder: new THREE.MeshStandardMaterial({
          color: '#46515c',
          emissive: '#1b2028',
          emissiveIntensity: 0.32,
          roughness: 0.5,
          metalness: 0.68,
          envMapIntensity: 1.25,
        }),
        steelDark: new THREE.MeshStandardMaterial({
          color: '#313942',
          emissive: '#12161c',
          emissiveIntensity: 0.28,
          roughness: 0.48,
          metalness: 0.74,
          envMapIntensity: 1.2,
        }),
        railingSteel: new THREE.MeshStandardMaterial({
          color: '#2a3339',
          roughness: 0.42,
          metalness: 0.76,
        }),
        handrailWood: new THREE.MeshStandardMaterial({
          color: '#8e4d38',
          emissive: '#2c130c',
          emissiveIntensity: 0.22,
          roughness: 0.56,
          metalness: 0.14,
        }),
        lampMetal: new THREE.MeshStandardMaterial({
          color: '#2a3036',
          roughness: 0.4,
          metalness: 0.78,
        }),
        lampGlow: new THREE.MeshBasicMaterial({
          color: '#ffdfac',
        }),
        safetyPost: new THREE.MeshStandardMaterial({
          color: '#6e6a64',
          roughness: 0.78,
          metalness: 0.22,
        }),
        safetyCollar: new THREE.MeshStandardMaterial({
          color: '#b88f5a',
          roughness: 0.4,
          metalness: 0.68,
        }),
        roofDeck: new THREE.MeshStandardMaterial({
          color: '#3a434d',
          emissive: '#1c222a',
          emissiveIntensity: 0.3,
          roughness: 0.68,
          metalness: 0.48,
        }),
        lineWhite: new THREE.MeshBasicMaterial({ color: '#ddd7ca' }),
        lineYellow: new THREE.MeshBasicMaterial({ color: '#d4a64d' }),
        lampWarm: new THREE.MeshBasicMaterial({ color: '#ffe4b4' }),
        carBody: new THREE.MeshStandardMaterial({
          color: '#d8dade',
          roughness: 0.34,
          metalness: 0.62,
          envMapIntensity: 1.25,
        }),
        carCabin: new THREE.MeshStandardMaterial({
          color: '#212e3b',
          roughness: 0.2,
          metalness: 0.78,
        }),
        tireMat: new THREE.MeshStandardMaterial({
          color: '#181a1d',
          roughness: 0.95,
          metalness: 0.08,
        }),
        headlight: new THREE.MeshBasicMaterial({ color: '#fff2d6' }),
        taillight: new THREE.MeshBasicMaterial({ color: '#eb4636' }),
      },
    };
  }, []);

  const inst = useMemo(() => {
    const dummy = new THREE.Object3D();
    const caissons: THREE.Matrix4[] = [];
    const baseplates: THREE.Matrix4[] = [];
    const columns: THREE.Matrix4[] = [];
    const bentBeams: THREE.Matrix4[] = [];
    const floorBeams: THREE.Matrix4[] = [];
    const braces: THREE.Matrix4[] = [];
    const kneeBraces: THREE.Matrix4[] = [];
    const roofTrusses: THREE.Matrix4[] = [];
    const trussWebs: THREE.Matrix4[] = [];
    const purlins: THREE.Matrix4[] = [];
    const railPosts: THREE.Matrix4[] = [];
    const railFlanges: THREE.Matrix4[] = [];
    const railBalusters: THREE.Matrix4[] = [];
    const lampPoles: THREE.Matrix4[] = [];
    const lampBases: THREE.Matrix4[] = [];
    const lampArms: THREE.Matrix4[] = [];
    const lampGlobes: THREE.Matrix4[] = [];
    const safetyPosts: THREE.Matrix4[] = [];
    const safetyCollars: THREE.Matrix4[] = [];
    const laneDashes: THREE.Matrix4[] = [];
    const overheadLamps: THREE.Matrix4[] = [];
    const southPosts: THREE.Matrix4[] = [];

    const zNorthCol = B.zRoadRiver + 0.65; // 392.15
    const zSouthCol = B.zRoadLand - 0.7;   // 408.8
    const zPromPile = B.zPromenadeRiver + 1.2; // 383.2

    const colTopY = B.roofUnderY;
    const colH = colTopY - B.groundY;
    const colMidY = (colTopY + B.groundY) * 0.5;
    const pileTopY = B.deckY - 1.3;
    const pileH = pileTopY - B.groundY;

    // 1. Substantial structural steel bents, submerged caissons, crossbeams & knee braces every 30 m
    for (let x = B.columnStartX; x <= B.columnEndX; x += B.columnStepX) {
      // River-edge promenade pile & concrete footing (strictly below deck!)
      dummy.position.set(x, 0.25, zPromPile);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(2.8, 6.8, 2.8);
      dummy.updateMatrix();
      caissons.push(dummy.matrix.clone());

      dummy.position.set(x, B.groundY + pileH * 0.5, zPromPile);
      dummy.scale.set(1.05, pileH, 1.05);
      dummy.updateMatrix();
      columns.push(dummy.matrix.clone());

      // Main covered highway 1.15 m steel H-columns with bolted concrete plinths & gusset caps
      for (const z of [zNorthCol, zSouthCol]) {
        dummy.position.set(x, 0.45, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(3.2, 7.2, 3.2);
        dummy.updateMatrix();
        caissons.push(dummy.matrix.clone());

        // Bolted baseplate & upper roof cap haunch
        dummy.position.set(x, 4.18, z);
        dummy.scale.set(1.95, 0.42, 1.95);
        dummy.updateMatrix();
        baseplates.push(dummy.matrix.clone());

        dummy.position.set(x, B.deckY - 2.35, z);
        dummy.scale.set(1.75, 0.55, 1.75);
        dummy.updateMatrix();
        baseplates.push(dummy.matrix.clone());

        dummy.position.set(x, B.roofUnderY - 0.5, z);
        dummy.scale.set(1.9, 1.0, 1.9);
        dummy.updateMatrix();
        baseplates.push(dummy.matrix.clone());

        dummy.position.set(x, colMidY, z);
        dummy.scale.set(1.15, colH, 1.15);
        dummy.updateMatrix();
        columns.push(dummy.matrix.clone());

        // Longitudinal upper knee-brace haunches connecting column smoothly to roof fascia
        for (const sgn of [-1, 1]) {
          dummy.position.set(x + sgn * 1.15, B.roofUnderY - 1.0, z);
          dummy.rotation.set(0, 0, sgn * -Math.PI * 0.25);
          dummy.scale.set(0.36, 2.7, 0.42);
          dummy.updateMatrix();
          kneeBraces.push(dummy.matrix.clone());
        }
      }

      // Continuous concrete pile cap beam tying river & roadway caissons together
      dummy.position.set(x, 0.85, totalMidZ);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(2.3, 1.65, totalWidth + 1.2);
      dummy.updateMatrix();
      caissons.push(dummy.matrix.clone());

      // Heavy transverse under-deck box crossbeam (1.75 m tall!)
      dummy.position.set(x, B.deckY - 2.05, totalMidZ);
      dummy.scale.set(1.5, 1.75, totalWidth + 1.1);
      dummy.updateMatrix();
      bentBeams.push(dummy.matrix.clone());

      // Under-deck diagonal steel X-bracing between north & south roadway piers
      const diagH = 4.6;
      const diagW = roadWidth - 2.2;
      const diagLen = Math.hypot(diagW, diagH);
      const angleX = Math.atan2(diagW, diagH);
      for (const sgn of [-1, 1]) {
        dummy.position.set(x, 3.8, roadMidZ);
        dummy.rotation.set(sgn * angleX, 0, 0);
        dummy.scale.set(0.34, diagLen, 0.34);
        dummy.updateMatrix();
        braces.push(dummy.matrix.clone());
      }
    }

    // 2. Intermediate transverse under-deck steel floorbeams every 15 m (between bents)
    for (let x = B.columnStartX + 15; x <= B.columnEndX - 15; x += 30) {
      dummy.position.set(x, B.deckY - 1.85, totalMidZ);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.75, 1.25, totalWidth + 0.4);
      dummy.updateMatrix();
      floorBeams.push(dummy.matrix.clone());
    }

    // 3. Continuous longitudinal roof purlins tying every truss edge-to-edge
    for (const pz of [B.zRoadRiver + 1.0, B.zRoadRiver + 5.8, roadMidZ, B.zRoadLand - 5.8, B.zRoadLand - 1.0]) {
      dummy.position.set(spanMidX, B.roofUnderY + 1.15, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(spanLen + 0.8, 0.44, 0.44);
      dummy.updateMatrix();
      purlins.push(dummy.matrix.clone());
    }

    // 4. Deep repeating transverse Warren roof trusses, exterior standing-seam ribs & warm lamps every 15 m
    const roofSpanZ = roadWidth + 2.0;
    for (let x = B.xWest + 10; x <= B.xEast - 10; x += 15) {
      for (const ty of [B.roofUnderY, B.roofUnderY + 1.38]) {
        dummy.position.set(x, ty, roadMidZ);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.62, 0.44, roofSpanZ);
        dummy.updateMatrix();
        roofTrusses.push(dummy.matrix.clone());
      }
      // Exterior standing-seam structural rib along top of the thicker roof deck
      dummy.position.set(x, B.roofTopY + 0.34, roadMidZ);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.55, 0.24, roofSpanZ + 0.3);
      dummy.updateMatrix();
      roofTrusses.push(dummy.matrix.clone());

      const bays = 6;
      const bayZ = roadWidth / bays;
      for (let b = 0; b < bays; b++) {
        const bz = B.zRoadRiver + (b + 0.5) * bayZ;
        const wl = Math.hypot(bayZ, 1.38);
        const wa = Math.atan2(bayZ, 1.38);
        dummy.position.set(x, B.roofUnderY + 0.69, bz);
        dummy.rotation.set((b % 2 === 0 ? 1 : -1) * wa, 0, 0);
        dummy.scale.set(0.24, wl, 0.24);
        dummy.updateMatrix();
        trussWebs.push(dummy.matrix.clone());
      }

      dummy.position.set(x, B.roofUnderY - 0.2, roadMidZ - 3.0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1.35, 0.14, 2.0);
      dummy.updateMatrix();
      overheadLamps.push(dummy.matrix.clone());
    }

    // 5. Realistic pedestrian safety railing (1.60 m above deck) along river-facing edge
    const railBaseY = B.deckY + 0.18;
    const railTopY = B.deckY + 1.6;
    const postStep = 2.6;
    for (let x = B.xWest + 4; x <= B.xEast - 4; x += postStep) {
      // Base flange anchored cleanly onto concrete coping curb
      dummy.position.set(x, railBaseY + 0.03, B.zRailing);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.24, 0.06, 0.26);
      dummy.updateMatrix();
      railFlanges.push(dummy.matrix.clone());

      dummy.position.set(x, (railBaseY + railTopY) * 0.5, B.zRailing);
      dummy.scale.set(0.13, railTopY - railBaseY, 0.13);
      dummy.updateMatrix();
      railPosts.push(dummy.matrix.clone());

      if (x + postStep <= B.xEast - 4) {
        const subCount = 7;
        for (let k = 1; k <= subCount; k++) {
          const frac = k / (subCount + 1);
          const bx = x + frac * postStep;
          const belly = Math.sin(frac * Math.PI) * 0.09; // delicate waterfront bow
          dummy.position.set(bx, (railBaseY + railTopY) * 0.5 - 0.02, B.zRailing - belly);
          dummy.scale.set(0.032, railTopY - railBaseY - 0.26, 0.032);
          dummy.updateMatrix();
          railBalusters.push(dummy.matrix.clone());
        }
      }
    }

    // 6. Slim classic NYC waterfront PEDESTRIAN STREETLIGHTS (replaces awkward black cylinders!)
    for (let x = -402; x <= 406; x += 36) {
      if (Math.abs(x - -330) < 12) continue; // keep Gwen's immediate foreground view completely open
      const lz = B.zRailing + 0.65;
      // Decorative cast-bronze pedestal base collar
      dummy.position.set(x, B.deckY + 0.34, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.24, 0.54, 0.24);
      dummy.updateMatrix();
      lampBases.push(dummy.matrix.clone());

      // Slim tapered dark pole (3.8 m tall above deck)
      dummy.position.set(x, B.deckY + 2.15, lz);
      dummy.scale.set(0.085, 3.6, 0.085);
      dummy.updateMatrix();
      lampPoles.push(dummy.matrix.clone());

      // Sleek short outreach bracket curving slightly over the walkway (+Z)
      dummy.position.set(x, B.deckY + 3.92, lz + 0.26);
      dummy.scale.set(0.055, 0.06, 0.56);
      dummy.updateMatrix();
      lampArms.push(dummy.matrix.clone());

      // Discreet warm acorn/lantern globe
      dummy.position.set(x, B.deckY + 3.84, lz + 0.5);
      dummy.scale.set(0.18, 0.24, 0.18);
      dummy.updateMatrix();
      lampGlobes.push(dummy.matrix.clone());
    }

    // 7. Slim, low waterfront pedestrian safety posts along the promenade/roadway curb edge
    const safetyPostZ = B.zRoadRiver - 0.55;
    for (let x = -420; x <= 440; x += 15) {
      if (Math.abs(((x - B.columnStartX) % B.columnStepX + B.columnStepX) % B.columnStepX) < 2) continue;
      dummy.position.set(x, B.deckY + 0.42, safetyPostZ);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.14, 0.84, 0.14);
      dummy.updateMatrix();
      safetyPosts.push(dummy.matrix.clone());

      // Subtle bronze reflective collar band near top of each post
      dummy.position.set(x, B.deckY + 0.72, safetyPostZ);
      dummy.scale.set(0.155, 0.08, 0.155);
      dummy.updateMatrix();
      safetyCollars.push(dummy.matrix.clone());
    }

    // 8. South (+Z) guardrail posts & dashed lane dividers inside the covered highway
    const dividerZ = (B.lanesZ[0] + B.lanesZ[1]) * 0.5;
    for (let x = B.xWest + 12; x <= B.xEast - 12; x += 12) {
      dummy.position.set(x, B.deckY + 0.025, dividerZ);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(4.8, 0.035, 0.2);
      dummy.updateMatrix();
      laneDashes.push(dummy.matrix.clone());

      dummy.position.set(x, B.deckY + 1.25, B.zRoadLand - 0.45);
      dummy.scale.set(0.16, 0.9, 0.16);
      dummy.updateMatrix();
      southPosts.push(dummy.matrix.clone());
    }

    return {
      caissons,
      baseplates,
      columns,
      bentBeams,
      floorBeams,
      braces,
      kneeBraces,
      roofTrusses,
      trussWebs,
      purlins,
      railPosts,
      railFlanges,
      railBalusters,
      lampPoles,
      lampBases,
      lampArms,
      lampGlobes,
      safetyPosts,
      safetyCollars,
      laneDashes,
      overheadLamps,
      southPosts,
    };
  }, [roadMidZ, roadWidth, spanLen, spanMidX, totalMidZ, totalWidth]);

  /** Controlled SPARSE traffic pool: max 2 active cars, ~10 s arrival interval. */
  const randRef = useRef(createSeededRandom(2014));
  const nextSpawnTimerRef = useRef(9.8);
  const carsRef = useRef<ActiveCar[] | null>(null);
  if (!carsRef.current) {
    carsRef.current = [
      {
        active: true,
        x: -185.0,
        laneIdx: 0,
        speed: 17.5,
        length: 4.5,
        width: 1.95,
        bodyHeight: 0.7,
        cabinHeight: 0.56,
        wheelRadius: 0.33,
        color: new THREE.Color('#d9aa38'),
      },
      {
        active: false,
        x: B.xEast - 14,
        laneIdx: 1,
        speed: 22.0,
        length: 4.7,
        width: 2.0,
        bodyHeight: 0.82,
        cabinHeight: 0.62,
        wheelRadius: 0.35,
        color: new THREE.Color('#384c60'),
      },
    ];
  }

  const carDummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const apply = (mesh: THREE.InstancedMesh | null, list: THREE.Matrix4[]) => {
      if (!mesh || list.length === 0) return;
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    apply(caissonRef.current, inst.caissons);
    apply(baseplateRef.current, inst.baseplates);
    apply(columnRef.current, inst.columns);
    apply(bentBeamRef.current, inst.bentBeams);
    apply(floorBeamRef.current, inst.floorBeams);
    apply(braceRef.current, inst.braces);
    apply(kneeBraceRef.current, inst.kneeBraces);
    apply(roofTrussRef.current, inst.roofTrusses);
    apply(trussWebRef.current, inst.trussWebs);
    apply(purlinRef.current, inst.purlins);
    apply(railPostRef.current, inst.railPosts);
    apply(railFlangeRef.current, inst.railFlanges);
    apply(railBalusterRef.current, inst.railBalusters);
    apply(lampPoleRef.current, inst.lampPoles);
    apply(lampBaseRef.current, inst.lampBases);
    apply(lampArmRef.current, inst.lampArms);
    apply(lampGlobeRef.current, inst.lampGlobes);
    apply(safetyPostRef.current, inst.safetyPosts);
    apply(safetyCollarRef.current, inst.safetyCollars);
    apply(laneDashRef.current, inst.laneDashes);
    apply(overheadLampRef.current, inst.overheadLamps);
    apply(southPostRef.current, inst.southPosts);
  }, [inst]);

  useFrame((_, rawDelta) => {
    if (
      !carBodyRef.current ||
      !carCabinRef.current ||
      !carWheelRef.current ||
      !carHeadlightRef.current ||
      !carTaillightRef.current ||
      !carsRef.current
    ) {
      return;
    }

    const dt = Math.min(rawDelta, 0.1);
    const pool = carsRef.current;
    const rand = randRef.current;

    nextSpawnTimerRef.current -= dt;
    if (nextSpawnTimerRef.current <= 0) {
      const inactive = pool.find((c) => !c.active);
      if (inactive) {
        const isSuv = rand() < 0.38;
        const laneIdx = rand() < 0.5 ? 0 : 1;
        const zCenter = B.lanesZ[laneIdx];
        const width = isSuv ? 2.08 : 1.9;
        if (zCenter - width * 0.5 >= B.roadMinZ && zCenter + width * 0.5 <= B.roadMaxZ) {
          inactive.active = true;
          inactive.x = B.xEast - 14.0;
          inactive.laneIdx = laneIdx;
          inactive.speed = 18.0 + rand() * 5.0;
          inactive.length = isSuv ? 4.85 : 4.4;
          inactive.width = width;
          inactive.bodyHeight = isSuv ? 0.86 : 0.68;
          inactive.cabinHeight = isSuv ? 0.64 : 0.54;
          inactive.wheelRadius = isSuv ? 0.36 : 0.32;
          inactive.color.set(
            rand() < 0.25 ? '#d9aa38' : CAR_PALETTE[Math.floor(rand() * CAR_PALETTE.length)]
          );
        }
      }
      nextSpawnTimerRef.current =
        SPAWN_INTERVAL_MIN + rand() * (SPAWN_INTERVAL_MAX - SPAWN_INTERVAL_MIN);
    }

    let wheelIdx = 0;
    for (let i = 0; i < MAX_ACTIVE_CARS; i++) {
      const c = pool[i];
      if (c.active) {
        c.x -= c.speed * dt;
        if (c.x < B.xWest + 14.0) c.active = false;
      }

      if (!c.active) {
        carDummy.position.set(0, -200, 0);
        carDummy.scale.set(0, 0, 0);
        carDummy.rotation.set(0, 0, 0);
        carDummy.updateMatrix();
        carBodyRef.current.setMatrixAt(i, carDummy.matrix);
        carCabinRef.current.setMatrixAt(i, carDummy.matrix);
        carHeadlightRef.current.setMatrixAt(i, carDummy.matrix);
        carTaillightRef.current.setMatrixAt(i, carDummy.matrix);
        for (let w = 0; w < 4; w++) carWheelRef.current.setMatrixAt(wheelIdx++, carDummy.matrix);
        continue;
      }

      const z = B.lanesZ[c.laneIdx];
      const baseY = B.deckY;
      const bodyBottomY = baseY + c.wheelRadius * 0.85;
      const bodyCenterY = bodyBottomY + c.bodyHeight * 0.5;

      carDummy.position.set(c.x, bodyCenterY, z);
      carDummy.rotation.set(0, 0, 0);
      carDummy.scale.set(c.length, c.bodyHeight, c.width);
      carDummy.updateMatrix();
      carBodyRef.current.setMatrixAt(i, carDummy.matrix);
      carBodyRef.current.setColorAt(i, c.color);

      carDummy.position.set(c.x + c.length * 0.08, bodyBottomY + c.bodyHeight + c.cabinHeight * 0.48, z);
      carDummy.scale.set(c.length * 0.54, c.cabinHeight, c.width * 0.86);
      carDummy.updateMatrix();
      carCabinRef.current.setMatrixAt(i, carDummy.matrix);

      for (const wx of [-c.length * 0.31, c.length * 0.31]) {
        for (const wz of [-c.width * 0.49, c.width * 0.49]) {
          carDummy.position.set(c.x + wx, baseY + c.wheelRadius, z + wz);
          carDummy.rotation.set(Math.PI / 2, 0, 0);
          carDummy.scale.set(c.wheelRadius, 0.26, c.wheelRadius);
          carDummy.updateMatrix();
          carWheelRef.current.setMatrixAt(wheelIdx++, carDummy.matrix);
        }
      }

      carDummy.position.set(c.x - c.length * 0.505, bodyCenterY, z);
      carDummy.rotation.set(0, 0, 0);
      carDummy.scale.set(0.08, 0.22, c.width * 0.72);
      carDummy.updateMatrix();
      carHeadlightRef.current.setMatrixAt(i, carDummy.matrix);

      carDummy.position.set(c.x + c.length * 0.505, bodyCenterY + 0.04, z);
      carDummy.scale.set(0.08, 0.2, c.width * 0.74);
      carDummy.updateMatrix();
      carTaillightRef.current.setMatrixAt(i, carDummy.matrix);
    }

    carBodyRef.current.instanceMatrix.needsUpdate = true;
    if (carBodyRef.current.instanceColor) carBodyRef.current.instanceColor.needsUpdate = true;
    carCabinRef.current.instanceMatrix.needsUpdate = true;
    carWheelRef.current.instanceMatrix.needsUpdate = true;
    carHeadlightRef.current.instanceMatrix.needsUpdate = true;
    carTaillightRef.current.instanceMatrix.needsUpdate = true;
  });

  useEffect(() => {
    return () => {
      textures.forEach((t) => t.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [mats, textures]);

  return (
    <group name="gwens-waterfront-promenade-and-covered-roadway">
      {/* A. SUBSTANTIAL OPEN RIVER-FACING PEDESTRIAN PROMENADE (1.35 m deep concrete deck slab) */}
      <mesh position={[spanMidX, B.deckY - 0.675, promMidZ]} material={mats.promenade} receiveShadow castShadow>
        <boxGeometry args={[spanLen, 1.35, promWidth]} />
      </mesh>
      {/* Stepped concrete side fascia apron giving visible architectural depth from afar */}
      <mesh position={[spanMidX, B.deckY - 0.85, B.zPromenadeRiver - 0.22]} material={mats.concrete}>
        <boxGeometry args={[spanLen, 1.75, 0.55]} />
      </mesh>
      {/* River-edge concrete coping lip directly beneath pedestrian railing */}
      <mesh position={[spanMidX, B.deckY + 0.09, B.zRailing]} material={mats.concrete} receiveShadow>
        <boxGeometry args={[spanLen, 0.18, 0.66]} />
      </mesh>
      {/* Subtle bike/buffer white stripes separating walkway from covered roadway */}
      <mesh position={[spanMidX, B.deckY + 0.016, B.zRoadRiver - 1.6]} material={mats.lineWhite}>
        <boxGeometry args={[spanLen - 12, 0.03, 0.16]} />
      </mesh>
      <mesh position={[spanMidX, B.deckY + 0.016, B.zRoadRiver - 0.8]} material={mats.lineWhite}>
        <boxGeometry args={[spanLen - 12, 0.03, 0.18]} />
      </mesh>
      {/* Low protective concrete curb dividing promenade from covered vehicle lanes */}
      <mesh position={[spanMidX, B.deckY + 0.1, B.zRoadRiver + 0.3]} material={mats.concrete} receiveShadow>
        <boxGeometry args={[spanLen, 0.2, 1.05]} />
      </mesh>

      {/* Slightly taller realistic pedestrian railing (1.60 m) + substantial warm top handrail cap */}
      <mesh position={[spanMidX, B.deckY + 1.6, B.zRailing]} material={mats.handrailWood} castShadow>
        <boxGeometry args={[spanLen, 0.11, 0.26]} />
      </mesh>
      <mesh position={[spanMidX, B.deckY + 1.4, B.zRailing]} material={mats.railingSteel}>
        <boxGeometry args={[spanLen, 0.065, 0.12]} />
      </mesh>
      <mesh position={[spanMidX, B.deckY + 0.34, B.zRailing]} material={mats.railingSteel}>
        <boxGeometry args={[spanLen, 0.065, 0.12]} />
      </mesh>

      {/* B. SUBSTANTIAL COVERED 2-LANE WESTBOUND VEHICLE ROADWAY (1.35 m deep slab) */}
      <mesh position={[spanMidX, B.deckY - 0.675, roadMidZ]} material={mats.asphalt} receiveShadow castShadow>
        <boxGeometry args={[spanLen, 1.35, roadWidth]} />
      </mesh>
      {/* Roadway edge stripes */}
      <mesh position={[spanMidX, B.deckY + 0.02, B.zRoadRiver + 1.45]} material={mats.lineYellow}>
        <boxGeometry args={[spanLen - 16, 0.035, 0.24]} />
      </mesh>
      <mesh position={[spanMidX, B.deckY + 0.02, B.roadMaxZ - 0.25]} material={mats.lineWhite}>
        <boxGeometry args={[spanLen - 16, 0.035, 0.24]} />
      </mesh>
      {/* Rear (+Z) concrete Jersey barrier & steel guardrail */}
      <mesh position={[spanMidX, B.deckY + 0.52, B.zRoadLand - 0.45]} material={mats.concrete}>
        <boxGeometry args={[spanLen, 1.04, 0.78]} />
      </mesh>
      <mesh position={[spanMidX, B.deckY + 1.66, B.zRoadLand - 0.45]} material={mats.steelDark}>
        <boxGeometry args={[spanLen, 0.15, 0.2]} />
      </mesh>
      {/* Stepped concrete south apron */}
      <mesh position={[spanMidX, B.deckY - 0.85, B.zRoadLand + 0.22]} material={mats.concrete}>
        <boxGeometry args={[spanLen, 1.75, 0.55]} />
      </mesh>

      {/* Deep longitudinal steel plate girders (2.2 m tall) + heavy lower flange plates */}
      {[B.zPromenadeRiver + 0.65, B.zRoadRiver + 0.45, roadMidZ, B.zRoadLand - 0.55].map((gz, i) => (
        <group key={`girder-grp-${i}`}>
          <mesh position={[spanMidX, B.deckY - 2.45, gz]} material={mats.steelGirder} castShadow>
            <boxGeometry args={[spanLen, 2.2, 0.9]} />
          </mesh>
          <mesh position={[spanMidX, B.deckY - 3.6, gz]} material={mats.steelDark}>
            <boxGeometry args={[spanLen, 0.24, 1.28]} />
          </mesh>
        </group>
      ))}

      {/* Substantial 2.05 m thick overhead steel roof framework & deep fascia girders */}
      <mesh position={[spanMidX, B.roofTopY, roadMidZ]} material={mats.roofDeck} castShadow receiveShadow>
        <boxGeometry args={[spanLen + 1.4, 0.65, roadWidth + 2.4]} />
      </mesh>
      {[B.zRoadRiver - 0.88, B.zRoadLand + 0.88].map((fz, i) => (
        <group key={`fascia-grp-${i}`}>
          <mesh position={[spanMidX, B.roofUnderY + 1.02, fz]} material={mats.steelDark} castShadow>
            <boxGeometry args={[spanLen + 1.6, 2.1, 0.62]} />
          </mesh>
          {/* Top & bottom steel fascia flange trim */}
          <mesh position={[spanMidX, B.roofUnderY + 2.12, fz]} material={mats.steelGirder}>
            <boxGeometry args={[spanLen + 1.6, 0.22, 0.9]} />
          </mesh>
          <mesh position={[spanMidX, B.roofUnderY - 0.04, fz]} material={mats.steelGirder}>
            <boxGeometry args={[spanLen + 1.6, 0.22, 0.9]} />
          </mesh>
        </group>
      ))}

      {/* Deliberate concrete riverbank portal abutments cleanly anchoring BOTH shores */}
      {[B.xWest, B.xEast].map((ax, i) => {
        const dir = i === 0 ? -1 : 1;
        return (
          <group key={`abutment-${i}`} name={i === 0 ? 'manhattan-promenade-abutment' : 'brooklyn-promenade-abutment'}>
            <mesh position={[ax + dir * 15, 2.6, totalMidZ]} material={mats.concreteDark} castShadow receiveShadow>
              <boxGeometry args={[32, 12.2, totalWidth + 5.8]} />
            </mesh>
            <mesh position={[ax, B.roofUnderY + 1.45, roadMidZ]} material={mats.concrete}>
              <boxGeometry args={[5.2, 4.6, roadWidth + 4.8]} />
            </mesh>
            <mesh position={[ax, B.deckY + 5.1, B.zRoadRiver - 1.0]} material={mats.concrete}>
              <boxGeometry args={[5.2, 11.4, 2.2]} />
            </mesh>
            <mesh position={[ax, B.deckY + 5.1, B.zRoadLand + 1.0]} material={mats.concrete}>
              <boxGeometry args={[5.2, 11.4, 2.2]} />
            </mesh>
          </group>
        );
      })}

      {/* Instanced heavy viaduct substructure & roof framing */}
      <instancedMesh ref={caissonRef} name="gwen-viaduct-caissons" args={[undefined, undefined, inst.caissons.length]} material={mats.concreteDark}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={baseplateRef} name="gwen-viaduct-baseplates" args={[undefined, undefined, inst.baseplates.length]} material={mats.steelDark}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={columnRef} name="gwen-viaduct-columns" args={[undefined, undefined, inst.columns.length]} material={mats.steelGirder} castShadow>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={bentBeamRef} name="gwen-viaduct-bent-beams" args={[undefined, undefined, inst.bentBeams.length]} material={mats.steelGirder}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={floorBeamRef} name="gwen-viaduct-floor-beams" args={[undefined, undefined, inst.floorBeams.length]} material={mats.steelDark}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={braceRef} name="gwen-viaduct-x-braces" args={[undefined, undefined, inst.braces.length]} material={mats.steelDark}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={kneeBraceRef} name="gwen-viaduct-knee-braces" args={[undefined, undefined, inst.kneeBraces.length]} material={mats.steelDark}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={purlinRef} name="gwen-viaduct-roof-purlins" args={[undefined, undefined, inst.purlins.length]} material={mats.steelGirder}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={roofTrussRef} name="gwen-viaduct-roof-trusses" args={[undefined, undefined, inst.roofTrusses.length]} material={mats.steelDark}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={trussWebRef} name="gwen-viaduct-truss-webs" args={[undefined, undefined, inst.trussWebs.length]} material={mats.steelGirder}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      {/* Instanced taller waterfront railing */}
      <instancedMesh ref={railPostRef} name="gwen-promenade-rail-posts" args={[undefined, undefined, inst.railPosts.length]} material={mats.railingSteel}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={railFlangeRef} name="gwen-promenade-rail-flanges" args={[undefined, undefined, inst.railFlanges.length]} material={mats.railingSteel}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={railBalusterRef} name="gwen-promenade-rail-balusters" args={[undefined, undefined, inst.railBalusters.length]} material={mats.railingSteel}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      {/* Slim NYC waterfront pedestrian streetlights */}
      <instancedMesh ref={lampBaseRef} name="gwen-promenade-lamp-bases" args={[undefined, undefined, inst.lampBases.length]} material={mats.lampMetal}>
        <cylinderGeometry args={[0.7, 1.0, 1, 8]} />
      </instancedMesh>
      <instancedMesh ref={lampPoleRef} name="gwen-promenade-lamp-poles" args={[undefined, undefined, inst.lampPoles.length]} material={mats.lampMetal}>
        <cylinderGeometry args={[0.62, 1.0, 1, 8]} />
      </instancedMesh>
      <instancedMesh ref={lampArmRef} name="gwen-promenade-lamp-arms" args={[undefined, undefined, inst.lampArms.length]} material={mats.lampMetal}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={lampGlobeRef} name="gwen-promenade-lamp-globes" args={[undefined, undefined, inst.lampGlobes.length]} material={mats.lampGlow}>
        <sphereGeometry args={[0.5, 10, 10]} />
      </instancedMesh>

      {/* Slim low pedestrian safety posts along promenade curb */}
      <instancedMesh ref={safetyPostRef} name="gwen-promenade-safety-posts" args={[undefined, undefined, inst.safetyPosts.length]} material={mats.safetyPost}>
        <cylinderGeometry args={[0.8, 1.0, 1, 8]} />
      </instancedMesh>
      <instancedMesh ref={safetyCollarRef} name="gwen-promenade-safety-collars" args={[undefined, undefined, inst.safetyCollars.length]} material={mats.safetyCollar}>
        <cylinderGeometry args={[0.92, 0.96, 1, 8]} />
      </instancedMesh>

      {/* Roadway markings, south guardrail & soffit lamps */}
      <instancedMesh ref={laneDashRef} name="gwen-road-lane-dashes" args={[undefined, undefined, inst.laneDashes.length]} material={mats.lineWhite}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={southPostRef} name="gwen-road-south-posts" args={[undefined, undefined, inst.southPosts.length]} material={mats.steelDark}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={overheadLampRef} name="gwen-road-overhead-lamps" args={[undefined, undefined, inst.overheadLamps.length]} material={mats.lampWarm}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      {/* Sparse wheel-grounded westbound traffic (max 2 active cars, ~10 s arrival interval) */}
      <instancedMesh ref={carBodyRef} name="gwen-road-car-bodies" args={[undefined, undefined, MAX_ACTIVE_CARS]} material={mats.carBody} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={carCabinRef} name="gwen-road-car-cabins" args={[undefined, undefined, MAX_ACTIVE_CARS]} material={mats.carCabin} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={carWheelRef} name="gwen-road-car-wheels" args={[undefined, undefined, MAX_ACTIVE_CARS * 4]} material={mats.tireMat} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 10]} />
      </instancedMesh>
      <instancedMesh ref={carHeadlightRef} name="gwen-road-car-headlights" args={[undefined, undefined, MAX_ACTIVE_CARS]} material={mats.headlight} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={carTaillightRef} name="gwen-road-car-taillights" args={[undefined, undefined, MAX_ACTIVE_CARS]} material={mats.taillight} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
    </group>
  );
}
