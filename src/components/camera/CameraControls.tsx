import { CameraMode } from './cameraConfig';
import { DiscoverCamera } from './DiscoverCamera';
import { GWENS_PLATFORM_ID } from './gwensPlatformConfig';
import { GwenMoveInput, GwensPlatformCamera } from './GwensPlatformCamera';
import { MutableRefObject } from 'react';

interface CameraControlsProps {
  mode: CameraMode;
  isPortrait: boolean;
  isMobile?: boolean;
  activeViewpointId: string | null;
  transitionSignal: number;
  resetSignal: number;
  gwenResetSignal: number;
  gwenMoveInputRef: MutableRefObject<GwenMoveInput>;
  onUserInteract?: () => void;
  onManualInterrupt?: () => void;
  onTransitionComplete?: (viewpointId: string | null) => void;
}

/**
 * Extensible camera mode router.
 * Keeps DiscoverCamera mounted (paused while on Gwen's Platform) so all six original
 * viewpoints preserve their initialized state, smooth GSAP flights, and orbit controls.
 */
export function CameraControls({
  isPortrait,
  isMobile = false,
  activeViewpointId,
  transitionSignal,
  resetSignal,
  gwenResetSignal,
  gwenMoveInputRef,
  onUserInteract,
  onManualInterrupt,
  onTransitionComplete,
}: CameraControlsProps) {
  const isGwen = activeViewpointId === GWENS_PLATFORM_ID;

  return (
    <>
      <DiscoverCamera
        isPortrait={isPortrait}
        isMobile={isMobile}
        activeViewpointId={isGwen ? null : activeViewpointId}
        transitionSignal={transitionSignal}
        resetSignal={resetSignal}
        paused={isGwen}
        onUserInteract={onUserInteract}
        onManualInterrupt={onManualInterrupt}
        onTransitionComplete={onTransitionComplete}
      />
      {isGwen && (
        <GwensPlatformCamera
          isMobile={isMobile}
          transitionSignal={transitionSignal}
          resetSignal={gwenResetSignal}
          instantOnMount={transitionSignal === 0}
          moveInputRef={gwenMoveInputRef}
          onUserInteract={onUserInteract}
          onManualInterrupt={onManualInterrupt}
          onTransitionComplete={onTransitionComplete}
        />
      )}
    </>
  );
}
