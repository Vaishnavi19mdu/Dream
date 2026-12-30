import * as THREE from 'three';
import { createSeededRandom, FacadeVariant } from '../../utils/textures';

export interface TowerDef {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotY?: number;
  style: FacadeVariant;
  tint: string;
  crown?: 'setback' | 'pyramid' | 'tapered' | 'flat' | 'sloped';
  wing?: 'side' | 'front';
}

export interface ColoredInstance {
  matrix: THREE.Matrix4;
  color: THREE.Color;
}

export interface CityBuildData {
  // Primary building shafts
  glassList: ColoredInstance[];
  chamferGlassList: ColoredInstance[];
  artDecoList: ColoredInstance[];
  resList: ColoredInstance[];
  brickList: ColoredInstance[];
  // Upper massing / setbacks / crowns
  setbackList: ColoredInstance[];
  octCrowns: ColoredInstance[];
  pyramidCrowns: ColoredInstance[];
  // Selective 3D facade attachments (LOD: near & mid-distance)
  corniceMatrices: THREE.Matrix4[];
  ledgeMatrices: THREE.Matrix4[];
  pilasterMatrices: THREE.Matrix4[];
  entranceMatrices: THREE.Matrix4[];
  balconyMatrices: THREE.Matrix4[];
  fireEscapeMatrices: THREE.Matrix4[];
  acUnitMatrices: THREE.Matrix4[];
  // Individualized New York rooftop equipment (distributed by building archetype & size)
  parapetMatrices: THREE.Matrix4[];
  hvacMatrices: THREE.Matrix4[];
  ductMatrices: THREE.Matrix4[];
  pipeRunMatrices: THREE.Matrix4[];
  bulkheadMatrices: THREE.Matrix4[];
  chimneyMatrices: THREE.Matrix4[];
  skylightMatrices: THREE.Matrix4[];
  terraceGrassMatrices: THREE.Matrix4[];
  railingMatrices: THREE.Matrix4[];
  satelliteDishMatrices: THREE.Matrix4[];
  waterTankDrumMatrices: THREE.Matrix4[];
  waterTankCapMatrices: THREE.Matrix4[];
  waterTankLegMatrices: THREE.Matrix4[];
  spireMatrices: THREE.Matrix4[];
  // Street-level urban detail (raised sidewalks with tonal variation, crosswalks, parks, vehicles, lamps, tree pits)
  sidewalkBlocks: ColoredInstance[];
  crosswalkMatrices: THREE.Matrix4[];
  pocketParkMatrices: THREE.Matrix4[];
  treePitMatrices: THREE.Matrix4[];
  treeMatrices: THREE.Matrix4[];
  shrubMatrices: THREE.Matrix4[];
  carBodyList: ColoredInstance[];
  carTopMatrices: THREE.Matrix4[];
  streetLampPostMatrices: THREE.Matrix4[];
  shoreLampMatrices: THREE.Matrix4[];
}

export const LAND_TOP_Y = 4.0;
export const HORIZON_TOP_Y = 3.8;

/** Smooth organic Manhattan East River shoreline X as a function of Z. */
export function getManhattanShoreX(z: number): number {
  if (z < -1050) {
    const t = Math.min(1, (-1050 - z) / 1450);
    return -440 + t * 290 + Math.sin(z * 0.0024) * 34 + Math.cos(z * 0.0055) * 14;
  }
  if (z > 480) {
    const t = Math.min(1, (z - 480) / 1550);
    return -440 - t * 210 + Math.sin(z * 0.0026) * 28 + Math.cos(z * 0.0068) * 12;
  }
  return -435 + Math.sin(z * 0.0032 + 0.35) * 18 + Math.cos(z * 0.008) * 6;
}

/** Smooth organic Brooklyn East River shoreline X as a function of Z. */
export function getBrooklynShoreX(z: number): number {
  if (z < -950) {
    const t = Math.min(1, (-950 - z) / 1450);
    return 440 + t * 220 + Math.cos(z * 0.0025) * 30 + Math.sin(z * 0.0058) * 12;
  }
  if (z > 520) {
    const t = Math.min(1, (z - 520) / 1550);
    return 440 + t * 185 + Math.sin(z * 0.0024) * 28 + Math.cos(z * 0.0064) * 10;
  }
  return 435 + Math.cos(z * 0.0034 - 0.25) * 18 + Math.sin(z * 0.0084) * 6;
}

/**
 * Shared north & south distant shoreline curves sweeping organically away into NY Harbor
 * and the northern East River bend (eliminating the harsh rectangular box-wall cutoff).
 */
export function getNorthHorizonZ(x: number): number {
  const bayOpen = Math.exp(-Math.pow((x + 120) / 760, 2)) * 520;
  return (
    -2350 -
    bayOpen -
    Math.sin((x + 380) * 0.00072) * 380 -
    Math.cos(x * 0.00145) * 165 -
    Math.sin(x * 0.0029 + 0.7) * 72
  );
}

/** Smooth sweeping south harbor shoreline widening naturally toward Upper New York Bay. */
export function getSouthHorizonZ(x: number): number {
  const harborOpen = Math.exp(-Math.pow((x - 160) / 860, 2)) * 640;
  return (
    2480 +
    harborOpen +
    Math.sin((x - 280) * 0.00068) * 360 +
    Math.cos(x * 0.00138) * 155 +
    Math.sin(x * 0.0026 - 0.5) * 68
  );
}

/**
 * Hand-composed Lower Manhattan & Downtown Brooklyn landmarks.
 * Real CC0 LiDAR One World Trade Center (-980, -410), Empire State (-520, -2140),
 * and Chrysler (-245, -2195) are mounted separately via <NycLandmarks />.
 *
 * Preserves exact coordinates and roof heights for the two selectable rooftop viewpoints:
 * - 8 Spruce Terrace:  x=-670, z=-135, h=228, setback=+53 => roof top 281.0 m
 * - 55 Water Rooftop:  x=-520, z=210,  h=146, flat=+10    => roof top 156.0 m
 */
export const HERO_TOWERS: readonly TowerDef[] = [
  // Lower Manhattan Financial District
  { x: -860, z: -530, w: 48, d: 44, h: 258, rotY: 0.08, style: 'glass', tint: '#a6bacb', crown: 'setback', wing: 'side' },
  { x: -885, z: -265, w: 46, d: 42, h: 214, rotY: 0.14, style: 'glass', tint: '#96b3b0', crown: 'sloped' },
  { x: -820, z: -75, w: 38, d: 38, h: 192, style: 'artdeco', tint: '#dfd6c8', crown: 'pyramid', wing: 'front' },
  { x: -755, z: -255, w: 38, d: 36, h: 204, style: 'artdeco', tint: '#dcd3c6', crown: 'setback' },
  // 8 Spruce Street — selectable Manhattan rooftop viewpoint
  { x: -670, z: -135, w: 34, d: 36, h: 228, style: 'glass', tint: '#c5ccd4', crown: 'setback' },
  { x: -725, z: -435, w: 56, d: 34, h: 178, rotY: 0.04, style: 'glass', tint: '#9db1c2', crown: 'flat' },
  { x: -600, z: -340, w: 44, d: 40, h: 152, style: 'artdeco', tint: '#d4cabd', crown: 'setback', wing: 'side' },
  { x: -835, z: 120, w: 40, d: 40, h: 192, style: 'artdeco', tint: '#d8cec0', crown: 'pyramid' },
  { x: -910, z: 245, w: 44, d: 40, h: 158, style: 'glass', tint: '#a4b5c4', crown: 'tapered' },
  { x: -680, z: 135, w: 48, d: 36, h: 124, style: 'artdeco', tint: '#cbbca9', crown: 'setback', wing: 'front' },
  { x: -735, z: 270, w: 46, d: 38, h: 112, style: 'residential', tint: '#bda898', crown: 'flat' },
  // 55 Water Street — selectable Manhattan waterfront rooftop viewpoint
  { x: -520, z: 210, w: 66, d: 42, h: 146, style: 'glass', tint: '#b5bdc4', crown: 'flat' },
  // South Street Seaport / waterfront commercial blocks
  { x: -520, z: 95, w: 52, d: 36, h: 72, style: 'artdeco', tint: '#d6ccc0', crown: 'flat', wing: 'side' },
  { x: -505, z: -90, w: 46, d: 32, h: 52, style: 'glass', tint: '#9fb4be', crown: 'flat' },
  { x: -510, z: -265, w: 50, d: 34, h: 66, style: 'residential', tint: '#c8b4a4', crown: 'flat' },
  { x: -505, z: 360, w: 54, d: 38, h: 68, style: 'artdeco', tint: '#cec3b5', crown: 'flat' },

  // Brooklyn — distinct historic brick DUMBO warehouses, Heights & recessed Downtown towers
  { x: 525, z: -130, w: 44, d: 78, h: 36, style: 'warehouse', tint: '#b67d68', crown: 'flat' },
  { x: 530, z: -265, w: 46, d: 52, h: 54, style: 'warehouse', tint: '#aa7765', crown: 'setback' },
  { x: 535, z: 145, w: 44, d: 68, h: 38, style: 'warehouse', tint: '#be8974', crown: 'flat' },
  { x: 550, z: 270, w: 48, d: 60, h: 48, style: 'residential', tint: '#c4aa9a', crown: 'flat' },
  { x: 640, z: 110, w: 50, d: 42, h: 68, style: 'residential', tint: '#be9f8d', crown: 'flat' },
  { x: 635, z: -120, w: 48, d: 44, h: 62, style: 'warehouse', tint: '#a47666', crown: 'flat' },
  { x: 635, z: -255, w: 50, d: 42, h: 72, style: 'warehouse', tint: '#b28270', crown: 'flat' },
  // Occasional modern Downtown Brooklyn towers set cleanly behind historic Brooklyn
  { x: 925, z: 130, w: 46, d: 42, h: 184, style: 'glass', tint: '#a4bac8', crown: 'setback', wing: 'side' },
  { x: 1005, z: 240, w: 44, d: 40, h: 158, style: 'glass', tint: '#9ab0bc', crown: 'tapered' },
  { x: 830, z: 245, w: 44, d: 38, h: 126, style: 'artdeco', tint: '#d8cdc0', crown: 'setback' },
  { x: 905, z: -120, w: 44, d: 38, h: 144, style: 'glass', tint: '#b0c0cd', crown: 'sloped' },
  { x: 790, z: -185, w: 48, d: 38, h: 106, style: 'artdeco', tint: '#d2c6b8', crown: 'pyramid' },
];

const GLASS_TINTS = ['#b4c6d8', '#c2d0dc', '#96b4b1', '#cbd5dd', '#9fb6c8'];
const ARTDECO_TINTS = ['#e0d6c8', '#d0c4b6', '#d8cbb8', '#c6baac', '#e5ded2'];
const RES_TINTS = ['#cfb2a0', '#be9f8d', '#b89f92', '#d6c2b4', '#ab9082'];
const BRICK_TINTS = ['#b5735d', '#9e6250', '#c0826c', '#8f5a4a', '#a86f5c'];
const SIDEWALK_TINTS = ['#76777a', '#6d7075', '#807e7a', '#73726f'];
const CAR_TINTS = ['#2c3440', '#5a636d', '#8e969e', '#b99c4a', '#6c3a35', '#3e4e5c'];

const GLB_EXCLUSION = [
  { x: -980, z: -410, r: 95 }, // One WTC
  { x: -520, z: -2140, r: 105 }, // Empire State
  { x: -245, z: -2195, r: 85 }, // Chrysler
] as const;

function pickColor(palette: readonly string[], rand: () => number): THREE.Color {
  return new THREE.Color(palette[Math.floor(rand() * palette.length)]);
}

/**
 * Deterministic NYC architectural generator with LOD-tiered facade/rooftop/street detail:
 * - Distinct Manhattan (vertical glass/stone/Art Deco) vs Brooklyn (historic red-brick/industrial/residential)
 * - Raised concrete city blocks with tonal variation, asphalt avenues, crosswalks, tree pits, street lamps & parked cars
 * - Near buildings: pilasters, entrances, balconies, fire escapes, AC units, satellite dishes, stilt water towers, pipe runs, railings
 * - Mid buildings: cornices, belt ledges, HVAC/bulkheads/skylights/exhaust stacks
 * - Far horizon buildings: clean silhouette massing embedded cleanly inland of shared shoreline curves
 */
export function buildCityData(): CityBuildData {
  const rand = createSeededRandom(2029);

  const glassList: ColoredInstance[] = [];
  const chamferGlassList: ColoredInstance[] = [];
  const artDecoList: ColoredInstance[] = [];
  const resList: ColoredInstance[] = [];
  const brickList: ColoredInstance[] = [];
  const setbackList: ColoredInstance[] = [];
  const octCrowns: ColoredInstance[] = [];
  const pyramidCrowns: ColoredInstance[] = [];

  const corniceMatrices: THREE.Matrix4[] = [];
  const ledgeMatrices: THREE.Matrix4[] = [];
  const pilasterMatrices: THREE.Matrix4[] = [];
  const entranceMatrices: THREE.Matrix4[] = [];
  const balconyMatrices: THREE.Matrix4[] = [];
  const fireEscapeMatrices: THREE.Matrix4[] = [];
  const acUnitMatrices: THREE.Matrix4[] = [];

  const parapetMatrices: THREE.Matrix4[] = [];
  const hvacMatrices: THREE.Matrix4[] = [];
  const ductMatrices: THREE.Matrix4[] = [];
  const pipeRunMatrices: THREE.Matrix4[] = [];
  const bulkheadMatrices: THREE.Matrix4[] = [];
  const chimneyMatrices: THREE.Matrix4[] = [];
  const skylightMatrices: THREE.Matrix4[] = [];
  const terraceGrassMatrices: THREE.Matrix4[] = [];
  const railingMatrices: THREE.Matrix4[] = [];
  const satelliteDishMatrices: THREE.Matrix4[] = [];
  const waterTankDrumMatrices: THREE.Matrix4[] = [];
  const waterTankCapMatrices: THREE.Matrix4[] = [];
  const waterTankLegMatrices: THREE.Matrix4[] = [];
  const spireMatrices: THREE.Matrix4[] = [];

  const sidewalkBlocks: ColoredInstance[] = [];
  const crosswalkMatrices: THREE.Matrix4[] = [];
  const pocketParkMatrices: THREE.Matrix4[] = [];
  const treePitMatrices: THREE.Matrix4[] = [];
  const treeMatrices: THREE.Matrix4[] = [];
  const shrubMatrices: THREE.Matrix4[] = [];
  const carBodyList: ColoredInstance[] = [];
  const carTopMatrices: THREE.Matrix4[] = [];
  const streetLampPostMatrices: THREE.Matrix4[] = [];
  const shoreLampMatrices: THREE.Matrix4[] = [];

  const dummy = new THREE.Object3D();

  const isOccupied = (x: number, z: number, pad = 36) => {
    for (const g of GLB_EXCLUSION) {
      if (Math.hypot(x - g.x, z - g.z) < g.r + pad * 0.6) return true;
    }
    for (const ht of HERO_TOWERS) {
      if (Math.abs(x - ht.x) < ht.w * 0.5 + pad && Math.abs(z - ht.z) < ht.d * 0.5 + pad) {
        return true;
      }
    }
    return false;
  };

  /** Classic NYC cedar water tower elevated on a 4-legged dark steel stilt frame. */
  const addStiltWaterTower = (wx: number, roofY: number, wz: number) => {
    const legH = 3.2;
    const drumH = 4.6;
    const legOffset = 1.55;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        dummy.position.set(wx + sx * legOffset, roofY + legH * 0.5, wz + sz * legOffset);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.32, legH, 0.32);
        dummy.updateMatrix();
        waterTankLegMatrices.push(dummy.matrix.clone());
      }
    }
    dummy.position.set(wx, roofY + legH + drumH * 0.5, wz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    waterTankDrumMatrices.push(dummy.matrix.clone());

    dummy.position.set(wx, roofY + legH + drumH + 1.0, wz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    waterTankCapMatrices.push(dummy.matrix.clone());
  };

  /** Compact parabolic satellite dish tilted toward the southern sky. */
  const addSatelliteDish = (sx: number, roofY: number, sz: number) => {
    dummy.position.set(sx, roofY + 1.1, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0.24, 2.2, 0.24);
    dummy.updateMatrix();
    waterTankLegMatrices.push(dummy.matrix.clone());

    dummy.position.set(sx, roofY + 2.35, sz);
    dummy.rotation.set(0.55, rand() * Math.PI * 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    satelliteDishMatrices.push(dummy.matrix.clone());
  };

  /** 4-sided rooftop safety railing framing landscaped terraces or flat observation roofs. */
  const addRoofRailing = (rx: number, roofY: number, rz: number, rw: number, rd: number, rotY: number) => {
    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const place = (lx: number, lz: number, sw: number, sd: number) => {
      dummy.position.set(rx + lx * cos + lz * sin, roofY + 0.72, rz - lx * sin + lz * cos);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(sw, 1.15, sd);
      dummy.updateMatrix();
      railingMatrices.push(dummy.matrix.clone());
    };
    place(0, rd * 0.5 - 0.3, rw, 0.28);
    place(0, -rd * 0.5 + 0.3, rw, 0.28);
    place(rw * 0.5 - 0.3, 0, 0.28, rd);
    place(-rw * 0.5 + 0.3, 0, 0.28, rd);
  };

  /** Parked vehicle silhouette aligned parallel to a city block curb. */
  const addParkedCar = (px: number, pz: number, alongZ: boolean) => {
    const rotY = alongZ ? 0 : Math.PI / 2;
    dummy.position.set(px, LAND_TOP_Y + 0.72, pz);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(2.05, 1.05, 4.6);
    dummy.updateMatrix();
    carBodyList.push({ matrix: dummy.matrix.clone(), color: pickColor(CAR_TINTS, rand) });

    dummy.position.set(px, LAND_TOP_Y + 1.48, pz - (alongZ ? 0.15 : 0));
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(1.75, 0.78, 2.35);
    dummy.updateMatrix();
    carTopMatrices.push(dummy.matrix.clone());
  };

  /** LOD-tiered 3D facade attachments: cornices, vertical pilasters, entrances, balconies, fire escapes & AC units. */
  const addFacadeDetails = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    rotY: number,
    style: FacadeVariant,
    lod: 0 | 1 | 2 // 0 = near high-detail, 1 = mid-distance, 2 = far
  ) => {
    if (lod === 2) return;

    // Projecting architectural cornice on masonry / residential / Art Deco buildings
    if (style !== 'glass' && h > 18) {
      dummy.position.set(x, h - 0.6, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(w * 1.058, 1.35, d * 1.058);
      dummy.updateMatrix();
      corniceMatrices.push(dummy.matrix.clone());
    }

    // Subtle mid-height limestone/steel belt ledge dividing taller shafts
    if (h > 54 && (style === 'artdeco' || style === 'glass') && rand() < 0.68) {
      const ly = h * (0.48 + rand() * 0.18);
      dummy.position.set(x, ly, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(w * 1.032, 0.95, d * 1.032);
      dummy.updateMatrix();
      ledgeMatrices.push(dummy.matrix.clone());
    }

    const cos = Math.cos(rotY);
    const sin = Math.sin(rotY);
    const toWorld = (lx: number, lz: number): [number, number] => [
      x + lx * cos + lz * sin,
      z - lx * sin + lz * cos,
    ];

    // Corner + intermediate structural pilasters dividing wide facades into authentic NYC bays
    const placePilaster = (lx: number, lz: number, thick = 1.55, height = h) => {
      const [px, pz] = toWorld(lx, lz);
      dummy.position.set(px, height * 0.5, pz);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(thick, height, thick);
      dummy.updateMatrix();
      pilasterMatrices.push(dummy.matrix.clone());
    };
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        placePilaster(sx * w * 0.5, sz * d * 0.5, 1.65, h);
      }
    }

    if (lod !== 0) return;

    // Articulated ground-floor commercial / lobby podium base separating street from tower shaft
    const podH = style === 'warehouse' ? 7.2 : Math.min(11.5, Math.max(7.8, h * 0.16));
    if (h > 22) {
      dummy.position.set(x, LAND_TOP_Y + podH * 0.5 - 0.1, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(w * 1.07, podH, d * 1.07);
      dummy.updateMatrix();
      ledgeMatrices.push(dummy.matrix.clone());

      // Projecting podium cornice belt ledge capping the retail/lobby base
      dummy.position.set(x, LAND_TOP_Y + podH + 0.35, z);
      dummy.scale.set(w * 1.1, 0.95, d * 1.1);
      dummy.updateMatrix();
      corniceMatrices.push(dummy.matrix.clone());
    }

    // Intermediate vertical bay piers on the river-facing facade for real architectural depth
    const faceSign = x < 0 ? 1 : -1;
    const bayDivs = d > 36 ? 3 : d > 24 ? 2 : 1;
    if (bayDivs >= 2) {
      for (let bi = 1; bi < bayDivs; bi++) {
        const bz = -d * 0.5 + (bi / bayDivs) * d;
        placePilaster(faceSign * (w * 0.5 + 0.28), bz, 1.15, h - 0.8);
      }
    }

    // Recessed street-level building entrance overhang/canopy facing the riverfront street
    const [ex, ez] = toWorld(faceSign * (w * 0.5 + 1.05), 0);
    dummy.position.set(ex, LAND_TOP_Y + 4.1, ez);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(2.8, 0.72, Math.min(11.5, d * 0.38));
    dummy.updateMatrix();
    entranceMatrices.push(dummy.matrix.clone());

    // Residential balconies on apartment buildings
    if (style === 'residential' && h > 28 && rand() < 0.72) {
      const floors = Math.min(5, Math.floor((h - 14) / 10.5));
      for (let f = 0; f < floors; f++) {
        const by = 14 + f * 10.5 + rand() * 1.4;
        if (by > h - 6) break;
        for (const bzOff of [-d * 0.24, d * 0.24]) {
          const [bx, bz] = toWorld(faceSign * (w * 0.5 + 0.8), bzOff);
          dummy.position.set(bx, by, bz);
          dummy.rotation.set(0, rotY, 0);
          dummy.scale.set(1.55, 0.85, Math.min(7.5, d * 0.28));
          dummy.updateMatrix();
          balconyMatrices.push(dummy.matrix.clone());
        }
      }
    }

    // External iron fire escapes on historic brick & tenement residential buildings
    if ((style === 'warehouse' || style === 'residential') && h >= 22 && h <= 68 && rand() < 0.66) {
      const faceZ = rand() < 0.5 ? 1 : -1;
      const tiers = Math.min(4, Math.floor((h - 10) / 8.5));
      for (let t = 0; t < tiers; t++) {
        const fy = 10 + t * 8.2;
        if (fy > h - 4) break;
        const [fx, fz] = toWorld(w * 0.14, faceZ * (d * 0.5 + 0.9));
        dummy.position.set(fx, fy, fz);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(Math.min(8.5, w * 0.34), 0.72, 1.5);
        dummy.updateMatrix();
        fireEscapeMatrices.push(dummy.matrix.clone());

        if (t < tiers - 1) {
          const [sx, sz] = toWorld(w * 0.14 + (t % 2 === 0 ? 1.4 : -1.4), faceZ * (d * 0.5 + 1.15));
          dummy.position.set(sx, fy + 4.1, sz);
          dummy.rotation.set(0, rotY, (t % 2 === 0 ? 1 : -1) * 0.52);
          dummy.scale.set(0.55, 8.8, 0.6);
          dummy.updateMatrix();
          fireEscapeMatrices.push(dummy.matrix.clone());
        }
      }
    }

    // Wall-mounted window AC units on brick/residential facades
    if ((style === 'warehouse' || style === 'residential') && h < 72 && rand() < 0.74) {
      const count = 4 + Math.floor(rand() * 6);
      for (let i = 0; i < count; i++) {
        const ay = 10 + rand() * Math.max(8, h - 18);
        const azOff = (rand() - 0.5) * d * 0.74;
        const [ax, az] = toWorld(faceSign * (w * 0.5 + 0.45), azOff);
        dummy.position.set(ax, ay, az);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(0.95, 0.75, 1.35);
        dummy.updateMatrix();
        acUnitMatrices.push(dummy.matrix.clone());
      }
    }
  };

  /** Individualized NYC rooftop program scaled cleanly to building archetype & LOD tier. */
  const addRooftopProgram = (
    x: number,
    z: number,
    w: number,
    d: number,
    topY: number,
    rotY: number,
    style: FacadeVariant,
    tint: THREE.Color,
    allowTallCrown: boolean,
    isOctagonal: boolean,
    lod: 0 | 1 | 2
  ) => {
    let crownTopY = topY;
    let roofW = w;
    let roofD = d;
    let isPointedOrDrum = false;

    if (!isOctagonal) {
      dummy.position.set(x, topY + 0.85, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(w * 0.99, 1.7, d * 0.99);
      dummy.updateMatrix();
      parapetMatrices.push(dummy.matrix.clone());
    }

    if (!isOctagonal && allowTallCrown && topY > 68 && rand() < 0.54) {
      const sw = w * (0.62 + rand() * 0.16);
      const sd = d * (0.62 + rand() * 0.16);
      const sh = 14 + rand() * 24;
      dummy.position.set(x, topY + sh * 0.5 - 0.3, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(sw, sh, sd);
      dummy.updateMatrix();
      setbackList.push({ matrix: dummy.matrix.clone(), color: tint.clone() });
      crownTopY = topY + sh;
      roofW = sw;
      roofD = sd;

      dummy.position.set(x, crownTopY + 0.7, z);
      dummy.scale.set(sw * 0.98, 1.4, sd * 0.98);
      dummy.updateMatrix();
      parapetMatrices.push(dummy.matrix.clone());

      const roll = rand();
      if (crownTopY > 116 && roll < 0.28) {
        const ph = 14 + rand() * 14;
        dummy.position.set(x, crownTopY + ph * 0.5, z);
        dummy.rotation.set(0, rotY + Math.PI / 4, 0);
        dummy.scale.set(sw * 0.58, ph, sd * 0.58);
        dummy.updateMatrix();
        pyramidCrowns.push({
          matrix: dummy.matrix.clone(),
          color: tint.clone().multiplyScalar(0.96),
        });
        crownTopY += ph;
        isPointedOrDrum = true;
      } else if (crownTopY > 108 && roll < 0.5) {
        const oh = 12 + rand() * 14;
        dummy.position.set(x, crownTopY + oh * 0.5, z);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(Math.min(sw, sd) * 0.62, oh, Math.min(sw, sd) * 0.62);
        dummy.updateMatrix();
        octCrowns.push({ matrix: dummy.matrix.clone(), color: tint.clone() });
        crownTopY += oh;
        isPointedOrDrum = true;
      }

      if (crownTopY > 136 && rand() < 0.28) {
        const spireH = 18 + rand() * 24;
        dummy.position.set(x, crownTopY + spireH * 0.5, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.85, spireH, 0.85);
        dummy.updateMatrix();
        spireMatrices.push(dummy.matrix.clone());
      }
    }

    if (isOctagonal || isPointedOrDrum || topY < 20 || lod === 2) return;

    const ry = crownTopY;

    if (style === 'warehouse') {
      // Industrial warehouse: clearstory skylight(s), ventilation box, twin exhaust stacks & optional water tower
      if (roofW > 24 && roofD > 20 && rand() < 0.82) {
        dummy.position.set(x + (rand() - 0.5) * roofW * 0.1, ry + 1.5, z);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(roofW * 0.44, 2.4, roofD * 0.2);
        dummy.updateMatrix();
        skylightMatrices.push(dummy.matrix.clone());
      }
      if (rand() < 0.88) {
        const bw = roofW * (0.24 + rand() * 0.14);
        const bd = roofD * (0.22 + rand() * 0.14);
        const bh = 2.8 + rand() * 2.4;
        dummy.position.set(x - roofW * 0.22, ry + bh * 0.5, z + (rand() - 0.5) * roofD * 0.24);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(bw, bh, bd);
        dummy.updateMatrix();
        hvacMatrices.push(dummy.matrix.clone());
      }
      if (lod === 0) {
        const stacks = 1 + Math.floor(rand() * 2);
        for (let s = 0; s < stacks; s++) {
          dummy.position.set(
            x + roofW * 0.22 + (rand() - 0.5) * 4,
            ry + 2.4 + rand() * 1.4,
            z + (s === 0 ? -1 : 1) * roofD * 0.22
          );
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1.1, 4.4 + rand() * 1.8, 1.1);
          dummy.updateMatrix();
          chimneyMatrices.push(dummy.matrix.clone());
        }
        // Horizontal conduit pipe connecting HVAC & exhaust
        dummy.position.set(x, ry + 1.0, z + roofD * 0.26);
        dummy.rotation.set(0, rotY, Math.PI / 2);
        dummy.scale.set(0.42, roofW * 0.44, 0.42);
        dummy.updateMatrix();
        pipeRunMatrices.push(dummy.matrix.clone());

        if (roofW > 24 && roofD > 22 && rand() < 0.78) {
          addStiltWaterTower(x + roofW * 0.22, ry, z - roofD * 0.2);
        }
      }
    } else if (style === 'residential') {
      // Pre-war / mid-rise residential: elevator/stair bulkhead, chimney, optional green terrace & railing, water tower, dish
      const bh = 3.2 + rand() * 2.2;
      dummy.position.set(x - roofW * 0.18, ry + bh * 0.5, z - roofD * 0.16);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(Math.min(10, roofW * 0.28), bh, Math.min(9, roofD * 0.26));
      dummy.updateMatrix();
      bulkheadMatrices.push(dummy.matrix.clone());

      if (roofW > 20 && roofD > 20 && rand() < 0.62) {
        dummy.position.set(x + roofW * 0.16, ry + 0.55, z + roofD * 0.14);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(roofW * 0.36, 0.55, roofD * 0.38);
        dummy.updateMatrix();
        terraceGrassMatrices.push(dummy.matrix.clone());
        if (lod === 0) {
          addRoofRailing(x, ry + 0.85, z, roofW * 0.9, roofD * 0.9, rotY);
          // Ornamental rooftop shrub clusters accenting planted residential terraces
          if (rand() < 0.72) {
            dummy.position.set(x + roofW * 0.18, ry + 1.45, z + roofD * 0.16);
            dummy.rotation.set(0, rand() * Math.PI, 0);
            dummy.scale.set(2.1, 1.4, 2.1);
            dummy.updateMatrix();
            shrubMatrices.push(dummy.matrix.clone());
          }
        }
      }
      if (lod === 0) {
        if (rand() < 0.68) {
          dummy.position.set(x + roofW * 0.24, ry + 2.1, z - roofD * 0.24);
          dummy.rotation.set(0, rotY, 0);
          dummy.scale.set(1.3, 4.0, 1.3);
          dummy.updateMatrix();
          chimneyMatrices.push(dummy.matrix.clone());
        }
        if (roofW > 22 && roofD > 22 && topY < 126 && rand() < 0.68) {
          addStiltWaterTower(x + (rand() - 0.5) * roofW * 0.24, ry, z + (rand() - 0.5) * roofD * 0.24);
        }
        if (rand() < 0.42) {
          addSatelliteDish(x - roofW * 0.28, ry, z + roofD * 0.22);
        }
      }
    } else {
      // Modern office & Art Deco: HVAC chiller bank, ducting, conduit pipe runs, dish, antenna
      const bw = roofW * (0.28 + rand() * 0.18);
      const bd = roofD * (0.26 + rand() * 0.18);
      const bh = 3.2 + rand() * 4.4;
      dummy.position.set(x + (rand() - 0.5) * roofW * 0.14, ry + bh * 0.5, z + (rand() - 0.5) * roofD * 0.14);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(bw, bh, bd);
      dummy.updateMatrix();
      hvacMatrices.push(dummy.matrix.clone());

      if (roofW > 22 && roofD > 22) {
        dummy.position.set(x + roofW * 0.2, ry + 1.25, z - roofD * 0.12);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(roofW * 0.34, 1.35, 2.1);
        dummy.updateMatrix();
        ductMatrices.push(dummy.matrix.clone());

        if (lod === 0) {
          dummy.position.set(x - roofW * 0.22, ry + 1.65, z + roofD * 0.2);
          dummy.rotation.set(0, rotY, 0);
          dummy.scale.set(roofW * 0.18, 2.6, roofD * 0.2);
          dummy.updateMatrix();
          hvacMatrices.push(dummy.matrix.clone());

          // Conduit pipe run
          dummy.position.set(x - roofW * 0.04, ry + 0.9, z + roofD * 0.28);
          dummy.rotation.set(0, rotY, Math.PI / 2);
          dummy.scale.set(0.38, roofW * 0.38, 0.38);
          dummy.updateMatrix();
          pipeRunMatrices.push(dummy.matrix.clone());

          if (rand() < 0.38) {
            addSatelliteDish(x + roofW * 0.28, ry, z + roofD * 0.26);
          }
          if (rand() < 0.36 && crownTopY > 85) {
            const antH = 12 + rand() * 16;
            dummy.position.set(x - roofW * 0.22, ry + antH * 0.5, z - roofD * 0.22);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(0.45, antH, 0.45);
            dummy.updateMatrix();
            spireMatrices.push(dummy.matrix.clone());
          }
        }
      }
    }
  };

  const pushBuilding = (
    style: FacadeVariant,
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    rotY = 0,
    allowTallCrown = true,
    useChamfer = false,
    lod: 0 | 1 | 2 = 0
  ) => {
    const tint =
      style === 'glass'
        ? pickColor(GLASS_TINTS, rand)
        : style === 'artdeco'
          ? pickColor(ARTDECO_TINTS, rand)
          : style === 'warehouse'
            ? pickColor(BRICK_TINTS, rand)
            : pickColor(RES_TINTS, rand);

    dummy.position.set(x, h * 0.5, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    const item: ColoredInstance = { matrix: dummy.matrix.clone(), color: tint };

    if (useChamfer && style === 'glass') chamferGlassList.push(item);
    else if (style === 'glass') glassList.push(item);
    else if (style === 'artdeco') artDecoList.push(item);
    else if (style === 'warehouse') brickList.push(item);
    else resList.push(item);

    if (!useChamfer) {
      addFacadeDetails(x, z, w, d, h, rotY, style, lod);
    }
    addRooftopProgram(x, z, w, d, h, rotY, style, tint, allowTallCrown, useChamfer && style === 'glass', lod);
  };

  /** Raised concrete city block with subtle tonal variation, crosswalks, pocket parks, street lamps & parked cars. */
  const addCityBlock = (
    cx: number,
    cz: number,
    bw: number,
    bd: number,
    isPark: boolean,
    addStreetProps: boolean
  ) => {
    dummy.position.set(cx, LAND_TOP_Y + 0.16, cz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(bw, 0.34, bd);
    dummy.updateMatrix();
    sidewalkBlocks.push({ matrix: dummy.matrix.clone(), color: pickColor(SIDEWALK_TINTS, rand) });

    if (isPark) {
      dummy.position.set(cx, LAND_TOP_Y + 0.36, cz);
      dummy.scale.set(bw * 0.82, 0.12, bd * 0.82);
      dummy.updateMatrix();
      pocketParkMatrices.push(dummy.matrix.clone());

      // Organic multi-tree neighbourhood park cluster with varied canopies
      const treeCount = 6 + Math.floor(rand() * 3);
      for (let t = 0; t < treeCount; t++) {
        const tx = cx + (rand() - 0.5) * bw * 0.64;
        const tz = cz + (rand() - 0.5) * bd * 0.64;
        const s = 3.4 + rand() * 3.2;
        dummy.position.set(tx, LAND_TOP_Y + 0.44 + s * 0.5, tz);
        dummy.rotation.set(0, rand() * Math.PI, 0);
        dummy.scale.set(s * 1.15, s * 0.92, s * 1.15);
        dummy.updateMatrix();
        treeMatrices.push(dummy.matrix.clone());
      }
      // Ornamental shrub clusters around park edges
      for (let sh = 0; sh < 5; sh++) {
        const sx = cx + (rand() - 0.5) * bw * 0.7;
        const sz = cz + (rand() - 0.5) * bd * 0.7;
        const s = 1.9 + rand() * 1.5;
        dummy.position.set(sx, LAND_TOP_Y + 0.85, sz);
        dummy.rotation.set(0, rand() * Math.PI, 0);
        dummy.scale.set(s * 1.25, s * 0.78, s * 1.2);
        dummy.updateMatrix();
        shrubMatrices.push(dummy.matrix.clone());
      }
    } else if (addStreetProps && rand() < 0.34) {
      // Small landscaped courtyard patch tucked cleanly inside urban blocks
      const patchX = cx + (rand() - 0.5) * bw * 0.36;
      const patchZ = cz + (rand() - 0.5) * bd * 0.36;
      dummy.position.set(patchX, LAND_TOP_Y + 0.35, patchZ);
      dummy.scale.set(bw * 0.24, 0.1, bd * 0.22);
      dummy.updateMatrix();
      pocketParkMatrices.push(dummy.matrix.clone());
      const shS = 1.8 + rand() * 1.1;
      dummy.position.set(patchX, LAND_TOP_Y + 0.82, patchZ);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(shS * 1.15, shS * 0.72, shS * 1.15);
      dummy.updateMatrix();
      shrubMatrices.push(dummy.matrix.clone());
    }

    if (rand() < 0.74) {
      dummy.position.set(cx, LAND_TOP_Y + 0.04, cz + bd * 0.5 + 8);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(bw * 0.24, 0.05, 5.2);
      dummy.updateMatrix();
      crosswalkMatrices.push(dummy.matrix.clone());
    }

    if (addStreetProps) {
      // Corner warm streetlamp pole + glowing globe along avenues
      const lx = cx + (cx < 0 ? bw * 0.48 : -bw * 0.48);
      const lz = cz + bd * 0.46;
      dummy.position.set(lx, LAND_TOP_Y + 3.2, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.32, 6.2, 0.32);
      dummy.updateMatrix();
      streetLampPostMatrices.push(dummy.matrix.clone());

      dummy.position.set(lx, LAND_TOP_Y + 6.5, lz);
      dummy.scale.set(0.82, 0.82, 0.82);
      dummy.updateMatrix();
      shoreLampMatrices.push(dummy.matrix.clone());

      // Occasional parked cars tucked cleanly along avenue curb edges
      const carSideX = cx < 0 ? cx + bw * 0.5 + 3.8 : cx - bw * 0.5 - 3.8;
      if (rand() < 0.65) {
        addParkedCar(carSideX, cz + (rand() - 0.5) * bd * 0.5, true);
      }
      if (rand() < 0.45) {
        addParkedCar(cx + (rand() - 0.5) * bw * 0.45, cz + bd * 0.5 + 3.8, false);
      }
    }
  };

  // --- B. MANHATTAN: dense vertically layered skyscraper skyline extended to close north/south shoreline gaps ---
  for (let z = -2480; z <= 2520; z += 110) {
    const shoreX = getManhattanShoreX(z);
    for (let bx = 0; bx < 12; bx++) {
      const cx = shoreX - 68 - bx * 110 + (rand() - 0.5) * 8;
      const bw = 88 + rand() * 10;
      const bd = 86 + rand() * 10;
      const isFarBand = Math.abs(z) > 1600 || bx > 6;
      const isPocketPark = !isFarBand && bx >= 1 && bx <= 3 && Math.abs(z - 40) > 120 && rand() < 0.09;
      addCityBlock(cx, z, bw, bd, isPocketPark, !isFarBand && bx <= 4 && Math.abs(z) < 1050);
      if (isPocketPark) continue;

      // Eliminate empty black parking-lot gaps across Manhattan blocks
      if (bx > 4 && rand() < 0.04) continue;
      const x = cx + (rand() - 0.5) * 14;
      const pz = z + (rand() - 0.5) * 14;
      if (Math.abs(pz - 24) < 58 && x > -860) continue;
      if (isOccupied(x, pz, 36)) continue;

      const distCore = Math.hypot((x + 890) / 620, (pz + 200) / 600);
      const coreBoost = Math.exp(-distCore * distCore);
      const northBoost = pz < -1500 ? Math.exp(-Math.pow((pz + 2050) / 520, 2)) * 0.55 : 0;
      const fgTaper = pz > 340 ? Math.max(0.5, 1.0 - (pz - 340) / 1850) : 1.0;
      const shoreTaper = bx === 0 ? 0.44 : bx === 1 ? 0.72 : bx === 2 ? 0.92 : 1.0;

      const archRoll = rand();
      const isWideSlab = archRoll < 0.42;
      const isChamfer = bx >= 2 && archRoll > 0.8;
      const w = isWideSlab ? 56 + rand() * 22 : 38 + rand() * 18;
      const d = isWideSlab ? 36 + rand() * 16 : 36 + rand() * 16;
      const h = (38 + rand() * 48 + (coreBoost + northBoost) * (84 + rand() * 88)) * shoreTaper * fgTaper;

      const pick = rand();
      const style: FacadeVariant =
        bx === 0
          ? pick < 0.42
            ? 'artdeco'
            : pick < 0.74
              ? 'glass'
              : 'residential'
          : isChamfer
            ? 'glass'
            : pick < 0.42
              ? 'glass'
              : pick < 0.78
                ? 'artdeco'
                : 'residential';

      const lod: 0 | 1 | 2 = bx <= 3 && Math.abs(pz) < 880 ? 0 : !isFarBand ? 1 : 2;
      pushBuilding(style, x, pz, w, d, h, (rand() - 0.5) * 0.035, bx >= 1, isChamfer, lod);

      // Stepped architectural side-wing / setback massing on Manhattan riverbank rows (breaks boxy silhouettes!)
      if (bx <= 2 && !isChamfer && Math.abs(pz) < 1850 && rand() < 0.62) {
        const wingW = w * (0.42 + rand() * 0.2);
        const wingD = d * (0.58 + rand() * 0.22);
        const wingH = h * (0.46 + rand() * 0.34);
        const sideZ = rand() < 0.5 ? 1 : -1;
        dummy.position.set(x + (rand() - 0.5) * 4, wingH * 0.5, pz + sideZ * (d * 0.42));
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(wingW, wingH, wingD);
        dummy.updateMatrix();
        setbackList.push({
          matrix: dummy.matrix.clone(),
          color: pickColor(style === 'glass' ? GLASS_TINTS : ARTDECO_TINTS, rand),
        });
      }

      // Multi-building urban block infill so blocks look dense & continuous from 8 Spruce Terrace
      if (bx <= 5 && Math.abs(pz) < 2100) {
        const subX = cx + (x < cx ? 24 : -24);
        const subZ = z + (pz < z ? 24 : -24);
        if (!isOccupied(subX, subZ, 22)) {
          const subStyle: FacadeVariant = rand() < 0.46 ? 'artdeco' : rand() < 0.82 ? 'residential' : 'warehouse';
          pushBuilding(
            subStyle,
            subX,
            subZ,
            26 + rand() * 12,
            24 + rand() * 12,
            (22 + rand() * 28 + (bx >= 2 ? 12 : 0)) * fgTaper,
            0,
            false,
            false,
            lod <= 1 ? 0 : 2
          );
        }
        // Opposite corner mid-rise annex for near/mid Manhattan avenues
        if (bx <= 3 && Math.abs(pz) < 1200 && rand() < 0.68) {
          const annX = cx + (x < cx ? -24 : 24);
          const annZ = z + (pz < z ? -24 : 24);
          if (!isOccupied(annX, annZ, 20)) {
            pushBuilding(
              rand() < 0.55 ? 'residential' : 'warehouse',
              annX,
              annZ,
              22 + rand() * 10,
              22 + rand() * 10,
              (18 + rand() * 22) * fgTaper,
              0,
              false,
              false,
              0
            );
          }
        }
      }

      // Avenue street trees softening intersections from elevated views
      if (!isFarBand && bx <= 4 && rand() < 0.78) {
        const tx = cx + bw * 0.48;
        const tz = pz + (rand() - 0.5) * 32;
        const s = 3.2 + rand() * 2.4;
        dummy.position.set(tx, LAND_TOP_Y + 0.35, tz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(3.2, 0.14, 3.2);
        dummy.updateMatrix();
        treePitMatrices.push(dummy.matrix.clone());

        dummy.position.set(tx, LAND_TOP_Y + 0.42 + s * 0.5, tz);
        dummy.rotation.set(0, rand() * Math.PI, 0);
        dummy.scale.set(s * 1.1, s * 0.88, s * 1.1);
        dummy.updateMatrix();
        treeMatrices.push(dummy.matrix.clone());
      }
    }
  }

  // --- C. BROOKLYN: complete 3-layer historic brick waterfront, mid-rise district & layered Downtown/borough skyline ---
  for (let z = -2460; z <= 2520; z += 94) {
    const shoreX = getBrooklynShoreX(z);
    for (let bx = 0; bx < 15; bx++) {
      const cx = shoreX + 64 + bx * 92 + (rand() - 0.5) * 8;
      const bw = 74 + rand() * 10;
      const bd = 72 + rand() * 10;
      const isFarBand = Math.abs(z) > 1600 || bx > 7;
      const isPocketPark = !isFarBand && bx >= 1 && bx <= 3 && Math.abs(z - 15) > 90 && rand() < 0.11;
      addCityBlock(cx, z, bw, bd, isPocketPark, !isFarBand && bx <= 4 && Math.abs(z) < 1050);
      if (isPocketPark) continue;

      // Keep detailed Brooklyn landmarks & neighbourhood park clear of colliding generic boxes
      const isLandmarkClear =
        (Math.abs(cx - 536) < 42 && Math.abs(z - 210) < 46) ||
        (Math.abs(cx - (shoreX + 48)) < 38 && Math.abs(z - -260) < 58) ||
        (Math.abs(cx - (shoreX + 58)) < 36 && Math.abs(z - 510) < 64) ||
        (Math.abs(cx - (shoreX + 128)) < 32 && Math.abs(z - -460) < 34);
      if (isLandmarkClear) continue;

      if (bx > 5 && rand() < 0.04) continue;
      const x = cx + (rand() - 0.5) * 12;
      const pz = z + (rand() - 0.5) * 12;
      if (Math.abs(pz - 24) < 56 && x < 840) continue;
      if (isOccupied(x, pz, 30)) continue;

      // Three layered skyline rises across Brooklyn: Downtown Brooklyn core + northern Williamsburg/LIC + southern Sunset Park
      const downtownBoost = Math.exp(
        -(Math.pow((x - 960) / 480, 2) + Math.pow((pz - 80) / 540, 2))
      );
      const northBkBoost = Math.exp(
        -(Math.pow((x - 860) / 420, 2) + Math.pow((pz + 1480) / 560, 2))
      );
      const southBkBoost = Math.exp(
        -(Math.pow((x - 880) / 460, 2) + Math.pow((pz - 1380) / 560, 2))
      );
      const skylineBoost = Math.min(1.15, downtownBoost + northBkBoost * 0.72 + southBkBoost * 0.62);
      const fgTaper = pz > 560 ? Math.max(0.68, 1.0 - (pz - 560) / 2100) : 1.0;

      let style: FacadeVariant;
      let w: number;
      let d: number;
      let h: number;

      if (bx <= 1) {
        // Layer 1 (Waterfront): varied historic brick warehouses, lofts & occasional mid-rise brick/glass
        const pick = rand();
        style = pick < 0.56 ? 'warehouse' : pick < 0.88 ? 'residential' : 'artdeco';
        w = 40 + rand() * 20;
        d = 28 + rand() * 24;
        h = (26 + rand() * 34 + skylineBoost * 16) * fgTaper;
      } else if (bx <= 3) {
        // Layer 2 (Middle District): continuous varied mid-rise residential, commercial stone & converted lofts
        const pick = rand();
        style = pick < 0.44 ? 'residential' : pick < 0.78 ? 'warehouse' : pick < 0.94 ? 'artdeco' : 'glass';
        w = 36 + rand() * 20;
        d = 30 + rand() * 18;
        h = (34 + rand() * 44 + skylineBoost * 24) * fgTaper;
      } else {
        // Layer 3 (Background Skyline): layered Brooklyn high-rises & varied borough silhouettes
        const pick = rand();
        style = pick < 0.36 ? 'glass' : pick < 0.68 ? 'artdeco' : pick < 0.9 ? 'residential' : 'warehouse';
        w = 38 + rand() * 22;
        d = 32 + rand() * 18;
        h = (42 + rand() * 44 + skylineBoost * (68 + rand() * 88)) * fgTaper;
      }

      const lod: 0 | 1 | 2 = bx <= 3 && Math.abs(pz) < 880 ? 0 : !isFarBand ? 1 : 2;
      pushBuilding(style, x, pz, w, d, h, (rand() - 0.5) * 0.045, bx >= 2, bx >= 4 && rand() > 0.82, lod);

      // Stepped loft annexes & warehouse wing projections along Brooklyn waterfront & middle district
      if (bx <= 3 && Math.abs(pz) < 1850 && rand() < 0.7) {
        const wingW = w * (0.46 + rand() * 0.22);
        const wingD = d * (0.56 + rand() * 0.24);
        const wingH = h * (0.5 + rand() * 0.36);
        const sideZ = rand() < 0.5 ? 1 : -1;
        dummy.position.set(x + (rand() - 0.5) * 3, wingH * 0.5, pz + sideZ * (d * 0.4));
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(wingW, wingH, wingD);
        dummy.updateMatrix();
        if (style === 'glass' || style === 'artdeco') {
          setbackList.push({
            matrix: dummy.matrix.clone(),
            color: pickColor(style === 'glass' ? GLASS_TINTS : ARTDECO_TINTS, rand),
          });
        } else {
          brickList.push({
            matrix: dummy.matrix.clone(),
            color: pickColor(style === 'warehouse' ? BRICK_TINTS : RES_TINTS, rand),
          });
        }
      }

      // Fill Brooklyn blocks with dense secondary brick rowhouses/lofts & opposite-corner mid-rises
      if (bx <= 7 && Math.abs(pz) < 2100 && rand() < 0.8) {
        const rx = cx + (x < cx ? 20 : -20);
        const rz = z + (pz < z ? 20 : -20);
        if (!isOccupied(rx, rz, 20)) {
          pushBuilding(
            rand() < 0.55 ? 'warehouse' : 'residential',
            rx,
            rz,
            24 + rand() * 12,
            22 + rand() * 12,
            (18 + rand() * 24 + (bx >= 3 ? 12 : 0)) * fgTaper,
            0,
            false,
            false,
            lod <= 1 ? 0 : 2
          );
        }
        if (bx <= 3 && Math.abs(pz) < 1200 && rand() < 0.58) {
          const ax = cx + (x < cx ? -20 : 20);
          const az = z + (pz < z ? -20 : 20);
          if (!isOccupied(ax, az, 18)) {
            pushBuilding(
              rand() < 0.5 ? 'residential' : 'warehouse',
              ax,
              az,
              20 + rand() * 10,
              20 + rand() * 10,
              (16 + rand() * 20) * fgTaper,
              0,
              false,
              false,
              0
            );
          }
        }
      }

      // Balanced Brooklyn avenue street-lining trees & occasional shrub beds
      if (!isFarBand && bx <= 4 && rand() < 0.82) {
        const tx = cx - bw * 0.46;
        const tz = pz + (rand() - 0.5) * 34;
        const s = 3.2 + rand() * 2.5;
        dummy.position.set(tx, LAND_TOP_Y + 0.35, tz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(3.2, 0.14, 3.2);
        dummy.updateMatrix();
        treePitMatrices.push(dummy.matrix.clone());

        dummy.position.set(tx, LAND_TOP_Y + 0.42 + s * 0.5, tz);
        dummy.rotation.set(0, rand() * Math.PI, 0);
        dummy.scale.set(s * 1.12, s * 0.9, s * 1.12);
        dummy.updateMatrix();
        treeMatrices.push(dummy.matrix.clone());

        if (rand() < 0.48) {
          dummy.position.set(tx, LAND_TOP_Y + 0.85, tz + (rand() < 0.5 ? 5.2 : -5.2));
          dummy.rotation.set(0, rand() * Math.PI, 0);
          dummy.scale.set(1.6, 1.0, 1.6);
          dummy.updateMatrix();
          shrubMatrices.push(dummy.matrix.clone());
        }
      }
    }
  }

  // --- D. Distant northern horizon: layered Midtown Manhattan anchored around real Empire State & Chrysler ---
  const northClusters = [
    { cx: -1180, spread: 360, count: 14, maxH: 205, minH: 64, styleBias: 0.65 },
    { cx: -420, spread: 380, count: 22, maxH: 235, minH: 72, styleBias: 0.55 },
    { cx: 140, spread: 280, count: 13, maxH: 158, minH: 52, styleBias: 0.48 },
    { cx: 760, spread: 340, count: 14, maxH: 128, minH: 42, styleBias: 0.6 },
    { cx: 1340, spread: 380, count: 12, maxH: 96, minH: 38, styleBias: 0.35 },
  ];
  for (const cl of northClusters) {
    for (let i = 0; i < cl.count; i++) {
      const u = (rand() + rand() + rand()) / 3 - 0.5;
      const x = cl.cx + u * cl.spread * 2.1;
      const bankZ = getNorthHorizonZ(x);
      const coreFactor = Math.max(0.18, 1.0 - Math.abs(u) * 2.2);
      const z = bankZ - 115 - rand() * 340;
      if (isOccupied(x, z, 42)) continue;
      const w = 50 + rand() * 44;
      const d = 42 + rand() * 34;
      const h = cl.minH + (cl.maxH - cl.minH) * (0.28 + 0.72 * coreFactor) * (0.58 + rand() * 0.5);
      const useChamfer = rand() < 0.18;
      const style: FacadeVariant = rand() < cl.styleBias ? 'glass' : rand() < 0.85 ? 'artdeco' : 'residential';
      pushBuilding(style, x, z, w, d, h, (rand() - 0.5) * 0.08, h > 115, useChamfer, 2);
    }
  }

  // Continuous multi-row northern horizon frontage (eliminates single-file cutout look across Queens/Midtown/Brooklyn)
  for (let row = 0; row < 3; row++) {
    const stepX = row === 0 ? 96 : 114;
    for (let x = -2150; x <= 2150; x += stepX) {
      const bankZ = getNorthHorizonZ(x);
      const midBoost = Math.exp(-Math.pow((x + 420) / 680, 2));
      const queensBoost = Math.exp(-Math.pow((x - 820) / 640, 2));
      if (row === 0 && midBoost < 0.1 && queensBoost < 0.12 && rand() < 0.22) continue;
      if (row > 0 && rand() < 0.14) continue;
      const fx = x + (rand() - 0.5) * 32;
      const fz = bankZ - 58 - row * 120 - rand() * 48;
      if (isOccupied(fx, fz, 36)) continue;
      const fw = 64 + rand() * 40;
      const fd = 44 + rand() * 28;
      const fh = 26 + row * 14 + rand() * (34 + row * 16) + midBoost * 48 + queensBoost * 30;
      const fStyle: FacadeVariant =
        row === 0
          ? rand() < 0.42
            ? 'artdeco'
            : rand() < 0.78
              ? 'residential'
              : 'warehouse'
          : rand() < 0.42
            ? 'glass'
            : rand() < 0.78
              ? 'artdeco'
              : 'residential';
      pushBuilding(fStyle, fx, fz, fw, fd, fh, (rand() - 0.5) * 0.08, row >= 1 && fh > 92, false, 2);
    }
  }

  // --- E. Distant southern harbor skyline with deep multi-tier urban fabric (no bare grey horizon slab) ---
  for (let row = 0; row < 4; row++) {
    const zBase = 62 + row * 125;
    const stepX = row === 0 ? 96 : 118;
    for (let x = -2250; x <= 2250; x += stepX) {
      const bankZ = getSouthHorizonZ(x);
      if (row === 0 && rand() < 0.06) continue;
      if (row > 0 && rand() < 0.12) continue;
      const fx = x + (rand() - 0.5) * 34;
      const fz = bankZ + zBase + rand() * 52;
      const fw = 64 + rand() * 44;
      const fd = 46 + rand() * 34;
      const depthBoost = row * 10;
      const fh = 24 + depthBoost + rand() * (34 + row * 14);
      const fStyle: FacadeVariant =
        row === 0
          ? rand() < 0.45
            ? 'warehouse'
            : rand() < 0.8
              ? 'residential'
              : 'artdeco'
          : rand() < 0.38
            ? 'glass'
            : rand() < 0.72
              ? 'artdeco'
              : 'residential';
      pushBuilding(fStyle, fx, fz, fw, fd, fh, (rand() - 0.5) * 0.08, row >= 2 && fh > 75, false, 2);
    }
  }

  const southClusters = [
    { cx: -1350, spread: 420, count: 16, maxH: 136, minH: 48 },
    { cx: -700, spread: 440, count: 20, maxH: 158, minH: 52 },
    { cx: 120, spread: 400, count: 18, maxH: 132, minH: 46 },
    { cx: 920, spread: 460, count: 20, maxH: 142, minH: 48 },
    { cx: 1580, spread: 420, count: 14, maxH: 112, minH: 40 },
  ];
  for (const cl of southClusters) {
    for (let i = 0; i < cl.count; i++) {
      const u = (rand() + rand() + rand()) / 3 - 0.5;
      const x = cl.cx + u * cl.spread * 2.1;
      const bankZ = getSouthHorizonZ(x);
      const coreFactor = Math.max(0.2, 1.0 - Math.abs(u) * 2.2);
      const z = bankZ + 115 + rand() * 380;
      const w = 54 + rand() * 44;
      const d = 44 + rand() * 36;
      const h = cl.minH + (cl.maxH - cl.minH) * (0.28 + 0.72 * coreFactor) * (0.62 + rand() * 0.52);
      const style: FacadeVariant = rand() < 0.45 ? 'glass' : rand() < 0.8 ? 'artdeco' : 'residential';
      pushBuilding(style, x, z, w, d, h, (rand() - 0.5) * 0.1, h > 110, false, 2);
    }
  }

  // --- F. Waterfront park trees & promenade lamps ---
  for (let z = -1250; z <= 1250; z += 22) {
    if (Math.abs(z) < 28) continue;
    const bx = getBrooklynShoreX(z) + 16 + rand() * 22;
    if (rand() < 0.88) {
      const s = 4.2 + rand() * 4.4;
      dummy.position.set(bx, LAND_TOP_Y + 0.42 + s * 0.52, z + (rand() - 0.5) * 9);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(s * 1.15, s * 0.9, s * 1.15);
      dummy.updateMatrix();
      treeMatrices.push(dummy.matrix.clone());
    }
    const mx = getManhattanShoreX(z) - 15 - rand() * 16;
    if (rand() < 0.82) {
      const s = 3.8 + rand() * 3.8;
      dummy.position.set(mx, LAND_TOP_Y + 0.42 + s * 0.5, z + (rand() - 0.5) * 9);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(s * 1.1, s * 0.88, s * 1.1);
      dummy.updateMatrix();
      treeMatrices.push(dummy.matrix.clone());
    }
  }

  for (let z = -1350; z <= 1350; z += 44) {
    if (Math.abs(z) < 28) continue;
    for (const side of ['manhattan', 'brooklyn'] as const) {
      const sx = side === 'manhattan' ? getManhattanShoreX(z) - 5.5 : getBrooklynShoreX(z) + 5.5;
      dummy.position.set(sx, LAND_TOP_Y + 2.8, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      shoreLampMatrices.push(dummy.matrix.clone());
    }
  }

  return {
    glassList,
    chamferGlassList,
    artDecoList,
    resList,
    brickList,
    setbackList,
    octCrowns,
    pyramidCrowns,
    corniceMatrices,
    ledgeMatrices,
    pilasterMatrices,
    entranceMatrices,
    balconyMatrices,
    fireEscapeMatrices,
    acUnitMatrices,
    parapetMatrices,
    hvacMatrices,
    ductMatrices,
    pipeRunMatrices,
    bulkheadMatrices,
    chimneyMatrices,
    skylightMatrices,
    terraceGrassMatrices,
    railingMatrices,
    satelliteDishMatrices,
    waterTankDrumMatrices,
    waterTankCapMatrices,
    waterTankLegMatrices,
    spireMatrices,
    sidewalkBlocks,
    crosswalkMatrices,
    pocketParkMatrices,
    treePitMatrices,
    treeMatrices,
    shrubMatrices,
    carBodyList,
    carTopMatrices,
    streetLampPostMatrices,
    shoreLampMatrices,
  };
}
