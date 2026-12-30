import { Suspense, MutableRefObject, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { Environment } from './Environment';
import { Lighting } from './Lighting';
import { Bridge } from './Bridge';
import { DreamInstallation } from './DreamInstallation';
import { Skyline } from './Skyline';
import { GwensPlatform } from './GwensPlatform';
import { HiddenGiftFlag, PaperClue } from './HiddenGift';
import { River } from './River';
import { ViewpointManager } from './ViewpointManager';
import { CameraControls } from '../camera/CameraControls';
import { CameraMode, getDiscoverPreset } from '../camera/cameraConfig';
import { GWENS_PLATFORM_ID } from '../camera/gwensPlatformConfig';
import { GwenMoveInput } from '../camera/GwensPlatformCamera';
import { BRIDGE_SHIFT_Z } from '../camera/hiddenFlagConfig';
import { WORLD_COLORS } from '../../utils/sceneConstants';

interface ExperienceProps {
  cameraMode: CameraMode;
  isMobile: boolean;
  isPortrait: boolean;
  activeViewpointId: string | null;
  selectedViewpointId: string | null;
  hoveredViewpointId: string | null;
  transitionSignal: number;
  resetSignal: number;
  gwenResetSignal: number;
  gwenMoveInputRef: MutableRefObject<GwenMoveInput>;
  onReady: () => void;
  onUserInteract: () => void;
  onManualInterrupt: () => void;
  onSelectViewpoint: (id: string | null) => void;
  onHoverViewpoint: (id: string | null) => void;
  onTransitionComplete: (viewpointId: string | null) => void;
}

function ReadySignal({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    // Allow one paint cycle for shaders & GLB textures to settle before fading loader
    const id = requestAnimationFrame(() => onReady());
    return () => cancelAnimationFrame(id);
  }, [onReady]);
  return null;
}

export function Experience({
  cameraMode,
  isMobile,
  isPortrait,
  activeViewpointId,
  selectedViewpointId,
  hoveredViewpointId,
  transitionSignal,
  resetSignal,
  gwenResetSignal,
  gwenMoveInputRef,
  onReady,
  onUserInteract,
  onManualInterrupt,
  onSelectViewpoint,
  onHoverViewpoint,
  onTransitionComplete,
}: ExperienceProps) {
  const [contextLost, setContextLost] = useState(false);
  const initialPreset = getDiscoverPreset(isPortrait);

  // Adaptive pixel ratio & shadow fidelity tuned to real device capability without altering visual style
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : undefined;
  const lowPowerDevice =
    isMobile &&
    ((nav?.hardwareConcurrency ?? 8) <= 4 || (nav?.deviceMemory ?? 8) <= 4);
  const adaptiveDpr: [number, number] = lowPowerDevice
    ? [1, 1.25]
    : isMobile
      ? [1, 1.5]
      : [1, 2];

  if (contextLost) {
    return (
      <div className="scene-error">
        <h2>Graphics Context Interrupted</h2>
        <p>
          WebGL rendering was paused by the device. Refresh the page to restore
          the Brooklyn Bridge environment.
        </p>
      </div>
    );
  }

  return (
    <div className="canvas-layer">
      <Canvas
        shadows={lowPowerDevice ? true : 'percentage'}
        dpr={adaptiveDpr}
        camera={{
          position: initialPreset.position,
          fov: initialPreset.fov,
          near: 1.0,
          far: 11000,
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.02,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
        onCreated={({ gl }) => {
          const canvas = gl.domElement;
          const handleLost = (e: Event) => {
            e.preventDefault();
            setContextLost(true);
          };
          canvas.addEventListener('webglcontextlost', handleLost, false);
        }}
      >
        <color attach="background" args={['#b89598']} />
        {/* Attached directly to THREE.Scene for refined rose-slate dusk aerial perspective */}
        <fogExp2 attach="fog" args={[WORLD_COLORS.fog, 0.00024]} />

        <Environment />
        <Lighting />
        <River />
        <Skyline />
        <GwensPlatform />
        <PaperClue active={activeViewpointId === GWENS_PLATFORM_ID} />
        <HiddenGiftFlag inCloseUp={activeViewpointId === 'central-span'} />

        <Suspense fallback={null}>
          {/* Coherent shift bringing Brooklyn Bridge + I LOVE YOU ~6.2% closer to Gwen's viewing area */}
          <group name="brooklyn-bridge-coherent-shift" position={[0, 0, BRIDGE_SHIFT_Z]}>
            <Bridge />
            <DreamInstallation />
          </group>
          <ReadySignal onReady={onReady} />
        </Suspense>

        <ViewpointManager
          activeViewpointId={activeViewpointId}
          selectedViewpointId={selectedViewpointId}
          hoveredViewpointId={hoveredViewpointId}
          onSelect={(id) => onSelectViewpoint(id)}
          onHoverChange={onHoverViewpoint}
        />

        <CameraControls
          mode={cameraMode}
          isPortrait={isPortrait}
          activeViewpointId={activeViewpointId}
          transitionSignal={transitionSignal}
          resetSignal={resetSignal}
          gwenResetSignal={gwenResetSignal}
          gwenMoveInputRef={gwenMoveInputRef}
          onUserInteract={onUserInteract}
          onManualInterrupt={onManualInterrupt}
          onTransitionComplete={onTransitionComplete}
        />
      </Canvas>
    </div>
  );
}
