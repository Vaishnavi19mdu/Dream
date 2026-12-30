export type CameraMode = 'discover' | 'free-roam';

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  minDistance: number;
  maxDistance: number;
  minPolarAngle: number;
  maxPolarAngle: number;
}

/**
 * Balanced panoramic composition inspired by golden-hour Brooklyn Bridge photography:
 * slightly elevated across the East River, framing both Gothic stone towers,
 * the central suspension span, Lower Manhattan skyline behind, and the glowing river foreground.
 */
export const DISCOVER_CAMERA_DESKTOP: CameraPreset = {
  position: [138, 76, 735],
  target: [-16, 56, 0],
  fov: 42,
  minDistance: 114,
  maxDistance: 1590,
  minPolarAngle: 0.2,
  // Slightly tighter (~9%) controlled orbit envelope while keeping lower river angles open
  maxPolarAngle: Math.PI / 2 - 0.035,
};

/**
 * Adapted portrait/mobile viewpoint stepping further back so both main towers
 * and the woven installation remain legible on narrow viewports.
 */
export const DISCOVER_CAMERA_MOBILE: CameraPreset = {
  position: [210, 102, 1120],
  target: [-10, 58, 0],
  fov: 50,
  minDistance: 158,
  maxDistance: 1775,
  minPolarAngle: 0.22,
  maxPolarAngle: Math.PI / 2 - 0.04,
};

export function getDiscoverPreset(isPortrait: boolean): CameraPreset {
  return isPortrait ? DISCOVER_CAMERA_MOBILE : DISCOVER_CAMERA_DESKTOP;
}
