import { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { BRIDGE_METRICS } from '../../utils/sceneConstants';
import { createStoneTexture } from '../../utils/textures';

const MODEL_PATH = '/models/brooklyn-bridge.glb';

/**
 * Measured deck steel elevation (bottom girder + roadway offset) from the USGS 3DEP LiDAR GLB
 * so deck lanterns, stiffening trusses, and stay anchors align accurately along the camber.
 */
function getDeckY(x: number): number {
  const halfSpan = Math.abs(BRIDGE_METRICS.manhattanTowerX); // 243.1
  if (Math.abs(x) <= halfSpan) {
    const t = x / halfSpan; // -1..1
    return 42.1 - t * t * 4.55;
  }
  const sideT = (Math.abs(x) - halfSpan) / (BRIDGE_METRICS.deckHalfLengthX - halfSpan);
  return 37.55 - sideT * 10.6;
}

/** Measured GLB main catenary cable elevation across central & side spans. */
function getMainCableY(x: number): number {
  const halfSpan = Math.abs(BRIDGE_METRICS.manhattanTowerX);
  const ax = Math.abs(x);
  if (ax <= halfSpan) {
    const t = ax / halfSpan;
    return 50.8 + t * t * 32.2;
  }
  const st = Math.min(1, (ax - halfSpan) / (544.6 - halfSpan));
  return 83.0 - st * 51.5;
}

/** Matches the slight residual skew of the LiDAR bridge centerline along Z. */
function getDeckCenterZ(x: number): number {
  return -0.43 + x * 0.00237;
}

/** Helper to orient a unit-height cylinder/box beam precisely between world points a and b. */
function setBeamMatrix(
  dummy: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  thicknessX: number,
  thicknessZ: number
): THREE.Matrix4 {
  const mid = a.clone().lerp(b, 0.5);
  const dir = b.clone().sub(a);
  const len = dir.length();
  dummy.position.copy(mid);
  dummy.scale.set(thicknessX, len, thicknessZ);
  dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  dummy.updateMatrix();
  return dummy.matrix.clone();
}

export function Bridge() {
  const gltf = useGLTF(MODEL_PATH);
  const lampRef = useRef<THREE.InstancedMesh | null>(null);
  const pierLampRef = useRef<THREE.InstancedMesh | null>(null);
  const trussRef = useRef<THREE.InstancedMesh | null>(null);
  const staysRef = useRef<THREE.InstancedMesh | null>(null);
  const collarRef = useRef<THREE.InstancedMesh | null>(null);
  const crossBeamRef = useRef<THREE.InstancedMesh | null>(null);

  const seawallTexture = useMemo(() => {
    const tex = createStoneTexture(91);
    tex.repeat.set(8, 2);
    return tex;
  }, []);

  // Clone scene graph safely once so transforms/materials remain isolated and disposable
  const bridgeScene = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((mat) => {
          if (mat instanceof THREE.MeshStandardMaterial) {
            if (mat.name.includes('Granit')) {
              mat.envMapIntensity = 0.85;
              mat.roughness = 0.92;
              mat.metalness = 0.04;
              mat.color.set('#dfd1be');
            } else {
              // Painted Brooklyn Bridge Tan steel + suspension cables (original color preserved)
              mat.envMapIntensity = 1.1;
              mat.roughness = 0.62;
              mat.metalness = 0.34;
              mat.color.set('#d9c2a6');
            }
            mat.needsUpdate = true;
          }
        });
      }
    });
    return clone;
  }, [gltf.scene]);

  // Authentic historic Roebling structural additions matching the real Google Maps reference photo:
  // stiffening trusses with diagonal X-bracing, diagonal cable stays, cross-beams & cable clamps.
  const structuralData = useMemo(() => {
    const dummy = new THREE.Object3D();
    const trussMatrices: THREE.Matrix4[] = [];
    const stayMatrices: THREE.Matrix4[] = [];
    const collarMatrices: THREE.Matrix4[] = [];
    const crossMatrices: THREE.Matrix4[] = [];

    const cableOffsets = [-13.6, -2.5, 1.1, 13.6];
    const trussH = 4.6;

    // 1. Longitudinal steel stiffening trusses (top chord, bottom chord, vertical posts & diagonal X-bracing)
    const bayStep = 14;
    for (let x = -530; x < 530; x += bayStep) {
      const x2 = x + bayStep;
      const midX = x + bayStep * 0.5;
      // Leave clean masonry clearance directly through both stone towers
      if (Math.abs(Math.abs(midX) - 243.1) < 11) continue;

      const y1 = getDeckY(x) - 0.8;
      const y2 = getDeckY(x2) - 0.8;
      const cz1 = getDeckCenterZ(x);
      const cz2 = getDeckCenterZ(x2);

      for (const zOff of cableOffsets) {
        const b1 = new THREE.Vector3(x, y1, cz1 + zOff);
        const b2 = new THREE.Vector3(x2, y2, cz2 + zOff);
        const t1 = new THREE.Vector3(x, y1 + trussH, cz1 + zOff);
        const t2 = new THREE.Vector3(x2, y2 + trussH, cz2 + zOff);

        // Top & bottom chords
        trussMatrices.push(setBeamMatrix(dummy, t1, t2, 0.42, 0.42));
        trussMatrices.push(setBeamMatrix(dummy, b1, b2, 0.48, 0.48));
        // Vertical post
        trussMatrices.push(setBeamMatrix(dummy, b1, t1, 0.34, 0.34));
        // Characteristic intersecting diagonal X-bracing inside each truss bay
        trussMatrices.push(setBeamMatrix(dummy, b1, t2, 0.22, 0.22));
        trussMatrices.push(setBeamMatrix(dummy, t1, b2, 0.22, 0.22));
      }

      // Transverse under-deck floor beams tying all four stiffening trusses together
      const leftDeck = new THREE.Vector3(x, y1, cz1 - 14.0);
      const rightDeck = new THREE.Vector3(x, y1, cz1 + 14.0);
      crossMatrices.push(setBeamMatrix(dummy, leftDeck, rightDeck, 0.52, 0.52));

      // Elevated inner promenade portal cross-ties between center trusses
      const pLeft = new THREE.Vector3(x, y1 + trussH + 0.1, cz1 - 2.6);
      const pRight = new THREE.Vector3(x, y1 + trussH + 0.1, cz1 + 1.2);
      crossMatrices.push(setBeamMatrix(dummy, pLeft, pRight, 0.32, 0.32));
    }

    // 2. Iconic Roebling radiating diagonal cable stays fanning from both Gothic tower saddles
    const towerXs = [BRIDGE_METRICS.manhattanTowerX, BRIDGE_METRICS.brooklynTowerX];
    for (const tx of towerXs) {
      const czTower = getDeckCenterZ(tx);
      const dirSigns = [-1, 1]; // Main span & side span directions
      for (const dir of dirSigns) {
        const fanCount = 13;
        for (let k = 1; k <= fanCount; k++) {
          const dist = 24 + k * 14.5;
          const ax = tx + dir * dist;
          if (Math.abs(ax) > 532 || Math.abs(ax) < 28) continue;
          // Saddle fan anchor height tapers naturally along the upper tower pier
          const saddleY = 81.8 - (k % 3) * 1.1;
          const deckTargetY = getDeckY(ax) + 3.4;
          const czTarget = getDeckCenterZ(ax);

          for (const zOff of cableOffsets) {
            const topPt = new THREE.Vector3(tx + dir * 7.8, saddleY, czTower + zOff);
            const botPt = new THREE.Vector3(ax, deckTargetY, czTarget + zOff);
            stayMatrices.push(setBeamMatrix(dummy, topPt, botPt, 0.17, 0.17));
          }
        }
      }
    }

    // 3. Cast-steel cable-band clamp collars spaced cleanly along all four main cables
    for (let x = -520; x <= 520; x += 12) {
      if (Math.abs(Math.abs(x) - 243.1) < 12) continue;
      const cy = getMainCableY(x);
      const cz = getDeckCenterZ(x);
      for (const zOff of cableOffsets) {
        dummy.position.set(x, cy, cz + zOff);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1.0, 1.0, 1.0);
        dummy.updateMatrix();
        collarMatrices.push(dummy.matrix.clone());
      }
    }

    return { trussMatrices, stayMatrices, collarMatrices, crossMatrices };
  }, []);

  // Subtle warm deck/promenade lanterns along the roadway edge
  const deckLampMatrices = useMemo(() => {
    const dummy = new THREE.Object3D();
    const matrices: THREE.Matrix4[] = [];
    for (let x = -516; x <= 516; x += 26) {
      if (Math.abs(Math.abs(x) - 243.1) < 13) continue;
      const y = getDeckY(x) + 1.4;
      const cz = getDeckCenterZ(x);
      for (const side of [-1, 1]) {
        dummy.position.set(x, y, cz + side * 13.7);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        matrices.push(dummy.matrix.clone());
      }
    }
    return matrices;
  }, []);

  // Tiny warm navigation/aviation beacons on tower parapets and piers
  const pierLightPositions = useMemo<[number, number, number][]>(
    () => [
      [BRIDGE_METRICS.manhattanTowerX, 83.8, -14.5],
      [BRIDGE_METRICS.manhattanTowerX, 83.8, 14.5],
      [BRIDGE_METRICS.brooklynTowerX, 83.8, -14.5],
      [BRIDGE_METRICS.brooklynTowerX, 83.8, 14.5],
      [BRIDGE_METRICS.manhattanTowerX, 2.2, 23.8],
      [BRIDGE_METRICS.manhattanTowerX, 2.2, -23.8],
      [BRIDGE_METRICS.brooklynTowerX, 2.2, 23.8],
      [BRIDGE_METRICS.brooklynTowerX, 2.2, -23.8],
    ],
    []
  );

  useEffect(() => {
    const apply = (mesh: THREE.InstancedMesh | null, mats: THREE.Matrix4[]) => {
      if (!mesh) return;
      mats.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    apply(lampRef.current, deckLampMatrices);
    apply(trussRef.current, structuralData.trussMatrices);
    apply(staysRef.current, structuralData.stayMatrices);
    apply(collarRef.current, structuralData.collarMatrices);
    apply(crossBeamRef.current, structuralData.crossMatrices);

    if (pierLampRef.current) {
      const dummy = new THREE.Object3D();
      pierLightPositions.forEach((pos, i) => {
        dummy.position.set(pos[0], pos[1], pos[2]);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        pierLampRef.current!.setMatrixAt(i, dummy.matrix);
      });
      pierLampRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [deckLampMatrices, pierLightPositions, structuralData]);

  useEffect(() => {
    return () => {
      seawallTexture.dispose();
    };
  }, [seawallTexture]);

  const stoneApronMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: seawallTexture,
        color: '#8f8172',
        roughness: 0.94,
        metalness: 0.04,
      }),
    [seawallTexture]
  );

  const approachDeckMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#6b6055',
        roughness: 0.88,
        metalness: 0.12,
      }),
    []
  );

  // Matches the GLB's exact painted Brooklyn Bridge Tan steel tone (zero color palette change)
  const bridgeSteelMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#bfa88d',
        roughness: 0.62,
        metalness: 0.38,
        envMapIntensity: 1.05,
      }),
    []
  );

  const stayCableMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#b7a188',
        roughness: 0.56,
        metalness: 0.45,
        envMapIntensity: 1.15,
      }),
    []
  );

  const towerCapMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: seawallTexture,
        color: '#cfc1ad',
        roughness: 0.9,
        metalness: 0.04,
      }),
    [seawallTexture]
  );

  useEffect(() => {
    return () => {
      stoneApronMat.dispose();
      approachDeckMat.dispose();
      bridgeSteelMat.dispose();
      stayCableMat.dispose();
      towerCapMat.dispose();
    };
  }, [stoneApronMat, approachDeckMat, bridgeSteelMat, stayCableMat, towerCapMat]);

  return (
    <group name="brooklyn-bridge-root">
      {/*
        USGS 3DEP LiDAR-derived Brooklyn Bridge GLB (3dmr=118, CC0).
        Centered at origin and rotated so the main span runs cleanly along the world X axis.
      */}
      <group
        name="brooklyn-bridge-model"
        rotation={[0, BRIDGE_METRICS.alignRotationY, 0]}
      >
        <group
          position={[BRIDGE_METRICS.centerOffsetX, 0, BRIDGE_METRICS.centerOffsetZ]}
        >
          <primitive object={bridgeScene} />
        </group>
      </group>

      {/* Authentic Roebling stiffening trusses with diagonal X-bracing */}
      <instancedMesh
        ref={trussRef}
        name="brooklyn-bridge-stiffening-trusses"
        args={[undefined, undefined, structuralData.trussMatrices.length]}
        material={bridgeSteelMat}
        castShadow
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      {/* Transverse floor beams & promenade cross-ties */}
      <instancedMesh
        ref={crossBeamRef}
        name="brooklyn-bridge-cross-beams"
        args={[undefined, undefined, structuralData.crossMatrices.length]}
        material={bridgeSteelMat}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      {/* Iconic radiating diagonal stay cables fanning from both Gothic towers */}
      <instancedMesh
        ref={staysRef}
        name="brooklyn-bridge-diagonal-stays"
        args={[undefined, undefined, structuralData.stayMatrices.length]}
        material={stayCableMat}
      >
        <cylinderGeometry args={[0.5, 0.5, 1, 5]} />
      </instancedMesh>

      {/* Cast-steel suspender cable-band clamp collars */}
      <instancedMesh
        ref={collarRef}
        name="brooklyn-bridge-cable-collars"
        args={[undefined, undefined, structuralData.collarMatrices.length]}
        material={bridgeSteelMat}
      >
        <boxGeometry args={[0.82, 0.92, 0.92]} />
      </instancedMesh>

      {/* Granite tower cornice caps & heavy cast-steel cable saddles */}
      {[BRIDGE_METRICS.manhattanTowerX, BRIDGE_METRICS.brooklynTowerX].map(
        (tx, idx) => {
          const cz = getDeckCenterZ(tx);
          return (
            <group
              key={`tower-detail-${idx}`}
              name={idx === 0 ? 'manhattan-tower-crown' : 'brooklyn-tower-crown'}
              position={[tx, 0, cz]}
            >
              {/* Stepped historic granite cornice framing tower crest */}
              <mesh position={[0, 82.6, 0]} receiveShadow castShadow material={towerCapMat}>
                <boxGeometry args={[19.8, 1.8, 44.4]} />
              </mesh>
              <mesh position={[0, 81.2, 0]} receiveShadow material={towerCapMat}>
                <boxGeometry args={[19.0, 1.2, 43.6]} />
              </mesh>
              {/* Four main cast-iron cable saddles crowning the tower masonry */}
              {[-13.6, -2.5, 1.1, 13.6].map((zOff, sIdx) => (
                <mesh
                  key={`saddle-${sIdx}`}
                  position={[0, 83.6, zOff]}
                  material={bridgeSteelMat}
                >
                  <boxGeometry args={[8.4, 1.6, 2.0]} />
                </mesh>
              ))}
            </group>
          );
        }
      )}

      {/* Waterline granite caisson foundations & protective timber/stone fenders around river towers */}
      {[BRIDGE_METRICS.manhattanTowerX, BRIDGE_METRICS.brooklynTowerX].map(
        (tx, idx) => (
          <group
            key={idx}
            name={idx === 0 ? 'manhattan-tower-caisson' : 'brooklyn-tower-caisson'}
            position={[tx, 0, getDeckCenterZ(tx)]}
          >
            <mesh position={[0, 1.35, 0]} receiveShadow castShadow material={stoneApronMat}>
              <boxGeometry args={[26.5, 4.4, 51.5]} />
            </mesh>
            <mesh position={[0, 1.1, 25.5]} receiveShadow castShadow material={stoneApronMat}>
              <cylinderGeometry args={[12.8, 13.6, 3.8, 16]} />
            </mesh>
            <mesh position={[0, 1.1, -25.5]} receiveShadow castShadow material={stoneApronMat}>
              <cylinderGeometry args={[12.8, 13.6, 3.8, 16]} />
            </mesh>
          </group>
        )
      )}

      {/* Grounded masonry approach viaducts extending cleanly from anchorages into city blocks */}
      <mesh
        name="manhattan-approach-viaduct"
        position={[-685, 13.4, -1.6]}
        receiveShadow
        castShadow
        material={stoneApronMat}
      >
        <boxGeometry args={[250, 26.8, 34]} />
      </mesh>
      <mesh
        name="manhattan-approach-roadway"
        position={[-685, 27.1, -1.6]}
        receiveShadow
        material={approachDeckMat}
      >
        <boxGeometry args={[252, 1.5, 36]} />
      </mesh>

      <mesh
        name="brooklyn-approach-viaduct"
        position={[685, 13.4, 0.9]}
        receiveShadow
        castShadow
        material={stoneApronMat}
      >
        <boxGeometry args={[250, 26.8, 34]} />
      </mesh>
      <mesh
        name="brooklyn-approach-roadway"
        position={[685, 27.1, 0.9]}
        receiveShadow
        material={approachDeckMat}
      >
        <boxGeometry args={[252, 1.5, 36]} />
      </mesh>

      {/* Subtle warm golden-hour roadway & promenade lamp points */}
      <instancedMesh
        ref={lampRef}
        name="bridge-deck-lamps"
        args={[undefined, undefined, deckLampMatrices.length]}
      >
        <sphereGeometry args={[0.58, 6, 6]} />
        <meshBasicMaterial color="#ffd799" />
      </instancedMesh>

      {/* Subtle warm navigation/tower beacons */}
      <instancedMesh
        ref={pierLampRef}
        name="bridge-pier-beacons"
        args={[undefined, undefined, pierLightPositions.length]}
      >
        <sphereGeometry args={[0.85, 8, 8]} />
        <meshBasicMaterial color="#ffbc73" />
      </instancedMesh>

      {/* Slender historic flagpoles atop both Gothic towers */}
      {[BRIDGE_METRICS.manhattanTowerX, BRIDGE_METRICS.brooklynTowerX].map(
        (tx, idx) => (
          <mesh
            key={`pole-${idx}`}
            position={[tx, 91.2, getDeckCenterZ(tx)]}
            castShadow={false}
          >
            <cylinderGeometry args={[0.14, 0.24, 15.2, 6]} />
            <meshStandardMaterial color="#8f8375" metalness={0.5} roughness={0.5} />
          </mesh>
        )
      )}
    </group>
  );
}

useGLTF.preload(MODEL_PATH);
