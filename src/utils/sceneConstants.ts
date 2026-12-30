import * as THREE from 'three';

/**
 * Shared architectural coordinates and lighting constants (1 unit = 1 meter).
 * Derived directly from the USGS 3DEP LiDAR-based Brooklyn Bridge GLB (3dmr=118)
 * after centering and rotating +46.304 deg around Y so the span lies along the X axis.
 */
export const BRIDGE_METRICS = {
  /** Rotation in radians to align the GLB span parallel to the world X axis. */
  alignRotationY: Math.atan2(351.533, 335.8805),
  /** Center offset in GLB meter-space before rotation. */
  centerOffsetX: -0.52,
  centerOffsetZ: -1.06,
  /** Main span between tower centerlines (meters). */
  mainSpan: 486.2,
  /** Tower X centerlines. */
  manhattanTowerX: -243.1,
  brooklynTowerX: 243.1,
  /** Tower bounds (after alignment). */
  towerHalfThicknessX: 9.05,
  towerHalfWidthZ: 21.4,
  towerHeight: 83.0,
  /** Anchorage X centerlines and extents. */
  manhattanAnchorX: -544.6,
  brooklynAnchorX: 544.6,
  anchorHalfLengthX: 18.2,
  anchorHalfWidthZ: 21.4,
  anchorHeight: 31.5,
  /** Steel deck extent. */
  deckMinY: 24.45,
  deckMaxY: 36.2,
  deckHalfWidthZ: 16.0,
  deckHalfLengthX: 562.65,
} as const;

/**
 * Sun direction in world space (unit vector pointing FROM scene TOWARD the sun).
 * Low golden-hour sun positioned behind and slightly west of the central span so
 * warm amber light backlights the skyline, rims the bridge arches/cables, and casts
 * a golden reflection path across the East River.
 */
export const SUN_DIRECTION = new THREE.Vector3(-0.34, 0.145, -0.929).normalize();

export const WORLD_COLORS = {
  zenith: '#1e2e4f',
  midSky: '#655472',
  lowerSky: '#b97c7e',
  horizon: '#e6b89e',
  sunCore: '#fff5e8',
  sunGlow: '#e8a888',
  fog: '#b39496',
  waterDeep: '#04233f',
  waterMid: '#0a4366',
  waterTeal: '#0d5e70',
  waterCrest: '#1b7f8c',
  waterWarm: '#c88c6c',
  graniteWarm: '#cbc0b4',
} as const;

/** Waterfront shoreline positions along X where Manhattan and Brooklyn land begins. */
export const SHORELINE = {
  manhattanEastEdgeX: -435,
  brooklynWestEdgeX: 435,
} as const;

/** Shared camera exclusion boxes used to keep Discover orbit outside solid bridge masonry and deck. */
export interface ExclusionBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export const BRIDGE_EXCLUSION_BOXES: readonly ExclusionBox[] = [
  // Manhattan Tower
  { minX: -260, maxX: -226, minY: -2, maxY: 92, minZ: -30, maxZ: 30 },
  // Brooklyn Tower
  { minX: 226, maxX: 260, minY: -2, maxY: 92, minZ: -30, maxZ: 30 },
  // Manhattan Anchorage
  { minX: -572, maxX: -518, minY: -2, maxY: 40, minZ: -30, maxZ: 30 },
  // Brooklyn Anchorage
  { minX: 518, maxX: 572, minY: -2, maxY: 40, minZ: -30, maxZ: 30 },
  // Roadway & lower truss envelope (matches measured LiDAR span heights up to ~46m)
  { minX: -568, maxX: 568, minY: 18, maxY: 49, minZ: -24, maxZ: 24 },
];
