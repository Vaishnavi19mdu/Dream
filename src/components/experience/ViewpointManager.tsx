import { useEffect, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { VIEWPOINTS, ViewpointConfig } from '../camera/ViewpointConfig';
import { GWENS_PLATFORM_ID, GWENS_PLATFORM_POV } from '../camera/gwensPlatformConfig';

interface ViewpointManagerProps {
  activeViewpointId: string | null;
  selectedViewpointId: string | null;
  hoveredViewpointId: string | null;
  onSelect: (id: string) => void;
  onHoverChange: (id: string | null) => void;
}

interface MarkerProps {
  viewpoint: ViewpointConfig;
  isActive: boolean;
  isSelected: boolean;
  isHovered: boolean;
  onSelect: (id: string) => void;
  onHoverChange: (id: string | null) => void;
}

function ViewpointMarker({
  viewpoint,
  isActive,
  isSelected,
  isHovered,
  onSelect,
  onHoverChange,
}: MarkerProps) {
  const groupRef = useRef<THREE.Group | null>(null);
  const ringRef = useRef<THREE.Mesh | null>(null);
  const pulseRef = useRef<THREE.Mesh | null>(null);
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);

  const highlighted = isSelected || isHovered;
  const color = highlighted ? '#f2cc85' : isActive ? '#e3bd77' : '#f4ecdc';

  useFrame(({ camera, clock }) => {
    const group = groupRef.current;
    if (!group) return;

    // Gentle distance-based scaling so markers stay delicate up close and never swallow random clicks
    const dist = camera.position.distanceTo(group.position);
    const scale = THREE.MathUtils.clamp(dist * 0.011, 0.85, 7.5);
    group.scale.setScalar(scale);

    // Mounted markers are always inactive viewpoints, so keep them visible & interactive without flicker
    group.visible = true;

    if (ringRef.current) {
      ringRef.current.lookAt(camera.position);
      const targetScale = highlighted ? 1.32 : isActive ? 1.08 : 1.0;
      const s = THREE.MathUtils.lerp(ringRef.current.scale.x, targetScale, 0.14);
      ringRef.current.scale.setScalar(s);
    }

    if (pulseRef.current) {
      pulseRef.current.lookAt(camera.position);
      const t = (clock.getElapsedTime() * 0.55 + viewpoint.markerPosition[0] * 0.01) % 1;
      const ps = 0.85 + t * (highlighted ? 1.9 : 1.35);
      pulseRef.current.scale.setScalar(ps);
      const mat = pulseRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - t) * (highlighted ? 0.65 : 0.3);
    }
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    // Guard against orbit drags mistakenly selecting a rooftop marker
    if (pointerDownPos.current) {
      const moved = Math.hypot(
        e.clientX - pointerDownPos.current.x,
        e.clientY - pointerDownPos.current.y
      );
      if (moved > 6) return;
    }
    onSelect(viewpoint.id);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    document.body.style.cursor = 'pointer';
    onHoverChange(viewpoint.id);
  };

  const handlePointerOut = () => {
    document.body.style.cursor = 'auto';
    onHoverChange(null);
  };

  return (
    <group
      ref={groupRef}
      name={`viewpoint-marker-${viewpoint.id}`}
      position={viewpoint.markerPosition}
    >
      {/* Modest invisible hit sphere preventing stray background clicks from jumping the camera */}
      <mesh
        onPointerDown={handlePointerDown}
        onClick={handleClick}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
      >
        <sphereGeometry args={[1.6, 12, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Delicate vertical hairline stem grounding the marker above the roof/anchor */}
      <mesh position={[0, -0.85, 0]} raycast={() => null}>
        <cylinderGeometry args={[0.045, 0.045, 1.7, 6]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={highlighted ? 0.8 : 0.35}
          depthWrite={false}
        />
      </mesh>

      {/* Luminous center diamond/dot */}
      <mesh raycast={() => null}>
        <octahedronGeometry args={[0.42, 0]} />
        <meshBasicMaterial color={color} transparent opacity={highlighted ? 1 : 0.82} />
      </mesh>

      {/* Crisp thin billboard ring */}
      <mesh ref={ringRef} raycast={() => null}>
        <ringGeometry args={[0.88, 1.04, 32]} />
        <meshBasicMaterial
          color={color}
          side={THREE.DoubleSide}
          transparent
          opacity={highlighted ? 0.96 : isActive ? 0.72 : 0.48}
          depthWrite={false}
        />
      </mesh>

      {/* Subtle breathing pulse ring */}
      <mesh ref={pulseRef} raycast={() => null}>
        <ringGeometry args={[0.92, 1.02, 32]} />
        <meshBasicMaterial
          color="#d4ae72"
          side={THREE.DoubleSide}
          transparent
          opacity={0.3}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

export function ViewpointManager({
  activeViewpointId,
  selectedViewpointId,
  hoveredViewpointId,
  onSelect,
  onHoverChange,
}: ViewpointManagerProps) {
  useEffect(() => {
    // Clear stale hover state & pointer cursor if a marker unmounts while hovered
    if (activeViewpointId && hoveredViewpointId === activeViewpointId) {
      document.body.style.cursor = 'auto';
      onHoverChange(null);
    }
  }, [activeViewpointId, hoveredViewpointId, onHoverChange]);

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, []);

  return (
    <group name="viewpoint-markers">
      {VIEWPOINTS.filter((vp) => vp.id !== activeViewpointId).map((vp) => (
        <ViewpointMarker
          key={vp.id}
          viewpoint={vp}
          isActive={false}
          isSelected={selectedViewpointId === vp.id}
          isHovered={hoveredViewpointId === vp.id}
          onSelect={onSelect}
          onHoverChange={onHoverChange}
        />
      ))}
      {activeViewpointId !== GWENS_PLATFORM_ID && (
        <ViewpointMarker
          viewpoint={{
            id: GWENS_PLATFORM_ID,
            name: "Gwen's Roadway",
            categoryLabel: 'Covered Highway POV',
            subtitle: 'Open-sided elevated highway spanning the East River margin',
            kind: 'waterfront',
            controlStyle: 'perch',
            markerPosition: GWENS_PLATFORM_POV.markerPosition,
            position: GWENS_PLATFORM_POV.position,
            target: GWENS_PLATFORM_POV.target,
            fov: GWENS_PLATFORM_POV.fov,
            minFov: GWENS_PLATFORM_POV.minFov,
            maxFov: GWENS_PLATFORM_POV.maxFov,
            minDistance: 1,
            maxDistance: 2,
            minPolarAngle: 0.4,
            maxPolarAngle: 2.5,
          }}
          isActive={false}
          isSelected={selectedViewpointId === GWENS_PLATFORM_ID}
          isHovered={hoveredViewpointId === GWENS_PLATFORM_ID}
          onSelect={onSelect}
          onHoverChange={onHoverChange}
        />
      )}
    </group>
  );
}
