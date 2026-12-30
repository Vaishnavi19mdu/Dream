import { useEffect, useMemo } from 'react';
import { Environment as DreiEnvironment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { SUN_DIRECTION, WORLD_COLORS } from '../../utils/sceneConstants';

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uSunDir;
  uniform vec3 uZenithColor;
  uniform vec3 uMidSkyColor;
  uniform vec3 uLowerSkyColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunCoreColor;
  uniform vec3 uSunGlowColor;

  varying vec3 vWorldDir;

  // Compact value noise for soft atmospheric cirrus & altocumulus bands
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.04 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = max(dir.y, -0.15);
    float up = clamp(dir.y, 0.0, 1.0);

    // Multi-stop golden-hour Rayleigh gradient
    vec3 sky = mix(uHorizonColor, uLowerSkyColor, smoothstep(0.0, 0.16, up));
    sky = mix(sky, uMidSkyColor, smoothstep(0.11, 0.42, up));
    sky = mix(sky, uZenithColor, smoothstep(0.32, 0.86, up));

    // Azimuthal soft peach-rose scattering toward the setting sun (restrained before blue hour)
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float horizonBand = exp(-abs(dir.y) * 5.6);
    sky += uSunGlowColor * pow(sunDot, 3.6) * 0.24 * (0.45 + 0.55 * horizonBand);
    sky += uSunGlowColor * pow(sunDot, 16.0) * 0.28;

    // Cool slate-indigo anti-solar blue-hour atmosphere on the opposite horizon
    float oppDot = max(dot(dir, -normalize(uSunDir)), 0.0);
    sky = mix(sky, vec3(0.16, 0.22, 0.37), oppDot * horizonBand * 0.58);

    // Layered high-altitude sunset clouds illuminated softly in rose, lavender & peach
    if (dir.y > 0.015) {
      vec2 cloudUv = dir.xz / (dir.y + 0.18);
      vec2 stretched = vec2(cloudUv.x * 0.42 + 2.4, cloudUv.y * 0.85 - 1.1);
      float c1 = fbm(stretched * 0.95);
      float c2 = fbm(stretched * 2.1 + vec2(4.2, 2.7));
      float cloudMask = smoothstep(0.46, 0.78, c1 * 0.72 + c2 * 0.32);
      cloudMask *= smoothstep(0.015, 0.16, dir.y) * (1.0 - smoothstep(0.62, 0.96, dir.y));

      vec3 cloudDark = mix(vec3(0.24, 0.23, 0.35), vec3(0.54, 0.38, 0.42), pow(sunDot, 1.6));
      vec3 cloudBright = mix(vec3(0.84, 0.64, 0.60), vec3(0.96, 0.82, 0.72), pow(sunDot, 4.0));
      float litEdge = smoothstep(0.35, 0.72, c2) * (0.35 + 0.65 * pow(sunDot, 2.0));
      vec3 cloudColor = mix(cloudDark, cloudBright, clamp(litEdge + pow(sunDot, 5.0) * 0.45, 0.0, 1.0));
      sky = mix(sky, cloudColor, cloudMask * 0.62);
    }

    // Soft restrained solar disk & gentle Mie veil
    float sunHalo = pow(sunDot, 110.0) * 0.62;
    float sunDisk = smoothstep(0.99935, 0.99978, sunDot);
    sky += uSunGlowColor * sunHalo * smoothstep(-0.02, 0.04, dir.y);
    sky = mix(sky, uSunCoreColor * 1.28, sunDisk * smoothstep(-0.01, 0.02, dir.y));

    // Gently darken below the horizon plane to match river bounce
    if (y < 0.0) {
      float below = clamp(-y / 0.15, 0.0, 1.0);
      sky = mix(sky, vec3(0.11, 0.16, 0.27), below * 0.78);
    }

    // Soft dusty-peach horizon haze belt tying skyline and river seamlessly together
    float haze = exp(-abs(dir.y - 0.012) * 14.0);
    sky = mix(sky, mix(uHorizonColor, uSunGlowColor, pow(sunDot, 3.5) * 0.28), haze * 0.28);

    gl_FragColor = vec4(sky, 1.0);
  }
`;

export function Environment() {
  const skyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: SUN_DIRECTION.clone() },
        uZenithColor: { value: new THREE.Color(WORLD_COLORS.zenith) },
        uMidSkyColor: { value: new THREE.Color(WORLD_COLORS.midSky) },
        uLowerSkyColor: { value: new THREE.Color(WORLD_COLORS.lowerSky) },
        uHorizonColor: { value: new THREE.Color(WORLD_COLORS.horizon) },
        uSunCoreColor: { value: new THREE.Color(WORLD_COLORS.sunCore) },
        uSunGlowColor: { value: new THREE.Color(WORLD_COLORS.sunGlow) },
      },
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
  }, []);

  useEffect(() => {
    return () => {
      skyMaterial.dispose();
    };
  }, [skyMaterial]);

  return (
    <group name="environment">
      {/* Physically inspired sky dome */}
      <mesh name="sky-dome" material={skyMaterial} renderOrder={-10}>
        <sphereGeometry args={[5200, 48, 32]} />
      </mesh>

      {/* Procedural PBR Image-Based Lighting balanced for natural peach-rose sunset & cool blue shadows */}
      <DreiEnvironment resolution={256} frames={1} environmentIntensity={0.68}>
        {/* Soft peach-coral horizon band */}
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#e5b19b"
          position={[-30, 8, -80]}
          scale={[120, 32, 1]}
          target={[0, 0, 0]}
        />
        {/* Restrained warm solar hotspot */}
        <Lightformer
          form="circle"
          intensity={4.2}
          color="#f7dfd0"
          position={[-34, 14, -90]}
          scale={18}
          target={[0, 0, 0]}
        />
        {/* Dusty rose-violet upper canopy */}
        <Lightformer
          form="ring"
          intensity={1.05}
          color="#8c7a9c"
          position={[0, 40, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={80}
        />
        {/* Cool pre-blue-hour slate sky opposite the sun */}
        <Lightformer
          form="rect"
          intensity={1.75}
          color="#6f92c2"
          position={[25, 22, 85]}
          scale={[140, 44, 1]}
          target={[0, 0, 0]}
        />
        {/* Deep blue East River underside bounce */}
        <Lightformer
          form="rect"
          intensity={0.6}
          color="#2c4460"
          position={[0, -35, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[180, 180, 1]}
        />
      </DreiEnvironment>
    </group>
  );
}
