import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  createCityGridTexture,
  createCrosswalkTexture,
  createFacadeTextureSet,
  createStoneTexture,
} from '../../utils/textures';
import {
  buildCityData,
  ColoredInstance,
  getBrooklynShoreX,
  getManhattanShoreX,
  getNorthHorizonZ,
  getSouthHorizonZ,
  HERO_TOWERS,
  HORIZON_TOP_Y,
  LAND_TOP_Y,
} from './CityDistrict';
import { NycLandmarks } from './NycLandmarks';
import { BrooklynLandmarks } from './BrooklynLandmarks';
import { WaterfrontDetails } from './WaterfrontDetails';
import {
  createDeciduousCanopyGeometry,
  createShrubClusterGeometry,
} from './vegetationGeo';

/** Organic landmass extruded strictly so its exact top surface lies at y = LAND_TOP_Y. */
function buildShorelineGeometry(side: 'manhattan' | 'brooklyn'): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const zMin = -5400;
  const zMax = 5400;
  const samples = 112;
  const sign = side === 'manhattan' ? -1 : 1;

  // Sweep along the actual East River shoreline, then flare naturally out along a huge curved arc
  // instead of a straight rectangular outer slab wall
  for (let i = 0; i <= samples; i++) {
    const z = zMin + (i / samples) * (zMax - zMin);
    const x = side === 'manhattan' ? getManhattanShoreX(z) : getBrooklynShoreX(z);
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  }
  // Curved outer continental horizon perimeter out to ~5600 m (never visible as a rectangle from any tower)
  const arcSteps = 28;
  for (let i = 0; i <= arcSteps; i++) {
    const a = -Math.PI * 0.48 + (i / arcSteps) * (Math.PI * 0.96);
    const r = 5600 + Math.sin(a * 3.1) * 180;
    const ax = sign * (Math.max(480, Math.cos(a) * r));
    const az = Math.sin(a) * r; // sweeps cleanly from -5400 back up to +5400 with zero self-intersection
    shape.lineTo(ax, az);
  }
  shape.closePath();

  const bevelT = 0.8;
  const depth = 8.0;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelT,
    bevelSize: 3.0,
    bevelSegments: 3,
    curveSegments: 16,
  });

  geo.rotateX(-Math.PI / 2);
  geo.translate(0, LAND_TOP_Y - (depth + bevelT), 0);

  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) * 0.0046, pos.getZ(i) * 0.0046);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function buildWaterfrontRibbon(
  side: 'manhattan' | 'brooklyn',
  zStart: number,
  zEnd: number,
  innerOffset: number,
  width: number,
  thickness: number,
  baseY: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const steps = 48;
  const shoreFn = side === 'manhattan' ? getManhattanShoreX : getBrooklynShoreX;
  const dir = side === 'manhattan' ? -1 : 1;

  for (let i = 0; i <= steps; i++) {
    const z = zStart + (i / steps) * (zEnd - zStart);
    const x = shoreFn(z) + dir * innerOffset;
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  }
  for (let i = steps; i >= 0; i--) {
    const z = zStart + (i / steps) * (zEnd - zStart);
    const x = shoreFn(z) + dir * (innerOffset + width);
    shape.lineTo(x, -z);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, baseY, 0);

  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) * 0.012, pos.getZ(i) * 0.012);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function buildRiprapRibbon(side: 'manhattan' | 'brooklyn'): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const zMin = -2800;
  const zMax = 2800;
  const steps = 80;
  const shoreFn = side === 'manhattan' ? getManhattanShoreX : getBrooklynShoreX;
  const dir = side === 'manhattan' ? 1 : -1;

  for (let i = 0; i <= steps; i++) {
    const z = zMin + (i / steps) * (zMax - zMin);
    const x = shoreFn(z) - dir * 3.5;
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  }
  for (let i = steps; i >= 0; i--) {
    const z = zMin + (i / steps) * (zMax - zMin);
    const x = shoreFn(z) + dir * 9.5;
    shape.lineTo(x, -z);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.6,
    bevelEnabled: true,
    bevelThickness: 0.45,
    bevelSize: 2.2,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.75, 0);
  geo.computeVertexNormals();
  return geo;
}

function buildHorizonGeometry(
  curveFn: (x: number) => number,
  farSign: 1 | -1
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const steps = 72;
  const halfSpan = 5600;

  for (let i = 0; i <= steps; i++) {
    const x = -halfSpan + (i / steps) * (halfSpan * 2);
    if (i === 0) shape.moveTo(x, -curveFn(x));
    else shape.lineTo(x, -curveFn(x));
  }
  // Curved outer boundary blending seamlessly into the distant haze ring
  const arcSteps = 28;
  for (let i = 0; i <= arcSteps; i++) {
    const t = i / arcSteps;
    const x = halfSpan - t * halfSpan * 2;
    const dome = Math.sqrt(Math.max(0.0, 1 - Math.pow(x / (halfSpan + 220), 2)));
    shape.lineTo(x, farSign * (3200 + dome * 2800));
  }
  shape.closePath();

  const bevelT = 0.8;
  const depth = 7.6;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelT,
    bevelSize: 2.8,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, HORIZON_TOP_Y - (depth + bevelT), 0);

  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) * 0.004, pos.getZ(i) * 0.004);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function Skyline() {
  const refs = {
    glass: useRef<THREE.InstancedMesh | null>(null),
    chamferGlass: useRef<THREE.InstancedMesh | null>(null),
    artDeco: useRef<THREE.InstancedMesh | null>(null),
    res: useRef<THREE.InstancedMesh | null>(null),
    brick: useRef<THREE.InstancedMesh | null>(null),
    setback: useRef<THREE.InstancedMesh | null>(null),
    octCrown: useRef<THREE.InstancedMesh | null>(null),
    pyramidCrown: useRef<THREE.InstancedMesh | null>(null),
    cornice: useRef<THREE.InstancedMesh | null>(null),
    ledge: useRef<THREE.InstancedMesh | null>(null),
    pilaster: useRef<THREE.InstancedMesh | null>(null),
    entrance: useRef<THREE.InstancedMesh | null>(null),
    balcony: useRef<THREE.InstancedMesh | null>(null),
    fireEscape: useRef<THREE.InstancedMesh | null>(null),
    acUnit: useRef<THREE.InstancedMesh | null>(null),
    parapet: useRef<THREE.InstancedMesh | null>(null),
    hvac: useRef<THREE.InstancedMesh | null>(null),
    duct: useRef<THREE.InstancedMesh | null>(null),
    pipeRun: useRef<THREE.InstancedMesh | null>(null),
    bulkhead: useRef<THREE.InstancedMesh | null>(null),
    chimney: useRef<THREE.InstancedMesh | null>(null),
    skylight: useRef<THREE.InstancedMesh | null>(null),
    terraceGrass: useRef<THREE.InstancedMesh | null>(null),
    railing: useRef<THREE.InstancedMesh | null>(null),
    satDish: useRef<THREE.InstancedMesh | null>(null),
    tankDrum: useRef<THREE.InstancedMesh | null>(null),
    tankCap: useRef<THREE.InstancedMesh | null>(null),
    tankLeg: useRef<THREE.InstancedMesh | null>(null),
    spire: useRef<THREE.InstancedMesh | null>(null),
    sidewalkBlock: useRef<THREE.InstancedMesh | null>(null),
    crosswalk: useRef<THREE.InstancedMesh | null>(null),
    pocketPark: useRef<THREE.InstancedMesh | null>(null),
    treePit: useRef<THREE.InstancedMesh | null>(null),
    trees: useRef<THREE.InstancedMesh | null>(null),
    shrubs: useRef<THREE.InstancedMesh | null>(null),
    carBody: useRef<THREE.InstancedMesh | null>(null),
    carTop: useRef<THREE.InstancedMesh | null>(null),
    streetLampPost: useRef<THREE.InstancedMesh | null>(null),
    shoreLamp: useRef<THREE.InstancedMesh | null>(null),
  };

  const glassTex = useMemo(() => createFacadeTextureSet('glass', 101), []);
  const artDecoTex = useMemo(() => createFacadeTextureSet('artdeco', 202), []);
  const resTex = useMemo(() => createFacadeTextureSet('residential', 303), []);
  const warehouseTex = useMemo(() => createFacadeTextureSet('warehouse', 404), []);
  const cityGridTex = useMemo(() => createCityGridTexture(505), []);
  const crosswalkTex = useMemo(() => createCrosswalkTexture(), []);
  const seawallTex = useMemo(() => {
    const tex = createStoneTexture(606);
    tex.repeat.set(3.0, 0.6);
    return tex;
  }, []);

  const manhattanGeo = useMemo(() => buildShorelineGeometry('manhattan'), []);
  const brooklynGeo = useMemo(() => buildShorelineGeometry('brooklyn'), []);
  const northHorizonGeo = useMemo(() => buildHorizonGeometry(getNorthHorizonZ, 1), []);
  const southHorizonGeo = useMemo(() => buildHorizonGeometry(getSouthHorizonZ, -1), []);

  const manhattanWalkGeo = useMemo(
    () => buildWaterfrontRibbon('manhattan', -1600, 1400, 14, 6, 0.25, LAND_TOP_Y),
    []
  );
  const brooklynWalkGeo = useMemo(
    () => buildWaterfrontRibbon('brooklyn', -1500, 1400, 14, 6, 0.25, LAND_TOP_Y),
    []
  );
  const manhattanParkGeo = useMemo(
    () => buildWaterfrontRibbon('manhattan', -1450, 1250, 19, 20, 0.42, LAND_TOP_Y),
    []
  );
  const brooklynParkGeo = useMemo(
    () => buildWaterfrontRibbon('brooklyn', -1350, 1300, 30, 18, 0.42, LAND_TOP_Y),
    []
  );
  const manhattanRiprapGeo = useMemo(() => buildRiprapRibbon('manhattan'), []);
  const brooklynRiprapGeo = useMemo(() => buildRiprapRibbon('brooklyn'), []);

  const materials = useMemo(() => {
    return {
      glass: new THREE.MeshStandardMaterial({
        map: glassTex.albedo,
        bumpMap: glassTex.bump,
        bumpScale: 0.46,
        emissive: new THREE.Color('#f0e4ce'),
        emissiveMap: glassTex.emissive,
        emissiveIntensity: 0.56,
        roughnessMap: glassTex.roughness,
        roughness: 0.34,
        metalness: 0.62,
        envMapIntensity: 1.5,
      }),
      artdeco: new THREE.MeshStandardMaterial({
        map: artDecoTex.albedo,
        bumpMap: artDecoTex.bump,
        bumpScale: 0.72,
        emissive: new THREE.Color('#ecd8bc'),
        emissiveMap: artDecoTex.emissive,
        emissiveIntensity: 0.46,
        roughnessMap: artDecoTex.roughness,
        roughness: 0.74,
        metalness: 0.1,
        envMapIntensity: 0.96,
      }),
      residential: new THREE.MeshStandardMaterial({
        map: resTex.albedo,
        bumpMap: resTex.bump,
        bumpScale: 0.68,
        emissive: new THREE.Color('#e8d2b8'),
        emissiveMap: resTex.emissive,
        emissiveIntensity: 0.42,
        roughnessMap: resTex.roughness,
        roughness: 0.82,
        metalness: 0.08,
        envMapIntensity: 0.8,
      }),
      brick: new THREE.MeshStandardMaterial({
        map: warehouseTex.albedo,
        bumpMap: warehouseTex.bump,
        bumpScale: 0.78,
        emissive: new THREE.Color('#e6cca8'),
        emissiveMap: warehouseTex.emissive,
        emissiveIntensity: 0.38,
        roughnessMap: warehouseTex.roughness,
        roughness: 0.88,
        metalness: 0.05,
        envMapIntensity: 0.74,
      }),
      crownMetal: new THREE.MeshStandardMaterial({
        color: '#93a0ae',
        roughness: 0.32,
        metalness: 0.76,
        envMapIntensity: 1.42,
      }),
      darkSteel: new THREE.MeshStandardMaterial({
        color: '#2c3138',
        roughness: 0.54,
        metalness: 0.72,
      }),
      parapet: new THREE.MeshStandardMaterial({
        color: '#525862',
        roughness: 0.88,
        metalness: 0.12,
      }),
      copingStone: new THREE.MeshStandardMaterial({
        color: '#a29b92',
        roughness: 0.84,
        metalness: 0.06,
      }),
      sidewalkConcrete: new THREE.MeshStandardMaterial({
        color: '#b4b5b8',
        roughness: 0.92,
        metalness: 0.04,
      }),
      carBodyMat: new THREE.MeshStandardMaterial({
        color: '#c8ccd2',
        roughness: 0.42,
        metalness: 0.56,
        envMapIntensity: 1.15,
      }),
      carGlassMat: new THREE.MeshStandardMaterial({
        color: '#2d3b49',
        roughness: 0.25,
        metalness: 0.72,
      }),
      treePitMat: new THREE.MeshStandardMaterial({
        color: '#342b24',
        roughness: 0.98,
        metalness: 0.0,
      }),
      dishMat: new THREE.MeshStandardMaterial({
        color: '#b9bec4',
        roughness: 0.58,
        metalness: 0.42,
      }),
      crosswalkMat: new THREE.MeshStandardMaterial({
        map: crosswalkTex,
        transparent: true,
        opacity: 0.92,
        roughness: 0.94,
        metalness: 0.0,
        depthWrite: false,
      }),
      hvacMat: new THREE.MeshStandardMaterial({
        color: '#747d89',
        roughness: 0.68,
        metalness: 0.38,
      }),
      ductMat: new THREE.MeshStandardMaterial({
        color: '#98a2ad',
        roughness: 0.42,
        metalness: 0.72,
      }),
      chimneyMat: new THREE.MeshStandardMaterial({
        color: '#6b4d42',
        roughness: 0.9,
        metalness: 0.06,
      }),
      skylightMat: new THREE.MeshStandardMaterial({
        color: '#88a4b8',
        roughness: 0.24,
        metalness: 0.68,
        envMapIntensity: 1.35,
      }),
      woodTankMat: new THREE.MeshStandardMaterial({
        color: '#7d5f49',
        roughness: 0.9,
        metalness: 0.04,
      }),
      podiumMat: new THREE.MeshStandardMaterial({
        color: '#747274',
        roughness: 0.84,
        metalness: 0.1,
      }),
      cityTop: new THREE.MeshStandardMaterial({
        map: cityGridTex,
        color: '#b8bdc4',
        roughness: 0.95,
        metalness: 0.04,
        envMapIntensity: 0.66,
      }),
      seawallSide: new THREE.MeshStandardMaterial({
        map: seawallTex,
        color: '#8e8a84',
        roughness: 0.92,
        metalness: 0.04,
      }),
      esplanadeStone: new THREE.MeshStandardMaterial({
        map: seawallTex,
        color: '#9a948c',
        roughness: 0.9,
        metalness: 0.04,
      }),
      riprap: new THREE.MeshStandardMaterial({
        color: '#4c525b',
        roughness: 0.96,
        metalness: 0.02,
      }),
      parkGrass: new THREE.MeshStandardMaterial({
        color: '#3f5340',
        roughness: 0.96,
        metalness: 0.0,
      }),
      foliage: new THREE.MeshStandardMaterial({
        color: '#324834',
        roughness: 0.94,
        metalness: 0.0,
      }),
      shoreLampMat: new THREE.MeshBasicMaterial({
        color: '#f5dfc0',
      }),
    };
  }, [glassTex, artDecoTex, resTex, warehouseTex, cityGridTex, crosswalkTex, seawallTex]);

  const cityData = useMemo(() => buildCityData(), []);
  const canopyGeo = useMemo(() => createDeciduousCanopyGeometry(), []);
  const shrubGeo = useMemo(() => createShrubClusterGeometry(), []);

  useEffect(() => {
    return () => {
      canopyGeo.dispose();
      shrubGeo.dispose();
    };
  }, [canopyGeo, shrubGeo]);

  useEffect(() => {
    const applyMatrices = (mesh: THREE.InstancedMesh | null, mats: THREE.Matrix4[]) => {
      if (!mesh || mats.length === 0) return;
      mats.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    const applyColored = (mesh: THREE.InstancedMesh | null, items: ColoredInstance[]) => {
      if (!mesh || items.length === 0) return;
      items.forEach((item, i) => {
        mesh.setMatrixAt(i, item.matrix);
        mesh.setColorAt(i, item.color);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    };

    applyColored(refs.glass.current, cityData.glassList);
    applyColored(refs.chamferGlass.current, cityData.chamferGlassList);
    applyColored(refs.artDeco.current, cityData.artDecoList);
    applyColored(refs.res.current, cityData.resList);
    applyColored(refs.brick.current, cityData.brickList);
    applyColored(refs.setback.current, cityData.setbackList);
    applyColored(refs.octCrown.current, cityData.octCrowns);
    applyColored(refs.pyramidCrown.current, cityData.pyramidCrowns);

    applyMatrices(refs.cornice.current, cityData.corniceMatrices);
    applyMatrices(refs.ledge.current, cityData.ledgeMatrices);
    applyMatrices(refs.pilaster.current, cityData.pilasterMatrices);
    applyMatrices(refs.entrance.current, cityData.entranceMatrices);
    applyMatrices(refs.balcony.current, cityData.balconyMatrices);
    applyMatrices(refs.fireEscape.current, cityData.fireEscapeMatrices);
    applyMatrices(refs.acUnit.current, cityData.acUnitMatrices);
    applyMatrices(refs.parapet.current, cityData.parapetMatrices);
    applyMatrices(refs.hvac.current, cityData.hvacMatrices);
    applyMatrices(refs.duct.current, cityData.ductMatrices);
    applyMatrices(refs.pipeRun.current, cityData.pipeRunMatrices);
    applyMatrices(refs.bulkhead.current, cityData.bulkheadMatrices);
    applyMatrices(refs.chimney.current, cityData.chimneyMatrices);
    applyMatrices(refs.skylight.current, cityData.skylightMatrices);
    applyMatrices(refs.terraceGrass.current, cityData.terraceGrassMatrices);
    applyMatrices(refs.railing.current, cityData.railingMatrices);
    applyMatrices(refs.satDish.current, cityData.satelliteDishMatrices);
    applyMatrices(refs.tankDrum.current, cityData.waterTankDrumMatrices);
    applyMatrices(refs.tankCap.current, cityData.waterTankCapMatrices);
    applyMatrices(refs.tankLeg.current, cityData.waterTankLegMatrices);
    applyMatrices(refs.spire.current, cityData.spireMatrices);
    applyColored(refs.sidewalkBlock.current, cityData.sidewalkBlocks);
    applyMatrices(refs.crosswalk.current, cityData.crosswalkMatrices);
    applyMatrices(refs.pocketPark.current, cityData.pocketParkMatrices);
    applyMatrices(refs.treePit.current, cityData.treePitMatrices);
    applyMatrices(refs.trees.current, cityData.treeMatrices);
    applyMatrices(refs.shrubs.current, cityData.shrubMatrices);
    applyColored(refs.carBody.current, cityData.carBodyList);
    applyMatrices(refs.carTop.current, cityData.carTopMatrices);
    applyMatrices(refs.streetLampPost.current, cityData.streetLampPostMatrices);
    applyMatrices(refs.shoreLamp.current, cityData.shoreLampMatrices);
  }, [cityData]);

  useEffect(() => {
    return () => {
      glassTex.dispose();
      artDecoTex.dispose();
      resTex.dispose();
      warehouseTex.dispose();
      cityGridTex.dispose();
      crosswalkTex.dispose();
      seawallTex.dispose();
      manhattanGeo.dispose();
      brooklynGeo.dispose();
      northHorizonGeo.dispose();
      southHorizonGeo.dispose();
      manhattanWalkGeo.dispose();
      brooklynWalkGeo.dispose();
      manhattanParkGeo.dispose();
      brooklynParkGeo.dispose();
      manhattanRiprapGeo.dispose();
      brooklynRiprapGeo.dispose();
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [
    glassTex,
    artDecoTex,
    resTex,
    warehouseTex,
    cityGridTex,
    crosswalkTex,
    seawallTex,
    manhattanGeo,
    brooklynGeo,
    northHorizonGeo,
    southHorizonGeo,
    manhattanWalkGeo,
    brooklynWalkGeo,
    manhattanParkGeo,
    brooklynParkGeo,
    manhattanRiprapGeo,
    brooklynRiprapGeo,
    materials,
  ]);

  const groundMaterials = useMemo(
    () => [materials.cityTop, materials.seawallSide],
    [materials.cityTop, materials.seawallSide]
  );
  const chamferGlassMaterials = useMemo(
    () => [materials.glass, materials.podiumMat, materials.podiumMat],
    [materials.glass, materials.podiumMat]
  );

  return (
    <group name="skyline-root">
      {/* Real CC0 USGS 3DEP LiDAR Manhattan landmarks (One WTC, Empire State, Chrysler) */}
      <Suspense fallback={null}>
        <NycLandmarks />
      </Suspense>

      {/* Continuous organic landmasses (exact top face y = LAND_TOP_Y = 4.0 m) */}
      <mesh name="manhattan-shoreline" geometry={manhattanGeo} material={groundMaterials} receiveShadow />
      <mesh name="brooklyn-shoreline" geometry={brooklynGeo} material={groundMaterials} receiveShadow />
      <mesh name="north-horizon-shoreline" geometry={northHorizonGeo} material={groundMaterials} receiveShadow />
      <mesh name="south-horizon-shoreline" geometry={southHorizonGeo} material={groundMaterials} receiveShadow />

      {/* Sloped granite riprap seawall footing */}
      <mesh name="manhattan-riprap" geometry={manhattanRiprapGeo} material={materials.riprap} />
      <mesh name="brooklyn-riprap" geometry={brooklynRiprapGeo} material={materials.riprap} />

      {/* Stone esplanade walkways & waterfront greenways sitting cleanly above LAND_TOP_Y */}
      <mesh name="manhattan-esplanade-walkway" geometry={manhattanWalkGeo} material={materials.esplanadeStone} receiveShadow />
      <mesh name="brooklyn-esplanade-walkway" geometry={brooklynWalkGeo} material={materials.esplanadeStone} receiveShadow />
      <mesh name="manhattan-esplanade-greenway" geometry={manhattanParkGeo} material={materials.parkGrass} receiveShadow />
      <mesh name="brooklyn-bridge-park-greenway" geometry={brooklynParkGeo} material={materials.parkGrass} receiveShadow />

      {/* Real 3D raised concrete city blocks, pedestrian crosswalks, pocket parks, tree pits, parked cars & street lamps */}
      <instancedMesh
        ref={refs.sidewalkBlock}
        name="city-sidewalk-blocks"
        args={[undefined, undefined, cityData.sidewalkBlocks.length]}
        material={materials.sidewalkConcrete}
        receiveShadow
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh
        ref={refs.crosswalk}
        name="city-crosswalks"
        args={[undefined, undefined, cityData.crosswalkMatrices.length]}
        material={materials.crosswalkMat}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh
        ref={refs.pocketPark}
        name="city-pocket-parks"
        args={[undefined, undefined, cityData.pocketParkMatrices.length]}
        material={materials.parkGrass}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh
        ref={refs.treePit}
        name="city-tree-pits"
        args={[undefined, undefined, cityData.treePitMatrices.length]}
        material={materials.treePitMat}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh
        ref={refs.carBody}
        name="city-parked-cars"
        args={[undefined, undefined, cityData.carBodyList.length]}
        material={materials.carBodyMat}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh
        ref={refs.carTop}
        name="city-parked-car-cabins"
        args={[undefined, undefined, cityData.carTopMatrices.length]}
        material={materials.carGlassMat}
      >
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh
        ref={refs.streetLampPost}
        name="city-street-lamp-posts"
        args={[undefined, undefined, cityData.streetLampPostMatrices.length]}
        material={materials.darkSteel}
      >
        <cylinderGeometry args={[0.45, 0.55, 1, 5]} />
      </instancedMesh>

      {/* Modest working waterfront: timber/concrete piers, bollards, brick sheds & moored boats */}
      <WaterfrontDetails
        getManhattanShoreX={getManhattanShoreX}
        getBrooklynShoreX={getBrooklynShoreX}
      />

      {/* Recognisable historic & industrial Brooklyn landmarks */}
      <BrooklynLandmarks />

      {/* Hand-composed Lower Manhattan & Downtown Brooklyn landmark towers */}
      <group name="hero-landmark-towers">
        {HERO_TOWERS.map((t, idx) => {
          const mat =
            t.style === 'glass'
              ? materials.glass
              : t.style === 'artdeco'
                ? materials.artdeco
                : t.style === 'warehouse'
                  ? materials.brick
                  : materials.residential;
          const isSelectableRoof =
            (t.x === -670 && t.z === -135) || (t.x === -520 && t.z === 210);
          return (
            <group key={`hero-${idx}`} position={[t.x, 0, t.z]} rotation={[0, t.rotY ?? 0, 0]}>
              <mesh position={[0, t.h * 0.5, 0]} material={mat} castShadow receiveShadow>
                <boxGeometry args={[t.w, t.h, t.d]} />
              </mesh>
              {t.wing === 'side' && (
                <mesh position={[t.w * 0.44, t.h * 0.36, 0]} material={mat} castShadow receiveShadow>
                  <boxGeometry args={[t.w * 0.42, t.h * 0.72, t.d * 0.76]} />
                </mesh>
              )}
              {t.wing === 'front' && (
                <mesh position={[0, t.h * 0.32, t.d * 0.36]} material={mat} castShadow receiveShadow>
                  <boxGeometry args={[t.w * 0.72, t.h * 0.64, t.d * 0.38]} />
                </mesh>
              )}
              <mesh position={[t.w * 0.5, t.h * 0.5, t.d * 0.5]} material={materials.podiumMat}>
                <boxGeometry args={[2.0, t.h, 2.0]} />
              </mesh>
              <mesh position={[-t.w * 0.5, t.h * 0.5, t.d * 0.5]} material={materials.podiumMat}>
                <boxGeometry args={[2.0, t.h, 2.0]} />
              </mesh>
              <mesh position={[t.w * 0.5, t.h * 0.5, -t.d * 0.5]} material={materials.podiumMat}>
                <boxGeometry args={[2.0, t.h, 2.0]} />
              </mesh>
              <mesh position={[-t.w * 0.5, t.h * 0.5, -t.d * 0.5]} material={materials.podiumMat}>
                <boxGeometry args={[2.0, t.h, 2.0]} />
              </mesh>

              {t.crown === 'sloped' && (
                <mesh position={[0, t.h + 14, 0]} rotation={[0, Math.PI / 4, 0]} material={materials.crownMetal}>
                  <cylinderGeometry args={[t.w * 0.14, t.w * 0.58, 28, 4]} />
                </mesh>
              )}
              {t.crown === 'tapered' && (
                <>
                  <mesh position={[0, t.h + 20, 0]} material={mat}>
                    <cylinderGeometry args={[t.w * 0.28, t.w * 0.48, 40, 8]} />
                  </mesh>
                  <mesh position={[0, t.h + 44, 0]} material={materials.crownMetal}>
                    <cylinderGeometry args={[2.8, t.w * 0.22, 10, 8]} />
                  </mesh>
                  <mesh position={[0, t.h + 72, 0]} material={materials.crownMetal}>
                    <cylinderGeometry args={[0.45, 1.3, 52, 6]} />
                  </mesh>
                </>
              )}
              {t.crown === 'setback' && (
                <>
                  <mesh position={[0, t.h + 18, 0]} material={mat}>
                    <boxGeometry args={[t.w * 0.72, 36, t.d * 0.72]} />
                  </mesh>
                  <mesh position={[0, t.h + 44, 0]} material={mat}>
                    <boxGeometry args={[t.w * 0.44, 18, t.d * 0.44]} />
                  </mesh>
                  <mesh position={[0, t.h + 62, 0]} material={materials.crownMetal}>
                    <cylinderGeometry args={[0.35, 0.9, 24, 6]} />
                  </mesh>
                </>
              )}
              {t.crown === 'pyramid' && (
                <>
                  <mesh position={[0, t.h + 14, 0]} material={mat}>
                    <boxGeometry args={[t.w * 0.74, 28, t.d * 0.74]} />
                  </mesh>
                  <mesh position={[0, t.h + 40, 0]} rotation={[0, Math.PI / 4, 0]} material={materials.crownMetal}>
                    <coneGeometry args={[t.w * 0.44, 30, 4]} />
                  </mesh>
                  <mesh position={[0, t.h + 64, 0]} material={materials.crownMetal}>
                    <cylinderGeometry args={[0.3, 0.7, 24, 6]} />
                  </mesh>
                </>
              )}
              {t.crown === 'flat' && (
                <>
                  <mesh position={[0, t.h + 5, 0]} material={materials.crownMetal}>
                    <boxGeometry args={[t.w * 0.92, 10, t.d * 0.92]} />
                  </mesh>
                  {!isSelectableRoof && (
                    <>
                      <mesh position={[t.w * 0.16, t.h + 12.2, -t.d * 0.1]} material={materials.hvacMat}>
                        <boxGeometry args={[t.w * 0.28, 4.4, t.d * 0.24]} />
                      </mesh>
                      <mesh position={[-t.w * 0.18, t.h + 11.4, t.d * 0.16]} material={materials.ductMat}>
                        <boxGeometry args={[t.w * 0.24, 1.4, 2.2]} />
                      </mesh>
                      <mesh position={[-t.w * 0.22, t.h + 11.0, -t.d * 0.2]} material={materials.darkSteel}>
                        <boxGeometry args={[t.w * 0.18, 2.4, t.d * 0.16]} />
                      </mesh>
                      <mesh position={[t.w * 0.24, t.h + 12.0, t.d * 0.22]} material={materials.dishMat} rotation={[0.45, 0.8, 0]}>
                        <cylinderGeometry args={[1.4, 0.25, 0.55, 10]} />
                      </mesh>
                    </>
                  )}
                </>
              )}

              {isSelectableRoof && (() => {
                const deckW = t.crown === 'setback' ? t.w * 0.44 : t.w * 0.94;
                const deckD = t.crown === 'setback' ? t.d * 0.44 : t.d * 0.94;
                const baseY = t.crown === 'setback' ? t.h + 53 : t.h + 10;
                const railH = 1.65;
                const railThick = 0.7;
                return (
                  <group
                    name={t.x === -670 ? 'rooftop-deck-8-spruce' : 'rooftop-deck-55-water'}
                    position={[0, baseY, 0]}
                  >
                    <mesh position={[0, 0.5, 0]} material={materials.podiumMat} receiveShadow>
                      <boxGeometry args={[deckW, 1.0, deckD]} />
                    </mesh>
                    <mesh position={[0, 1.06, 0]} material={materials.copingStone} receiveShadow>
                      <boxGeometry args={[deckW * 0.86, 0.14, deckD * 0.86]} />
                    </mesh>
                    <mesh position={[0, 1.0 + railH * 0.5, deckD * 0.5 - railThick * 0.5]} material={materials.crownMetal}>
                      <boxGeometry args={[deckW, railH, railThick]} />
                    </mesh>
                    <mesh position={[0, 1.0 + railH * 0.5, -deckD * 0.5 + railThick * 0.5]} material={materials.crownMetal}>
                      <boxGeometry args={[deckW, railH, railThick]} />
                    </mesh>
                    <mesh position={[deckW * 0.5 - railThick * 0.5, 1.0 + railH * 0.5, 0]} material={materials.crownMetal}>
                      <boxGeometry args={[railThick, railH, deckD - railThick * 2]} />
                    </mesh>
                    <mesh position={[-deckW * 0.5 + railThick * 0.5, 1.0 + railH * 0.5, 0]} material={materials.crownMetal}>
                      <boxGeometry args={[railThick, railH, deckD - railThick * 2]} />
                    </mesh>
                    <mesh position={[-deckW * 0.24, 2.75, -deckD * 0.18]} material={materials.parapet}>
                      <boxGeometry args={[deckW * 0.28, 3.4, deckD * 0.26]} />
                    </mesh>
                    <mesh position={[-deckW * 0.22, 1.9, deckD * 0.18]} material={materials.hvacMat}>
                      <boxGeometry args={[deckW * 0.18, 1.8, deckD * 0.18]} />
                    </mesh>
                    <mesh position={[0, 1.24, 0]}>
                      <cylinderGeometry args={[2.1, 2.1, 0.24, 20]} />
                      <meshStandardMaterial
                        color="#d4b47c"
                        emissive="#c9a66b"
                        emissiveIntensity={0.42}
                        roughness={0.35}
                        metalness={0.72}
                      />
                    </mesh>
                  </group>
                );
              })()}
            </group>
          );
        })}
      </group>

      {/* Building archetypes */}
      <instancedMesh ref={refs.glass} name="city-glass-towers" args={[undefined, undefined, cityData.glassList.length]} material={materials.glass}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.chamferGlass} name="city-octagonal-glass-towers" args={[undefined, undefined, cityData.chamferGlassList.length]} material={chamferGlassMaterials}>
        <cylinderGeometry args={[0.48, 0.52, 1, 8]} />
      </instancedMesh>
      <instancedMesh ref={refs.artDeco} name="city-artdeco-towers" args={[undefined, undefined, cityData.artDecoList.length]} material={materials.artdeco}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.res} name="city-residential-buildings" args={[undefined, undefined, cityData.resList.length]} material={materials.residential}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.brick} name="city-brick-warehouses" args={[undefined, undefined, cityData.brickList.length]} material={materials.brick}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      {/* Upper setbacks & crowns */}
      <instancedMesh ref={refs.setback} name="city-building-setbacks" args={[undefined, undefined, cityData.setbackList.length]} material={materials.artdeco}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.octCrown} name="city-octagonal-crowns" args={[undefined, undefined, cityData.octCrowns.length]} material={materials.crownMetal}>
        <cylinderGeometry args={[0.36, 0.5, 1, 8]} />
      </instancedMesh>
      <instancedMesh ref={refs.pyramidCrown} name="city-pyramidal-crowns" args={[undefined, undefined, cityData.pyramidCrowns.length]} material={materials.crownMetal}>
        <coneGeometry args={[0.7, 1, 4]} />
      </instancedMesh>

      {/* Selective 3D facade attachments: cornices, belt ledges, balconies, fire escapes & AC units */}
      <instancedMesh ref={refs.cornice} name="city-cornices" args={[undefined, undefined, cityData.corniceMatrices.length]} material={materials.copingStone}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.ledge} name="city-belt-ledges" args={[undefined, undefined, cityData.ledgeMatrices.length]} material={materials.podiumMat}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.pilaster} name="city-facade-pilasters" args={[undefined, undefined, cityData.pilasterMatrices.length]} material={materials.podiumMat}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.entrance} name="city-building-entrances" args={[undefined, undefined, cityData.entranceMatrices.length]} material={materials.darkSteel}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.balcony} name="city-balconies" args={[undefined, undefined, cityData.balconyMatrices.length]} material={materials.copingStone}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.fireEscape} name="city-fire-escapes" args={[undefined, undefined, cityData.fireEscapeMatrices.length]} material={materials.darkSteel}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.acUnit} name="city-ac-units" args={[undefined, undefined, cityData.acUnitMatrices.length]} material={materials.hvacMat}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>

      {/* Individualized New York rooftop equipment */}
      <instancedMesh ref={refs.parapet} name="city-roof-parapets" args={[undefined, undefined, cityData.parapetMatrices.length]} material={materials.parapet}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.hvac} name="city-rooftop-hvac" args={[undefined, undefined, cityData.hvacMatrices.length]} material={materials.hvacMat}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.duct} name="city-rooftop-ducts" args={[undefined, undefined, cityData.ductMatrices.length]} material={materials.ductMat}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.pipeRun} name="city-rooftop-pipes" args={[undefined, undefined, cityData.pipeRunMatrices.length]} material={materials.ductMat}>
        <cylinderGeometry args={[0.5, 0.5, 1, 6]} />
      </instancedMesh>
      <instancedMesh ref={refs.railing} name="city-rooftop-railings" args={[undefined, undefined, cityData.railingMatrices.length]} material={materials.darkSteel}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.satDish} name="city-rooftop-satellite-dishes" args={[undefined, undefined, cityData.satelliteDishMatrices.length]} material={materials.dishMat}>
        <cylinderGeometry args={[1.35, 0.25, 0.55, 10]} />
      </instancedMesh>
      <instancedMesh ref={refs.bulkhead} name="city-rooftop-bulkheads" args={[undefined, undefined, cityData.bulkheadMatrices.length]} material={materials.chimneyMat}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.chimney} name="city-rooftop-chimneys" args={[undefined, undefined, cityData.chimneyMatrices.length]} material={materials.chimneyMat}>
        <cylinderGeometry args={[0.6, 0.72, 1, 6]} />
      </instancedMesh>
      <instancedMesh ref={refs.skylight} name="city-rooftop-skylights" args={[undefined, undefined, cityData.skylightMatrices.length]} material={materials.skylightMat}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.terraceGrass} name="city-rooftop-terraces" args={[undefined, undefined, cityData.terraceGrassMatrices.length]} material={materials.parkGrass}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.tankDrum} name="city-water-tank-drums" args={[undefined, undefined, cityData.waterTankDrumMatrices.length]} material={materials.woodTankMat}>
        <cylinderGeometry args={[2.1, 2.1, 4.6, 10]} />
      </instancedMesh>
      <instancedMesh ref={refs.tankCap} name="city-water-tank-caps" args={[undefined, undefined, cityData.waterTankCapMatrices.length]} material={materials.darkSteel}>
        <coneGeometry args={[2.35, 2.0, 10]} />
      </instancedMesh>
      <instancedMesh ref={refs.tankLeg} name="city-water-tank-legs" args={[undefined, undefined, cityData.waterTankLegMatrices.length]} material={materials.darkSteel}>
        <boxGeometry args={[1, 1, 1]} />
      </instancedMesh>
      <instancedMesh ref={refs.spire} name="city-rooftop-spires" args={[undefined, undefined, cityData.spireMatrices.length]} material={materials.crownMetal}>
        <cylinderGeometry args={[0.18, 0.68, 1, 5]} />
      </instancedMesh>

      {/* Waterfront & street greenery + promenade lamps (organic multi-lobe deciduous canopies & shrubs) */}
      <instancedMesh
        ref={refs.trees}
        name="city-trees"
        args={[canopyGeo, materials.foliage, cityData.treeMatrices.length]}
      />
      <instancedMesh
        ref={refs.shrubs}
        name="city-shrubs"
        args={[shrubGeo, materials.parkGrass, cityData.shrubMatrices.length]}
      />
      <instancedMesh ref={refs.shoreLamp} name="shoreline-esplanade-lamps" args={[undefined, undefined, cityData.shoreLampMatrices.length]} material={materials.shoreLampMat}>
        <sphereGeometry args={[0.7, 6, 6]} />
      </instancedMesh>
    </group>
  );
}
