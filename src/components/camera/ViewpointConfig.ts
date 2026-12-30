export type ViewpointKind =
  | 'rooftop'
  | 'waterfront'
  | 'tower'
  | 'bridge'
  | 'overview';

export type ViewpointControlStyle = 'orbit' | 'perch';

export interface ViewpointConfig {
  id: string;
  name: string;
  categoryLabel: string;
  subtitle: string;
  kind: ViewpointKind;
  /**
   * 'orbit' rotates smoothly around a focal bridge target and dollies camera distance.
   * 'perch' pivots smoothly above a rooftop/tower observation point and zooms optically via lens FOV.
   */
  controlStyle: ViewpointControlStyle;
  /** World-space position of the selectable 3D beacon marker. */
  markerPosition: [number, number, number];
  /** Initial camera position when arriving at this viewpoint. */
  position: [number, number, number];
  /** Look-at / orbit target upon arrival. */
  target: [number, number, number];
  /** Default vertical FOV (degrees). */
  fov: number;
  minFov: number;
  maxFov: number;
  minDistance: number;
  maxDistance: number;
  minPolarAngle: number;
  maxPolarAngle: number;
  /** Optional subtle flight apex offset (meters) for obstacle-free cinematic GSAP transitions. */
  transitionArcHeight?: number;
}

/**
 * Curated viewpoints anchored to actual buildings in Skyline.tsx and measured LiDAR
 * bridge coordinates in BRIDGE_METRICS (1 unit = 1 meter).
 *
 * Hero tower top heights used:
 * - 8 Spruce Terrace: x=-670, z=-135, base=0, h=228, setback crown=+53 => roof top 281.0 m
 * - 55 Water Rooftop: x=-520, z=210, base=0, h=146, flat crown=+10    => roof top 156.0 m
 * - Brooklyn Tower:   x=243.1, z=0.2, top masonry=83.0 m (flagpole to 98 m)
 */
export const VIEWPOINTS: readonly ViewpointConfig[] = [
  {
    id: 'panoramic-overview',
    name: 'Elevated Panorama',
    categoryLabel: 'Aerial Viewpoint',
    subtitle: 'Full span, East River & integrated city',
    kind: 'overview',
    controlStyle: 'orbit',
    markerPosition: [185, 198, 560],
    position: [175, 195, 860],
    target: [-24, 54, 0],
    fov: 42,
    minFov: 34,
    maxFov: 50,
    minDistance: 229,
    maxDistance: 1640,
    minPolarAngle: 0.18,
    maxPolarAngle: Math.PI / 2 - 0.04,
    transitionArcHeight: 45,
  },
  {
    id: 'manhattan-rooftop',
    name: '8 Spruce Terrace',
    categoryLabel: 'Manhattan Rooftop',
    subtitle: 'High-rise perch overlooking the span & Brooklyn',
    kind: 'rooftop',
    controlStyle: 'perch',
    // Marker cleanly above parapet (parapet top y=283.4)
    markerPosition: [-670, 291, -135],
    // Perched on the bridge-facing corner so roof slab stays out of the frame center
    position: [-658, 292, -129],
    target: [-649, 288.4, -126.9],
    fov: 46,
    minFov: 16,
    maxFov: 60,
    minDistance: 6,
    maxDistance: 16,
    minPolarAngle: 0.28,
    maxPolarAngle: Math.PI - 0.34,
    transitionArcHeight: 75,
  },
  {
    id: 'waterfront-rooftop',
    name: '55 Water Rooftop',
    categoryLabel: 'Manhattan Rooftop',
    subtitle: 'East River skyscraper edge overlooking DREAM',
    kind: 'rooftop',
    controlStyle: 'perch',
    markerPosition: [-520, 165.5, 210],
    // Stepped slightly forward toward the East River ledge so sightline stays completely open
    position: [-494, 168.5, 200],
    target: [-485, 166.2, 196],
    fov: 46,
    minFov: 16,
    maxFov: 60,
    minDistance: 6,
    maxDistance: 16,
    minPolarAngle: 0.28,
    maxPolarAngle: Math.PI - 0.36,
    transitionArcHeight: 65,
  },
  {
    id: 'brooklyn-waterfront',
    name: 'Brooklyn Waterfront',
    categoryLabel: 'Waterfront Viewpoint',
    subtitle: 'Riverfront angle across Pier 1 & Manhattan',
    kind: 'waterfront',
    controlStyle: 'perch',
    markerPosition: [398, 28, 325],
    position: [401, 24, 327],
    target: [393, 25.4, 321.5],
    fov: 46,
    minFov: 16,
    maxFov: 58,
    minDistance: 5,
    maxDistance: 14,
    minPolarAngle: 0.35,
    maxPolarAngle: Math.PI / 2 + 0.1,
    transitionArcHeight: 28,
  },
  {
    id: 'tower-perch',
    name: 'Brooklyn Tower',
    categoryLabel: 'Bridge Tower',
    subtitle: 'Elevated perch overlooking the bridge span & Lower Manhattan',
    kind: 'tower',
    controlStyle: 'perch',
    // Cleanly above the shifted Brooklyn Tower cornice & flagpole (tower z=24.15, flag top=98.8)
    markerPosition: [243.1, 106.0, 24.15],
    // Spider-Man-style elevated sitting POV outside & clear of masonry, cables & deck
    // looking gently across the sweeping bridge span, I LOVE YOU, river & Manhattan skyline
    position: [216.0, 92.0, 58.0],
    target: [206.0, 91.2, 56.6],
    fov: 46,
    minFov: 18,
    maxFov: 60,
    minDistance: 6,
    maxDistance: 14,
    minPolarAngle: 0.28,
    maxPolarAngle: Math.PI - 0.36,
    transitionArcHeight: 45,
  },
  {
    id: 'central-span',
    name: 'Installation Close-Up',
    categoryLabel: 'Woven Installation',
    subtitle: 'Intimate angle matching the spun-web cable perspective',
    kind: 'bridge',
    controlStyle: 'orbit',
    markerPosition: [0, 84, 30],
    position: [-84, 56, 206],
    target: [6, 52, 13],
    fov: 38,
    minFov: 26,
    maxFov: 52,
    minDistance: 44,
    maxDistance: 565,
    minPolarAngle: 0.2,
    maxPolarAngle: Math.PI / 2 - 0.05,
    transitionArcHeight: 28,
  },
];

export function getViewpointById(id: string | null): ViewpointConfig | undefined {
  if (!id) return undefined;
  return VIEWPOINTS.find((vp) => vp.id === id);
}
