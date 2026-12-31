import { BRIDGE_METRICS } from '../../utils/sceneConstants';
import { ROAD_SHIFT_Z } from './gwensPlatformConfig';

/** Coherent world-space shift bringing Brooklyn Bridge + I LOVE YOU ~6.2% closer to Gwen's viewing area. */
export const BRIDGE_SHIFT_Z = 24.0;

/** Exact clue written physically on the rugged paper note on Gwen's walkway floor. */
export const PAPER_CLUE_TEXT =
  'Go to the installation... close up... pssst... THE FLAG.' as const;

/** Exact floating message beside the golden flag in Installation Close-Up. */
export const FLAG_GIFT_MESSAGE = 'this is a gift for u 💖' as const;

/** Physical world position of the small rugged paper note lying flat on Gwen's pedestrian walkway. */
export const PAPER_CLUE_POSITION: [number, number, number] = [
  -321.5,
  8.032,
  385.15 + ROAD_SHIFT_Z,
];

/** Exact measured world-space flagpole center atop the Brooklyn Bridge Gothic tower. */
const BROOKLYN_TOWER_Z = -0.43 + BRIDGE_METRICS.brooklynTowerX * 0.00237 + BRIDGE_SHIFT_Z;

export const TOWER_FLAG_POLE_WORLD: [number, number, number] = [
  BRIDGE_METRICS.brooklynTowerX, // 243.1
  94.6, // upper portion of existing flagpole (spans y = 83.6 .. 98.8 m)
  BROOKLYN_TOWER_Z,
];
