import { useMemo } from 'react';
import { SUN_DIRECTION } from '../../utils/sceneConstants';

interface LightingProps {
  isMobile?: boolean;
}

export function Lighting({ isMobile = false }: LightingProps) {
  const shadowSize = isMobile ? 1024 : 2048;
  const keyLightPos = useMemo<[number, number, number]>(() => {
    const dist = 1100;
    return [
      SUN_DIRECTION.x * dist,
      Math.max(SUN_DIRECTION.y * dist, 180),
      SUN_DIRECTION.z * dist,
    ];
  }, []);

  return (
    <group name="lighting">
      {/* Refined soft golden-peach directional sunlight — slightly crisper shadow relief on laptop */}
      <directionalLight
        position={keyLightPos}
        intensity={isMobile ? 2.35 : 2.48}
        color="#f6d5bc"
        castShadow
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-near={200}
        shadow-camera-far={2400}
        shadow-camera-left={-640}
        shadow-camera-right={640}
        shadow-camera-top={260}
        shadow-camera-bottom={-140}
        shadow-bias={isMobile ? -0.0004 : -0.00028}
        shadow-normalBias={isMobile ? 0.65 : 0.5}
      />

      {/* Cool pre-blue-hour slate fill sculpting Gothic stone arches & balancing warm sunlight */}
      <directionalLight
        position={[360, 260, 740]}
        intensity={1.25}
        color="#8aa8d6"
      />

      {/* Soft dusty-rose / lavender grazing bounce from the western horizon */}
      <directionalLight
        position={[-680, 90, 420]}
        intensity={0.42}
        color="#c69da6"
      />

      {/* Lavender-dusk sky to deep-blue East River hemisphere bounce */}
      <hemisphereLight args={['#b8a6bf', '#1d324c', 0.92]} />
    </group>
  );
}
