import { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

const ONE_WTC_PATH = '/models/one-world-trade.glb';
const EMPIRE_STATE_PATH = '/models/empire-state.glb';
const CHRYSLER_PATH = '/models/chrysler-building.glb';

interface LandmarkInstanceProps {
  path: string;
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  tintGlass?: string;
  tintStone?: string;
  tintMetal?: string;
}

/**
 * Loads a CC0 USGS 3DEP LiDAR NYC skyscraper GLB (from 3dmr.eu, same author and
 * 1:1 meter Y-up scale as brooklyn-bridge.glb) and tunes its PBR materials to
 * sit naturally within DREAM's pre-blue-hour sunset lighting without altering scene lighting.
 */
function LandmarkGLB({
  path,
  position,
  rotationY = 0,
  scale = 1,
  tintGlass = '#9cb4c8',
  tintStone = '#d4cabd',
  tintMetal = '#c8cfd6',
}: LandmarkInstanceProps) {
  const gltf = useGLTF(path);

  const scene = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const rawMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const nextMats = rawMats.map((raw) => {
          if (!(raw instanceof THREE.MeshStandardMaterial)) return raw;
          const mat = raw.clone();
          const n = (mat.name || '').toLowerCase();

          if (n.includes('verre') || n.includes('ailettes') || n.includes('glass')) {
            mat.color.set(tintGlass);
            mat.roughness = 0.28;
            mat.metalness = 0.68;
            mat.envMapIntensity = 1.18;
          } else if (n.includes('fenêtre') || n.includes('window')) {
            // Subtle warm interior reflection glow on Chrysler sunburst windows
            mat.color.set('#3d4c5e');
            mat.emissive.set('#e8d2b0');
            mat.emissiveIntensity = 0.22;
            mat.roughness = 0.28;
            mat.metalness = 0.6;
            mat.envMapIntensity = 1.3;
          } else if (n.includes('acier') || n.includes('nirosta') || n.includes('steel')) {
            mat.color.set(tintMetal);
            mat.roughness = 0.28;
            mat.metalness = 0.85;
            mat.envMapIntensity = 1.6;
          } else {
            // Indiana limestone / white brick masonry
            mat.color.set(tintStone);
            mat.roughness = 0.78;
            mat.metalness = 0.08;
            mat.envMapIntensity = 0.92;
          }
          mat.needsUpdate = true;
          return mat;
        });

        mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
      }
    });
    return clone;
  }, [gltf.scene, tintGlass, tintStone, tintMetal]);

  useEffect(() => {
    return () => {
      scene.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m.dispose());
        }
      });
    };
  }, [scene]);

  return (
    <primitive
      object={scene}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={scale}
    />
  );
}

/**
 * Real CC0 USGS 3DEP LiDAR Manhattan landmark towers integrated directly into Skyline.tsx:
 * - One World Trade Center (3dmr=109, CC0) — Lower Manhattan FiDi focal icon (west/north of bridge)
 * - Empire State Building (3dmr=106, CC0)  — Midtown Manhattan layered horizon icon
 * - Chrysler Building (3dmr=116, CC0)      — Midtown East sunburst Art Deco crown
 *
 * Grounded to y = 0 (embedded 4 m into the landmass so bases never float).
 */
export function NycLandmarks() {
  return (
    <group name="nyc-real-lidar-landmarks">
      {/* One World Trade Center — scaled cleanly so its 541 m spire reads heroically without clipping top edge */}
      <LandmarkGLB
        path={ONE_WTC_PATH}
        position={[-980, 0, -410]}
        rotationY={0.42}
        scale={0.78}
        tintGlass="#a8bfd4"
        tintMetal="#ccd4dc"
      />

      {/* Empire State Building — anchoring the layered Midtown Manhattan skyline on the north horizon */}
      <LandmarkGLB
        path={EMPIRE_STATE_PATH}
        position={[-520, 0, -2140]}
        rotationY={0.18}
        scale={0.86}
        tintStone="#d6cbbe"
        tintMetal="#cfd4da"
      />

      {/* Chrysler Building — unmistakable Art Deco crown stepping down beside Midtown */}
      <LandmarkGLB
        path={CHRYSLER_PATH}
        position={[-245, 0, -2195]}
        rotationY={-0.12}
        scale={0.88}
        tintStone="#dad2c6"
        tintMetal="#d6dce2"
      />
    </group>
  );
}

useGLTF.preload(ONE_WTC_PATH);
useGLTF.preload(EMPIRE_STATE_PATH);
useGLTF.preload(CHRYSLER_PATH);
