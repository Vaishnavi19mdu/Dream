import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { getBrooklynShoreX, LAND_TOP_Y } from './CityDistrict';
import {
  createDeciduousCanopyGeometry,
  createShrubClusterGeometry,
} from './vegetationGeo';

/**
 * Recognisable Brooklyn architectural landmarks integrated cleanly into Brooklyn's
 * existing waterfront & urban fabric (distinct from Manhattan's taller skyline).
 * Uses restrained proportions, grounded foundations at y = LAND_TOP_Y, and shared PBR
 * materials harmonised with the existing DREAM sunset palette.
 */
export function BrooklynLandmarks() {
  const mats = useMemo(() => {
    return {
      redBrick: new THREE.MeshStandardMaterial({
        color: '#8f4c3d',
        roughness: 0.9,
        metalness: 0.05,
      }),
      darkBrick: new THREE.MeshStandardMaterial({
        color: '#5f3d36',
        roughness: 0.88,
        metalness: 0.06,
      }),
      fieldStone: new THREE.MeshStandardMaterial({
        color: '#7d7870',
        roughness: 0.94,
        metalness: 0.03,
      }),
      paleConcrete: new THREE.MeshStandardMaterial({
        color: '#b4afa7',
        roughness: 0.88,
        metalness: 0.04,
      }),
      castStone: new THREE.MeshStandardMaterial({
        color: '#cfc4b2',
        roughness: 0.86,
        metalness: 0.05,
      }),
      slateRoof: new THREE.MeshStandardMaterial({
        color: '#3f464e',
        roughness: 0.82,
        metalness: 0.14,
      }),
      cedarRoof: new THREE.MeshStandardMaterial({
        color: '#6e5847',
        roughness: 0.9,
        metalness: 0.04,
      }),
      copperTrim: new THREE.MeshStandardMaterial({
        color: '#5e766e',
        roughness: 0.56,
        metalness: 0.52,
      }),
      industrialWindow: new THREE.MeshStandardMaterial({
        color: '#2d3b49',
        emissive: '#d89b62',
        emissiveIntensity: 0.16,
        roughness: 0.28,
        metalness: 0.68,
      }),
      glassCrown: new THREE.MeshStandardMaterial({
        color: '#7c96aa',
        emissive: '#a87d5e',
        emissiveIntensity: 0.1,
        roughness: 0.24,
        metalness: 0.72,
      }),
      darkSteel: new THREE.MeshStandardMaterial({
        color: '#2d333a',
        roughness: 0.54,
        metalness: 0.68,
      }),
      parkLawn: new THREE.MeshStandardMaterial({
        color: '#3f563b',
        roughness: 0.96,
        metalness: 0.0,
      }),
      parkPath: new THREE.MeshStandardMaterial({
        color: '#aba49a',
        roughness: 0.92,
        metalness: 0.03,
      }),
      playgroundPad: new THREE.MeshStandardMaterial({
        color: '#736559',
        roughness: 0.94,
        metalness: 0.02,
      }),
      woodWarm: new THREE.MeshStandardMaterial({
        color: '#825f46',
        roughness: 0.82,
        metalness: 0.06,
      }),
      slideYellow: new THREE.MeshStandardMaterial({
        color: '#c89b52',
        roughness: 0.45,
        metalness: 0.25,
      }),
      treeLeaf: new THREE.MeshStandardMaterial({
        color: '#46613a',
        roughness: 0.94,
        metalness: 0.0,
      }),
      treeLeafAlt: new THREE.MeshStandardMaterial({
        color: '#5a6b3f',
        roughness: 0.94,
        metalness: 0.0,
      }),
      shrubLeaf: new THREE.MeshStandardMaterial({
        color: '#354f32',
        roughness: 0.95,
        metalness: 0.0,
      }),
      grassTuft: new THREE.MeshStandardMaterial({
        color: '#5e6f44',
        roughness: 0.95,
        metalness: 0.0,
      }),
    };
  }, []);

  const { canopyGeo, shrubGeo } = useMemo(
    () => ({
      canopyGeo: createDeciduousCanopyGeometry(),
      shrubGeo: createShrubClusterGeometry(),
    }),
    []
  );

  useEffect(() => {
    return () => {
      canopyGeo.dispose();
      shrubGeo.dispose();
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [mats, canopyGeo, shrubGeo]);

  // Grounded coordinates hugging Brooklyn's real organic shoreline & neighborhood blocks
  const dominoX = getBrooklynShoreX(-260) + 48;
  const armyTermX = getBrooklynShoreX(510) + 58;
  const navyYardX = getBrooklynShoreX(-460) + 128;

  return (
    <group name="brooklyn-architectural-landmarks">
      {/* 1. Domino Sugar Refinery — iconic waterfront brick complex + monitor roof + tall brick smokestack */}
      <group name="landmark-domino-sugar" position={[dominoX, LAND_TOP_Y, -260]}>
        <mesh position={[0, 18, 0]} material={mats.redBrick} castShadow receiveShadow>
          <boxGeometry args={[48, 36, 86]} />
        </mesh>
        {/* Pitched monitor roof & industrial dormer ridge */}
        <mesh position={[0, 39.5, 0]} material={mats.slateRoof} castShadow>
          <boxGeometry args={[28, 7, 74]} />
        </mesh>
        <mesh position={[0, 44.2, 0]} material={mats.darkSteel}>
          <boxGeometry args={[20, 2.4, 68]} />
        </mesh>
        {/* Deep cornice band & arched industrial window rhythm */}
        <mesh position={[0, 36.2, 0]} material={mats.castStone}>
          <boxGeometry args={[50.5, 2.2, 88.5]} />
        </mesh>
        {/* Recessed brick pilasters & window mullions giving real facade relief from 8 Spruce Terrace */}
        {[-30, -15, 0, 15, 30].map((wz, i) => (
          <group key={`dom-win-${i}`}>
            <mesh position={[-24.2, 20, wz]} material={mats.industrialWindow}>
              <boxGeometry args={[0.9, 24, 9.5]} />
            </mesh>
            <mesh position={[-24.75, 20, wz]} material={mats.darkSteel}>
              <boxGeometry args={[0.35, 24.4, 0.55]} />
            </mesh>
            <mesh position={[-24.75, 20, wz]} material={mats.darkSteel}>
              <boxGeometry args={[0.35, 0.55, 9.8]} />
            </mesh>
            <mesh position={[-24.55, 32.6, wz]} material={mats.castStone}>
              <boxGeometry args={[1.1, 1.3, 10.6]} />
            </mesh>
          </group>
        ))}
        {/* Adjacent brick pan-house wing */}
        <mesh position={[28, 12, -16]} material={mats.darkBrick} castShadow>
          <boxGeometry args={[28, 24, 46]} />
        </mesh>
        {/* Iconic tall tapering cylindrical red-brick chimney stack */}
        <mesh position={[32, 35, -36]} material={mats.redBrick} castShadow>
          <cylinderGeometry args={[2.2, 3.6, 70, 12]} />
        </mesh>
        <mesh position={[32, 70.6, -36]} material={mats.castStone}>
          <cylinderGeometry args={[2.7, 2.4, 2.2, 12]} />
        </mesh>
      </group>

      {/* 2. Brooklyn Army Terminal Building B — monumental pale concrete waterfront grid warehouse */}
      <group name="landmark-army-terminal" position={[armyTermX, LAND_TOP_Y, 510]}>
        <mesh position={[0, 19, 0]} material={mats.paleConcrete} castShadow receiveShadow>
          <boxGeometry args={[52, 38, 112]} />
        </mesh>
        {/* Structural horizontal floor slab shadow ledges */}
        {[8, 16, 24, 32].map((ly, i) => (
          <mesh key={`bat-ledge-${i}`} position={[-0.6, ly, 0]} material={mats.castStone}>
            <boxGeometry args={[53.2, 1.1, 113.5]} />
          </mesh>
        ))}
        {/* Recessed dark industrial window ribbons along waterfront face */}
        {[-42, -21, 0, 21, 42].map((wz, i) => (
          <mesh key={`bat-win-${i}`} position={[-26.2, 20, wz]} material={mats.industrialWindow}>
            <boxGeometry args={[1.0, 28, 14]} />
          </mesh>
        ))}
        {/* Deep concrete parapet crown & twin rooftop elevator bulkheads */}
        <mesh position={[0, 39.2, 0]} material={mats.castStone}>
          <boxGeometry args={[54, 2.8, 114]} />
        </mesh>
        <mesh position={[0, 43.2, -30]} material={mats.paleConcrete}>
          <boxGeometry args={[22, 6, 18]} />
        </mesh>
        <mesh position={[0, 43.2, 30]} material={mats.paleConcrete}>
          <boxGeometry args={[22, 6, 18]} />
        </mesh>
      </group>

      {/* 3. Brooklyn Navy Yard Building 92 — historic dark brick base + crisp modern glass rooftop crown */}
      <group name="landmark-navy-yard-92" position={[navyYardX, LAND_TOP_Y, -460]}>
        <mesh position={[0, 11, 0]} material={mats.darkBrick} castShadow receiveShadow>
          <boxGeometry args={[36, 22, 42]} />
        </mesh>
        <mesh position={[0, 22.6, 0]} material={mats.castStone}>
          <boxGeometry args={[38.2, 1.6, 44.2]} />
        </mesh>
        {/* Adaptive-reuse crisp glass addition floating cleanly atop brick cornice */}
        <mesh position={[4, 28.5, 0]} material={mats.glassCrown} castShadow>
          <boxGeometry args={[26, 10.5, 34]} />
        </mesh>
        <mesh position={[4, 34.2, 0]} material={mats.darkSteel}>
          <boxGeometry args={[27.2, 1.1, 35.2]} />
        </mesh>
      </group>

      {/* 4. The Old Stone House — compact Dutch Colonial fieldstone walls + steep slate gable roof */}
      <group name="landmark-old-stone-house" position={[615, LAND_TOP_Y, 175]}>
        <mesh position={[0, 6.2, 0]} material={mats.fieldStone} castShadow receiveShadow>
          <boxGeometry args={[18, 12.4, 24]} />
        </mesh>
        <mesh position={[0, 15.6, 0]} rotation={[0, Math.PI / 4, 0]} material={mats.slateRoof} castShadow>
          <coneGeometry args={[15.5, 7.6, 4]} />
        </mesh>
        {/* Twin historic stone end chimneys */}
        <mesh position={[0, 17.6, -10.5]} material={mats.fieldStone}>
          <boxGeometry args={[3.2, 6.2, 2.8]} />
        </mesh>
        <mesh position={[0, 17.6, 10.5]} material={mats.fieldStone}>
          <boxGeometry args={[3.2, 6.2, 2.8]} />
        </mesh>
      </group>

      {/* 5. The Wyckoff House — low historic Dutch Colonial flared-eave farmhouse */}
      <group name="landmark-wyckoff-house" position={[745, LAND_TOP_Y, 315]}>
        <mesh position={[0, 4.2, 0]} material={mats.castStone} castShadow receiveShadow>
          <boxGeometry args={[16, 8.4, 22]} />
        </mesh>
        <mesh position={[0, 10.6, 0]} rotation={[0, Math.PI / 4, 0]} material={mats.cedarRoof} castShadow>
          <coneGeometry args={[14.5, 5.2, 4]} />
        </mesh>
        <mesh position={[0, 12.8, 0]} material={mats.redBrick}>
          <boxGeometry args={[2.6, 4.2, 3.0]} />
        </mesh>
      </group>

      {/* 6. Public School 15 Annex — Romanesque Revival red brick + corner cupola tower */}
      <group name="landmark-ps15-annex" position={[655, LAND_TOP_Y, -110]}>
        <mesh position={[0, 13, 0]} material={mats.redBrick} castShadow receiveShadow>
          <boxGeometry args={[30, 26, 38]} />
        </mesh>
        <mesh position={[0, 26.8, 0]} material={mats.castStone}>
          <boxGeometry args={[31.8, 1.8, 39.8]} />
        </mesh>
        {/* Distinctive Romanesque corner bell tower + weathered copper cupola */}
        <mesh position={[-12, 21, 14]} material={mats.redBrick} castShadow>
          <boxGeometry args={[11, 42, 11]} />
        </mesh>
        <mesh position={[-12, 45.2, 14]} rotation={[0, Math.PI / 4, 0]} material={mats.copperTrim}>
          <coneGeometry args={[8.5, 8.2, 4]} />
        </mesh>
      </group>

      {/* 7. Coignet Stone Company Building — cream cast-stone corner Renaissance Revival pavilion */}
      <group name="landmark-coignet-stone" position={[595, LAND_TOP_Y, 345]}>
        <mesh position={[0, 11.5, 0]} material={mats.castStone} castShadow receiveShadow>
          <boxGeometry args={[24, 23, 28]} />
        </mesh>
        {/* Prominent projecting entablature cornice & slate mansard roof */}
        <mesh position={[0, 23.6, 0]} material={mats.paleConcrete}>
          <boxGeometry args={[26.4, 2.0, 30.4]} />
        </mesh>
        <mesh position={[0, 27.6, 0]} material={mats.slateRoof} castShadow>
          <boxGeometry args={[21.5, 6.2, 25.5]} />
        </mesh>
        {/* Corner pilasters framing classical bays */}
        {[-12.1, 12.1].map((px, i) => (
          <mesh key={`cog-pil-${i}`} position={[px, 11.5, 14.1]} material={mats.paleConcrete}>
            <boxGeometry args={[2.2, 23, 1.2]} />
          </mesh>
        ))}
      </group>

      {/* 8. Small Brooklyn Neighbourhood Park (nested naturally in urban block, visible from 8 Spruce Terrace) */}
      <group name="brooklyn-neighbourhood-park" position={[536, LAND_TOP_Y, 210]}>
        {/* Perimeter stone curb & manicured lawn */}
        <mesh position={[0, 0.25, 0]} material={mats.castStone} receiveShadow>
          <boxGeometry args={[46, 0.5, 50]} />
        </mesh>
        <mesh position={[0, 0.56, 0]} material={mats.parkLawn} receiveShadow>
          <boxGeometry args={[43.4, 0.16, 47.4]} />
        </mesh>

        {/* Crossed paved walking paths & small central seating plaza */}
        <mesh position={[0, 0.66, 0]} material={mats.parkPath} receiveShadow>
          <boxGeometry args={[43.2, 0.08, 4.4]} />
        </mesh>
        <mesh position={[0, 0.66, 0]} material={mats.parkPath} receiveShadow>
          <boxGeometry args={[4.4, 0.08, 47.2]} />
        </mesh>
        <mesh position={[0, 0.68, 0]} material={mats.parkPath} receiveShadow>
          <cylinderGeometry args={[6.4, 6.4, 0.09, 18]} />
        </mesh>

        {/* Modest corner playground pad with swings & compact slide */}
        <mesh position={[-11.5, 0.67, -12.5]} material={mats.playgroundPad} receiveShadow>
          <boxGeometry args={[15.5, 0.12, 16.5]} />
        </mesh>
        {/* Swing set (A-frame supports, top beam, 2 chains & wooden seats) */}
        <group position={[-13.0, 0.72, -14.8]}>
          <mesh position={[0, 2.85, 0]} material={mats.darkSteel}>
            <boxGeometry args={[5.4, 0.22, 0.22]} />
          </mesh>
          {[-2.55, 2.55].map((lx, i) => (
            <group key={`swing-leg-${i}`} position={[lx, 0, 0]}>
              <mesh position={[0, 1.45, -0.78]} rotation={[0.28, 0, 0]} material={mats.darkSteel}>
                <cylinderGeometry args={[0.1, 0.11, 3.05, 6]} />
              </mesh>
              <mesh position={[0, 1.45, 0.78]} rotation={[-0.28, 0, 0]} material={mats.darkSteel}>
                <cylinderGeometry args={[0.1, 0.11, 3.05, 6]} />
              </mesh>
            </group>
          ))}
          {[-0.95, 0.95].map((sx, i) => (
            <group key={`swing-seat-${i}`} position={[sx, 0, 0]}>
              <mesh position={[-0.28, 1.68, 0]} material={mats.darkSteel}>
                <cylinderGeometry args={[0.025, 0.025, 2.2, 5]} />
              </mesh>
              <mesh position={[0.28, 1.68, 0]} material={mats.darkSteel}>
                <cylinderGeometry args={[0.025, 0.025, 2.2, 5]} />
              </mesh>
              <mesh position={[0, 0.58, 0]} material={mats.woodWarm}>
                <boxGeometry args={[0.68, 0.09, 0.34]} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Compact children's slide (mini platform, stair rail & sloping chute) */}
        <group position={[-8.2, 0.72, -8.5]} rotation={[0, 0.65, 0]}>
          <mesh position={[0, 1.15, 0]} material={mats.woodWarm}>
            <boxGeometry args={[1.4, 0.18, 1.4]} />
          </mesh>
          {[-0.6, 0.6].map((px) =>
            [-0.6, 0.6].map((pz) => (
              <mesh key={`sp-${px}-${pz}`} position={[px, 0.6, pz]} material={mats.darkSteel}>
                <boxGeometry args={[0.12, 1.2, 0.12]} />
              </mesh>
            ))
          )}
          <mesh position={[0, 0.62, 1.55]} rotation={[0.58, 0, 0]} material={mats.slideYellow}>
            <boxGeometry args={[0.92, 0.12, 2.4]} />
          </mesh>
        </group>

        {/* Four neat wood & iron benches framing the central walking paths */}
        {[
          [-5.2, -3.4, Math.PI * 0.25],
          [5.2, -3.4, -Math.PI * 0.25],
          [-5.2, 3.4, Math.PI * 0.75],
          [5.2, 3.4, -Math.PI * 0.75],
        ].map(([bx, bz, rot], i) => (
          <group key={`bench-${i}`} position={[bx, 0.72, bz]} rotation={[0, rot, 0]}>
            <mesh position={[0, 0.44, 0]} material={mats.woodWarm}>
              <boxGeometry args={[2.1, 0.12, 0.56]} />
            </mesh>
            <mesh position={[0, 0.76, -0.22]} material={mats.woodWarm}>
              <boxGeometry args={[2.1, 0.34, 0.1]} />
            </mesh>
            <mesh position={[-0.82, 0.22, 0]} material={mats.darkSteel}>
              <boxGeometry args={[0.12, 0.44, 0.48]} />
            </mesh>
            <mesh position={[0.82, 0.22, 0]} material={mats.darkSteel}>
              <boxGeometry args={[0.12, 0.44, 0.48]} />
            </mesh>
          </group>
        ))}

        {/* Natural multi-lobe deciduous park trees & branching trunks */}
        {[
          [12.5, -13.5, 4.8, 0],
          [14.0, 12.2, 5.4, 1],
          [-12.8, 13.8, 4.5, 0],
          [10.2, 1.8, 3.9, 1],
          [-16.2, 3.5, 4.1, 0],
          [2.4, -15.8, 4.6, 1],
        ].map(([tx, tz, s, alt], i) => (
          <group key={`ptree-${i}`} position={[tx, 0.64, tz]}>
            <mesh position={[0, s * 0.42, 0]} material={mats.woodWarm}>
              <cylinderGeometry args={[0.24, 0.38, s * 0.84, 6]} />
            </mesh>
            <mesh
              position={[0, s * 0.92, 0]}
              geometry={canopyGeo}
              material={alt ? mats.treeLeafAlt : mats.treeLeaf}
              scale={[s * 0.72, s * 0.58, s * 0.72]}
              rotation={[0, i * 1.1, 0]}
            />
          </group>
        ))}

        {/* Trimmed shrubs & ornamental grass beds tucked neatly along lawns */}
        {[
          [8.8, -11.5, 1.8],
          [15.8, -8.2, 1.6],
          [9.5, 9.8, 2.0],
          [-9.5, 10.6, 1.7],
          [15.2, 6.2, 1.5],
          [-4.2, -16.8, 1.9],
        ].map(([sx, sz, s], i) => (
          <mesh
            key={`pshrub-${i}`}
            position={[sx, 0.95, sz]}
            geometry={shrubGeo}
            material={i % 2 === 0 ? mats.shrubLeaf : mats.grassTuft}
            scale={[s * 1.1, s * 0.72, s]}
            rotation={[0, i * 0.9, 0]}
          />
        ))}
      </group>
    </group>
  );
}
