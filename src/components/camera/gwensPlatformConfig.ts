/**
 * Independent configuration for Gwen's Waterfront Promenade & Covered River Roadway —
 * an additive first-person observation location inspired by *The Amazing Spider-Man 2*.
 *
 * Moved closer to Brooklyn Bridge (z = 382.0 .. 409.5, ~134 m closer than previous placement
 * and ~388 m closer than the original rear viaduct) with a substantial engineered cross-section:
 * - z = 382.0 .. 391.5 : 9.5 m wide OPEN river-facing pedestrian promenade (y = 8.0 m)
 *   - z = 382.35       : Taller 1.34 m curved-bar steel waterfront railing + warm wood top rail
 *   - z = 386.0        : Gwen's default standing alignment (lateral ±5.1 ft = ±1.554 m)
 *   - z = 389.9 .. 390.7: Crisp painted bike/buffer stripes separating walkway from roadway
 * - z = 391.5 .. 409.5 : 18.0 m wide COVERED 2-lane westbound vehicle roadway
 *   - z = 392.1 / 408.8: Substantial 1.15 m steel H-columns (30 m bays, Gwen centered mid-bay)
 *   - z = 390.6 .. 410.5: Deep 2.05 m structural steel roof fascia, trusses & warm soffit lamps
 * - x = -468 .. +488   : Full 956 m shore-to-shore span embedded ~45 m past both riverbanks
 */
export const GWENS_PLATFORM_ID = 'gwens-platform' as const;

export const GWENS_PLATFORM_META = {
  id: GWENS_PLATFORM_ID,
  name: "Gwen's Roadway",
  categoryLabel: 'Promenade & Viaduct POV',
  subtitle: 'Riverfront pedestrian promenade beside the covered East River highway',
} as const;

/** World-space structural dimensions (1 unit = 1 meter, Y-up). */
export const GWENS_ROADWAY_BOUNDS = {
  /** Complete continuous span embedded ~45 m past Manhattan (-423) & Brooklyn (+442) shores. */
  xWest: -468,
  xEast: 488,
  /** River-facing (-Z) open pedestrian promenade outer edge. */
  zPromenadeRiver: 382.0,
  /** Curved steel pedestrian railing centerline directly above the East River. */
  zRailing: 382.35,
  /** Shared boundary where the open promenade meets the covered vehicle roadway column line. */
  zRoadRiver: 391.5,
  /** Outer (+Z) edge of the covered vehicle roadway. */
  zRoadLand: 409.5,
  /** Shared deck surface elevation (substantial clearance over East River). */
  deckY: 8.0,
  /** Slight raised curb separating pedestrian walkway from covered vehicle lanes. */
  curbY: 8.2,
  /** Overhead steel roof truss underside & top (8.4 m clear interior, 2.05 m substantial fascia). */
  roofUnderY: 16.4,
  roofTopY: 18.45,
  /** Submerged concrete caisson foundation base below East River waterline (y = 0). */
  groundY: -3.0,
  /** Two spacious one-way westbound (-X) vehicle lanes strictly inside the covered roadway. */
  lanesZ: [396.8, 404.0] as const,
  /** Hard vehicle bounding-box limits keeping cars strictly inside roadway (never on promenade). */
  roadMinZ: 393.15, // inner face of north curb/columns
  roadMaxZ: 408.05, // inner face of south Jersey barrier
  /** Wide 30 m structural steel bent spacing centered so Gwen (-330) stands mid-bay (-345..-315). */
  columnStartX: -435,
  columnEndX: 465,
  columnStepX: 30,
  /** Backward-compatible aliases. */
  zRiver: 382.0,
  zLand: 409.5,
  roadY: 8.0,
  shoulderY: 8.0,
} as const;

/**
 * Default opening first-person standing POV matching *The Amazing Spider-Man 2* reference frames.
 */
export const GWENS_PLATFORM_POV = {
  /** Selectable 3D beacon marker floating cleanly above the promenade/viaduct. */
  markerPosition: [-210.0, 27.5, 392.0] as [number, number, number],
  /** Gwen's standing eye-level position (1.78 m eye height on the 8.0 m river promenade). */
  position: [-330.0, 9.78, 386.0] as [number, number, number],
  /** Cinematic left-to-right look-at target across East River, bridge, I LOVE YOU & skyline. */
  target: [325.0, 34.0, 60.0] as [number, number, number],
  /** Vertical field of view framing railing, East River, bridge, skyline & right viaduct edge. */
  fov: 50,
  minFov: 30,
  maxFov: 62,
  /** Full-length walking along the entire continuous pedestrian promenade (816 m usable). */
  minLongitudinalX: -406.0,
  maxLongitudinalX: 410.0,
  /** Strict 5.1 feet (1.554 m) maximum lateral movement from starting Z alignment (386.0 m). */
  maxLateralOffsetMeters: 1.554,
  /** Hard Z safety bounds keeping visitor strictly on open promenade (away from railing & traffic). */
  minSafeZ: 384.446, // 386.0 - 1.554 (2.1 m clear inside railing at 382.35)
  maxSafeZ: 387.554, // 386.0 + 1.554 (3.95 m clear of roadway edge at 391.5)
  /** Natural first-person head pitch bounds (radians); yaw allows full 360° look-around. */
  minPitch: (-32 * Math.PI) / 180,
  maxPitch: (36 * Math.PI) / 180,
  /** Smooth cinematic arrival arc height. */
  transitionArcHeight: 28,
} as const;
