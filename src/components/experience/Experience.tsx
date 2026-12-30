import { Suspense, MutableRefObject, useEffect, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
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

/**
 * Mobile-only anisotropic texture sharpening (keeps desktop 100% untouched).
 * Raises grazing-angle texture sharpness on high-DPI phones so distant skyscraper windows,
 * brick facades, bridge metalwork, and promenade paving remain crisp instead of smearing.
 */
function MobileTextureSharpness({ enabled }: { enabled: boolean }) {
  const { gl, scene } = useThree();

  useEffect(() => {
    if (!enabled) return;
    const targetAniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
    if (targetAniso <= 4) return;
    const updated = new Set<THREE.Texture>();

    const apply = () => {
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          const std = mat as THREE.MeshStandardMaterial;
          const maps = [std.map, std.bumpMap, std.emissiveMap, std.roughnessMap, std.normalMap];
          for (const tex of maps) {
            if (tex && !updated.has(tex) && tex.anisotropy < targetAniso) {
              tex.anisotropy = targetAniso;
              tex.needsUpdate = true;
              updated.add(tex);
            }
          }
        }
      });
    };

    apply();
    // Apply once more after GLB Suspense children mount (deduplicated via Set — zero re-uploads)
    const t = window.setTimeout(apply, 1400);
    return () => window.clearTimeout(t);
  }, [enabled, gl, scene]);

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

  // Crisp high-DPI balance: mobile renders at full 2×–2.5× (matches ~1080p laptop sharpness
  // without extreme 2.75–3× fragment fill-rate stalls); desktop remains untouched at [1, 2].
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }) : undefined;
  const lowMemoryMobile =
    isMobile &&
    ((nav?.hardwareConcurrency ?? 8) <= 4 || (nav?.deviceMemory ?? 8) <= 4);
  const adaptiveDpr: [number, number] = isMobile
    ? lowMemoryMobile
      ? [1, 2]
      : [1, 2.5]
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
        shadows="percentage"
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

        <MobileTextureSharpness enabled={isMobile} />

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
