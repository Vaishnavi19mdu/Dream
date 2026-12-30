import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BRIDGE_METRICS, SUN_DIRECTION } from '../../utils/sceneConstants';

const RIVER_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldPos;
  varying float vWaveHeight;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    // Gentle long-period river swell for organic surface motion without ocean exaggeration
    float swell = sin(worldPos.x * 0.013 + uTime * 0.55) * 0.14
                + cos(worldPos.z * 0.017 - uTime * 0.44) * 0.12
                + sin((worldPos.x * 0.65 - worldPos.z * 0.76) * 0.025 + uTime * 0.72) * 0.06;
    worldPos.y += swell;
    vWaveHeight = swell;
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const RIVER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform float uTowerX;

  varying vec3 vWorldPos;
  varying float vWaveHeight;

  // Smooth C2 quintic value noise (zero cell-edge creases, zero parallel stripes from rooftops)
  float hash21(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float qnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    // Quintic curve keeps derivatives C2-continuous across noise cells
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(
      mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  // Rotated multi-octave FBM heightfield sampled via central differences for organic river ripples
  float waveHeightField(vec2 p, float t) {
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    float h = 0.0;

    // Gentle wind-driven swells (stretched slightly along river cross-axis for realism)
    vec2 q = vec2(p.x * 0.036, p.y * 0.058);
    h += qnoise(q + vec2(t * 0.14, -t * 0.09)) * 0.42;

    q = rot * q * 2.08 + vec2(13.7, 7.1);
    h += qnoise(q + vec2(-t * 0.22, t * 0.16)) * 0.28;

    q = rot * q * 2.15 + vec2(3.3, 19.4);
    h += qnoise(q + vec2(t * 0.30, t * 0.24)) * 0.16;

    q = rot * q * 2.22 + vec2(27.2, 5.8);
    h += qnoise(q + vec2(-t * 0.42, -t * 0.28)) * 0.09;

    q = rot * q * 2.10 + vec2(9.1, 31.6);
    h += qnoise(q + vec2(t * 0.56, -t * 0.38)) * 0.05;

    return h;
  }

  vec3 computeWaveNormal(vec2 p, float t, float strength) {
    float eps = 1.6;
    float hL = waveHeightField(p - vec2(eps, 0.0), t);
    float hR = waveHeightField(p + vec2(eps, 0.0), t);
    float hD = waveHeightField(p - vec2(0.0, eps), t);
    float hU = waveHeightField(p + vec2(0.0, eps), t);

    // Keep maximum slope realistic and calm so grazing reflections never invert
    float dx = clamp((hR - hL) * strength, -0.26, 0.26);
    float dz = clamp((hU - hD) * strength, -0.26, 0.26);
    return normalize(vec3(-dx, 1.0, -dz));
  }

  // Deep moody golden-hour sky reflection (linear RGB — cool twilight steel-blue dominant,
  // warm amber tightly focused toward the setting sun azimuth so river stays recognizably blue)
  vec3 sampleSkyReflection(vec3 refl) {
    float up = clamp(refl.y, 0.0, 1.0);
    vec3 lowCol  = vec3(0.055, 0.115, 0.205);
    vec3 midCol  = vec3(0.025, 0.068, 0.145);
    vec3 highCol = vec3(0.012, 0.036, 0.095);
    vec3 col = mix(lowCol, midCol, smoothstep(0.0, 0.24, up));
    col = mix(col, highCol, smoothstep(0.20, 0.70, up));

    vec3 sunD = normalize(uSunDir);
    vec3 rHoriz = normalize(vec3(refl.x, max(refl.y, 0.0), refl.z));
    float sunAlign = max(dot(rHoriz, sunD), 0.0);
    float nearHorizon = exp(-up * 5.2);
    col += vec3(0.42, 0.26, 0.16) * pow(sunAlign, 10.0) * (0.28 + 0.72 * nearHorizon);
    col += vec3(0.56, 0.40, 0.24) * pow(sunAlign, 30.0) * 0.42;
    return col;
  }

  // Analytic perspective reflection of the Brooklyn Bridge (world Y-up, span along X at Z=0).
  // Uses a gently perturbed vertical normal so waves slice & shimmer the silhouette horizontally
  // without spraying concentric deck/cable rings onto foreground wave crests.
  float sampleBridgeReflectionMask(vec3 origin, vec3 baseReflDir, vec2 waveNxz) {
    vec3 rd = normalize(baseReflDir + vec3(waveNxz.x * 0.055, 0.0, waveNxz.y * 0.022));
    if (abs(rd.z) < 0.015 || origin.z * rd.z >= 0.0) return 0.0;

    float t = -origin.z / rd.z;
    if (t <= 0.0 || t > 2400.0) return 0.0;

    vec3 hit = origin + rd * t;
    if (hit.y < 0.0 || hit.y > 90.0 || abs(hit.x) > 565.0) return 0.0;

    float mask = 0.0;
    float ax = abs(hit.x);

    // 1. Parabolic roadway deck & lower truss silhouette (measured LiDAR camber)
    float deckY;
    if (ax <= uTowerX) {
      float nt = ax / uTowerX;
      deckY = 42.1 - nt * nt * 4.55;
    } else {
      float st = (ax - uTowerX) / (562.65 - uTowerX);
      deckY = 37.55 - st * 10.6;
    }
    float deckHit = 1.0 - smoothstep(2.4, 6.2, abs(hit.y - deckY));
    mask = max(mask, deckHit * 0.85);

    // 2. Twin Gothic stone towers with subtle pointed-arch cutouts
    float dxTower = abs(ax - uTowerX);
    if (dxTower < 15.5 && hit.y <= 84.5) {
      float towerSolid = 1.0 - smoothstep(9.0, 13.5, dxTower);
      towerSolid *= 1.0 - smoothstep(80.5, 84.5, hit.y);

      float archH = smoothstep(42.0, 48.0, hit.y) * (1.0 - smoothstep(69.0, 74.0, hit.y));
      float archW = 1.0 - smoothstep(3.0, 6.0, dxTower);
      float archOpen = archH * archW * 0.72;
      mask = max(mask, towerSolid * (1.0 - archOpen) * 0.92);
    }

    // 3. Main catenary suspension cables & side-span drape
    float cableY;
    if (ax <= uTowerX) {
      float nt = ax / uTowerX;
      cableY = 50.8 + nt * nt * 32.2;
    } else {
      float st = (ax - uTowerX) / (544.6 - uTowerX);
      cableY = 83.0 - st * 51.5;
    }
    float cableHit = 1.0 - smoothstep(1.1, 3.6, abs(hit.y - cableY));
    mask = max(mask, cableHit * 0.52);

    float fade = 1.0 - smoothstep(480.0, 2000.0, t);
    return clamp(mask * fade, 0.0, 0.92);
  }

  // Subtle dark reflected mass of the Lower Manhattan skyline along the western edge
  float sampleSkylineReflectionMask(vec3 origin, vec3 baseReflDir, vec2 waveNxz) {
    vec3 rd = normalize(baseReflDir + vec3(waveNxz.x * 0.035, 0.0, waveNxz.y * 0.045));
    if (rd.x >= -0.02 || origin.x <= -435.0) return 0.0;
    float t = (-445.0 - origin.x) / rd.x;
    if (t <= 0.0 || t > 2200.0) return 0.0;
    vec3 hit = origin + rd * t;
    if (hit.y < 0.0 || hit.y > 240.0) return 0.0;
    float skylineProfile = 65.0
                         + 82.0 * abs(sin(hit.z * 0.0085 + 0.6))
                         + 58.0 * abs(cos(hit.z * 0.019 - 0.3));
    float mask = 1.0 - smoothstep(skylineProfile * 0.72, skylineProfile * 1.12, hit.y);
    float fade = 1.0 - smoothstep(420.0, 1900.0, t);
    return clamp(mask * fade, 0.0, 0.72);
  }

  void main() {
    vec3 viewVec = cameraPosition - vWorldPos;
    float dist = length(viewVec);
    vec3 V = viewVec / max(dist, 0.0001);

    // Keep subtle ripples alive across elevated Manhattan rooftop distances
    float rippleFade = mix(0.55, 1.0, 1.0 - smoothstep(1000.0, 3600.0, dist));
    vec3 N = computeWaveNormal(vWorldPos.xz, uTime, 1.35 * rippleFade);
    vec3 Nspec = normalize(mix(vec3(0.0, 1.0, 0.0), N, 1.0));
    vec3 Nrefl = normalize(mix(vec3(0.0, 1.0, 0.0), N, 0.65));

    // Calm Fresnel so deep Atlantic blue/navy stays dominant (>80%) from all elevations
    float NdotV = max(dot(Nrefl, V), 0.0);
    float fresnel = mix(0.10, 0.50, pow(1.0 - NdotV, 3.2));

    // Rich deep navy / Atlantic blue / subtle teal undertones (calibrated directly in linear RGB)
    vec3 deepNavy    = vec3(0.006, 0.022, 0.056);
    vec3 atlantic    = vec3(0.012, 0.052, 0.118);
    vec3 mutedTeal   = vec3(0.015, 0.082, 0.115);
    vec3 crestTurq   = vec3(0.026, 0.132, 0.165);

    float macroA = qnoise(vWorldPos.xz * 0.0038 + vec2(uTime * 0.010, -uTime * 0.007));
    float macroB = qnoise(vWorldPos.xz * 0.0115 + vec2(-uTime * 0.014, uTime * 0.009));
    float waveMask = smoothstep(-0.22, 0.24, vWaveHeight + dot(N.xz, vec2(0.45, 0.55)) * 0.72);

    vec3 waterBody = mix(deepNavy, atlantic, smoothstep(0.15, 0.85, macroA * 0.70 + waveMask * 0.38));
    waterBody = mix(waterBody, mutedTeal, smoothstep(0.28, 0.88, macroB * 0.65 + waveMask * 0.42) * 0.58);

    // Subtle darker water along Manhattan & Brooklyn seawalls
    float shoreDist = min(abs(vWorldPos.x + 435.0), abs(vWorldPos.x - 435.0));
    float shoreShade = smoothstep(0.0, 56.0, shoreDist);
    waterBody *= 0.72 + 0.28 * shoreShade;

    // Subtle crest shading so ripples read cleanly at both pier level and rooftop altitudes
    float facet = clamp(dot(Nspec, normalize(vec3(-0.32, 0.90, 0.35))), 0.0, 1.0);
    waterBody *= 0.68 + 0.62 * facet;

    // Controlled deep turquoise translucency along backlit wave ridges (no icy white wash!)
    vec3 L = normalize(uSunDir);
    float sss = pow(max(dot(V, normalize(-L + Nspec * 0.55)), 0.0), 3.6) * waveMask;
    waterBody += crestTurq * sss * 0.55;

    // Cool sky/ambient reflection blended with deep blue water body
    vec3 Rflat = reflect(-V, vec3(0.0, 1.0, 0.0));
    vec3 R = reflect(-V, Nrefl);
    vec3 skyRefl = sampleSkyReflection(R);

    vec3 color = mix(waterBody, skyRefl, fresnel);

    // Wave-broken analytic reflection of the Brooklyn Bridge (uses calm Rflat + horizontal wobble)
    float bridgeRefl = sampleBridgeReflectionMask(vWorldPos, Rflat, N.xz);
    vec3 bridgeReflColor = vec3(0.008, 0.022, 0.052);
    color = mix(color, bridgeReflColor, bridgeRefl * 0.76);

    // Subtle skyline reflection & delicate amber window shimmer near the Manhattan shore
    float skylineRefl = sampleSkylineReflectionMask(vWorldPos, Rflat, N.xz);
    color = mix(color, vec3(0.009, 0.024, 0.058), skylineRefl * 0.52);
    float winGlint = pow(max(sin(vWorldPos.z * 0.22 + N.x * 8.0), 0.0), 12.0)
                   * smoothstep(0.45, 0.85, qnoise(vWorldPos.xz * 0.08 + vec2(0.0, uTime * 0.9)));
    color += vec3(0.65, 0.38, 0.14) * skylineRefl * winGlint * 0.22;

    // Soft ambient shadow directly underneath the deck and river caissons
    float underDeck = (1.0 - smoothstep(10.0, 58.0, abs(vWorldPos.z)))
                    * (1.0 - smoothstep(430.0, 540.0, abs(vWorldPos.x)));
    float towerM = exp(-dot(vWorldPos.xz - vec2(-uTowerX, 0.0), vWorldPos.xz - vec2(-uTowerX, 0.0)) / 1800.0);
    float towerB = exp(-dot(vWorldPos.xz - vec2(uTowerX, 0.0), vWorldPos.xz - vec2(uTowerX, 0.0)) / 1800.0);
    float bridgeOcc = clamp(underDeck * 0.36 + (towerM + towerB) * 0.52, 0.0, 0.65);
    color *= 1.0 - bridgeOcc * 0.55;

    // Subtle soft rose-gold sunset shimmer riding the rippling crests (never overly amber)
    vec3 H = normalize(L + V);
    float sunGlow    = pow(max(dot(Nspec, H), 0.0), 46.0) * 0.30;
    float sunSparkle = pow(max(dot(Nspec, H), 0.0), 230.0) * 1.55;
    float sunVis = 1.0 - bridgeRefl * 0.78;
    vec3 goldTint = mix(vec3(0.78, 0.52, 0.38), vec3(0.98, 0.82, 0.64), clamp(sunSparkle * 0.55, 0.0, 1.0));
    color += goldTint * (sunGlow + sunSparkle) * sunVis;

    // Subtle cool sky glint along sharp wave ridges away from the sun path
    vec3 fillH = normalize(normalize(vec3(0.25, 0.72, 0.65)) + V);
    color += vec3(0.032, 0.088, 0.155) * pow(max(dot(Nspec, fillH), 0.0), 36.0) * 0.45;

    // Subtle organic warm ambient bounce hugging closely underneath the bridge deck (no barcode stripes)
    float bridgeGlowBand = exp(-pow(vWorldPos.z, 2.0) / 1600.0)
                         * (1.0 - smoothstep(380.0, 460.0, abs(vWorldPos.x)));
    float organicShimmer = smoothstep(0.45, 0.90, qnoise(vec2(vWorldPos.x * 0.055 + N.x * 3.0, vWorldPos.z * 0.12 + uTime * 0.85)));
    color += vec3(0.65, 0.36, 0.12) * bridgeGlowBand * organicShimmer * 0.08 * (1.0 - bridgeOcc * 0.5);

    // Distant dusk-navy horizon haze so foreground/mid-river stays rich deep blue
    float fogFactor = 1.0 - exp(-pow(dist * 0.00021, 2.0));
    vec3 horizonHaze = vec3(0.068, 0.115, 0.195);
    color = mix(color, horizonHaze, clamp(fogFactor * 0.72, 0.0, 0.78));

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function River() {
  const matRef = useRef<THREE.ShaderMaterial | null>(null);

  const riverMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: SUN_DIRECTION.clone() },
        uTowerX: { value: Math.abs(BRIDGE_METRICS.manhattanTowerX) },
      },
      vertexShader: RIVER_VERTEX_SHADER,
      fragmentShader: RIVER_FRAGMENT_SHADER,
      fog: false,
      toneMapped: true,
    });
  }, []);

  useEffect(() => {
    matRef.current = riverMaterial;
    return () => {
      riverMaterial.dispose();
    };
  }, [riverMaterial]);

  useFrame((_, delta) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value += Math.min(delta, 0.05);
    }
  });

  return (
    <mesh
      name="east-river"
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0, 0]}
      material={riverMaterial}
      receiveShadow={false}
    >
      {/* Circular harbor expanse eliminates harsh rectangular outer water edges from elevated towers */}
      <circleGeometry args={[5800, 96]} />
    </mesh>
  );
}
