import { useEffect, useMemo, useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import { ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  FLAG_GIFT_MESSAGE,
  PAPER_CLUE_POSITION,
  TOWER_FLAG_POLE_WORLD,
} from '../camera/hiddenFlagConfig';
import { createSeededRandom } from '../../utils/textures';

const PAPER_LIFT_DURATION = 0.68;
const PAPER_HOLD_DURATION = 4.1; // exact 4.1 s hold starting ONLY AFTER readable facing pose is reached
const PAPER_RETURN_DURATION = 0.68;

type PaperPhase = 'rest' | 'lifting' | 'holding' | 'returning';

/** High-res aged beige paper texture with natural handwritten clue (triple-s "pssst..."). */
function createAgedCluePaperTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rand = createSeededRandom(5519);
    ctx.fillStyle = '#e0d3ba';
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 4800; i++) {
      const x = rand() * w;
      const y = rand() * h;
      ctx.fillStyle =
        rand() < 0.5 ? 'rgba(130,108,78,0.065)' : 'rgba(252,244,228,0.09)';
      ctx.fillRect(x, y, 2 + rand() * 4, 2 + rand() * 3);
    }

    const edgeGrad = ctx.createRadialGradient(w / 2, h / 2, w * 0.24, w / 2, h / 2, w * 0.62);
    edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
    edgeGrad.addColorStop(1, 'rgba(92,70,48,0.42)');
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(110, 88, 62, 0.24)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.52);
    ctx.lineTo(w, h * 0.46);
    ctx.moveTo(w * 0.48, 0);
    ctx.lineTo(w * 0.54, h);
    ctx.stroke();

    ctx.fillStyle = 'rgba(40, 30, 22, 0.9)';
    ctx.font = 'italic 58px "Segoe Print", "Bradley Hand", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const lines = [
      'Go to the installation...',
      'close up...',
      'pssst...',
      'THE FLAG.',
    ];
    lines.forEach((line, i) => {
      ctx.save();
      const ly = 212 + i * 112;
      ctx.translate(w / 2 + (i % 2 === 0 ? -8 : 10), ly);
      ctx.rotate(i % 2 === 0 ? -0.016 : 0.014);
      if (i === 3) {
        ctx.font = 'bold italic 68px "Segoe Print", "Bradley Hand", Georgia, serif';
      }
      ctx.fillText(line, 0, 0);
      ctx.restore();
    });

    ctx.strokeStyle = 'rgba(218, 52, 58, 0.85)';
    ctx.fillStyle = 'rgba(226, 62, 66, 0.52)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(820, 675);
    ctx.lineTo(820, 575);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(820, 578);
    ctx.lineTo(908, 608);
    ctx.lineTo(820, 636);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

interface PaperClueProps {
  active?: boolean;
}

/**
 * Physical aged beige paper lying naturally on Gwen's walkway floor.
 * Strict 3-phase camera-facing animation (`lifting` -> exact `4.1 s holding` -> `returning`).
 * Preserved verbatim from approved phase.
 */
export function PaperClue({ active = true }: PaperClueProps) {
  const { camera } = useThree();
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<THREE.Group | null>(null);
  const downPosRef = useRef<{ x: number; y: number } | null>(null);
  const animRef = useRef<{
    phase: PaperPhase;
    elapsed: number;
    endPos: THREE.Vector3;
    endQuat: THREE.Quaternion;
  }>({
    phase: 'rest',
    elapsed: 0,
    endPos: new THREE.Vector3(),
    endQuat: new THREE.Quaternion(),
  });

  const restPos = useMemo(() => new THREE.Vector3(...PAPER_CLUE_POSITION), []);
  const restQuat = useMemo(
    () => new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0.42, 'YXZ')),
    []
  );
  const scratchFwd = useMemo(() => new THREE.Vector3(), []);
  const scratchPos = useMemo(() => new THREE.Vector3(), []);

  const { geo, tex } = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.56, 0.42, 8, 6);
    const pos = g.attributes.position;
    const rand = createSeededRandom(1204);
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const edgeNoise = (rand() - 0.5) * 0.022;
      const foldZ = Math.sin(px * 9.5) * 0.012 + Math.cos(py * 11.0) * 0.01;
      pos.setXYZ(i, px + edgeNoise, py + edgeNoise * 0.75, foldZ);
    }
    g.computeVertexNormals();
    return { geo: g, tex: createAgedCluePaperTexture() };
  }, []);

  useEffect(() => {
    const grp = groupRef.current;
    if (grp) {
      grp.position.copy(restPos);
      grp.quaternion.copy(restQuat);
      grp.scale.setScalar(1);
    }
    return () => {
      animRef.current.phase = 'rest';
      geo.dispose();
      tex.dispose();
    };
  }, [geo, tex, restPos, restQuat]);

  useEffect(() => {
    if (!active) {
      animRef.current.phase = 'rest';
      animRef.current.elapsed = 0;
      const grp = groupRef.current;
      if (grp) {
        grp.position.copy(restPos);
        grp.quaternion.copy(restQuat);
        grp.scale.setScalar(1);
      }
      setHovered(false);
    }
  }, [active, restPos, restQuat]);

  useEffect(() => {
    if (hovered && animRef.current.phase === 'rest') {
      document.body.style.cursor = 'pointer';
    }
    return () => {
      if (hovered) document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
  const easeInOutCubic = (t: number) =>
    t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  useFrame((_, rawDelta) => {
    const grp = groupRef.current;
    if (!grp || !camera) return;
    const dt = Math.min(rawDelta, 0.05);
    const st = animRef.current;

    if (st.phase === 'rest') {
      const targetY = PAPER_CLUE_POSITION[1] + (hovered ? 0.02 : 0);
      grp.position.set(
        PAPER_CLUE_POSITION[0],
        THREE.MathUtils.damp(grp.position.y, targetY, 10, dt),
        PAPER_CLUE_POSITION[2]
      );
      grp.quaternion.copy(restQuat);
      grp.scale.setScalar(1);
      return;
    }

    st.elapsed += dt;

    if (st.phase === 'lifting') {
      camera.getWorldDirection(scratchFwd).normalize();
      st.endPos.copy(camera.position).addScaledVector(scratchFwd, 1.65);
      st.endQuat.copy(camera.quaternion);

      const u = Math.min(1, st.elapsed / PAPER_LIFT_DURATION);
      const blend = easeOutCubic(u);
      const arcLift = Math.sin(u * Math.PI) * 0.14;

      scratchPos.lerpVectors(restPos, st.endPos, blend);
      scratchPos.y += arcLift;
      grp.position.copy(scratchPos);
      grp.quaternion.slerpQuaternions(restQuat, st.endQuat, blend);
      grp.scale.setScalar(1 + 0.65 * blend);

      if (u >= 1) {
        st.phase = 'holding';
        st.elapsed = 0;
      }
      return;
    }

    if (st.phase === 'holding') {
      camera.getWorldDirection(scratchFwd).normalize();
      st.endPos.copy(camera.position).addScaledVector(scratchFwd, 1.65);
      st.endQuat.copy(camera.quaternion);

      const driftY = Math.sin(st.elapsed * 2.0) * 0.008;
      scratchPos.copy(st.endPos);
      scratchPos.y += driftY;
      grp.position.copy(scratchPos);
      grp.quaternion.copy(st.endQuat);
      grp.scale.setScalar(1.65);

      if (st.elapsed >= PAPER_HOLD_DURATION) {
        st.phase = 'returning';
        st.elapsed = 0;
      }
      return;
    }

    const u = Math.min(1, st.elapsed / PAPER_RETURN_DURATION);
    const blend = 1 - easeInOutCubic(u);
    const arcLift = Math.sin(u * Math.PI) * 0.1;

    scratchPos.lerpVectors(restPos, st.endPos, blend);
    scratchPos.y += arcLift;
    grp.position.copy(scratchPos);
    grp.quaternion.slerpQuaternions(restQuat, st.endQuat, blend);
    grp.scale.setScalar(1 + 0.65 * blend);

    if (u >= 1) {
      st.phase = 'rest';
      st.elapsed = 0;
      grp.position.copy(restPos);
      grp.quaternion.copy(restQuat);
      grp.scale.setScalar(1);
    }
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    downPosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (downPosRef.current) {
      const moved = Math.hypot(
        e.clientX - downPosRef.current.x,
        e.clientY - downPosRef.current.y
      );
      if (moved > 8) return;
    }
    if (animRef.current.phase !== 'rest') return;
    animRef.current.phase = 'lifting';
    animRef.current.elapsed = 0;
    document.body.style.cursor = 'auto';
  };

  return (
    <group ref={groupRef} name="hidden-paper-clue">
      <mesh
        geometry={geo}
        onPointerDown={handlePointerDown}
        onClick={handleClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      >
        <meshStandardMaterial
          map={tex}
          color={hovered ? '#f3e9d6' : '#e4d7bf'}
          roughness={0.93}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh
        position={[0, 0, 0.04]}
        onPointerDown={handlePointerDown}
        onClick={handleClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      >
        <boxGeometry args={[0.92, 0.74, 0.22]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Subtle neutral woven-silk fabric sheen map so red & gold tint smoothly with zero seam breaks. */
function createFlagWeaveTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const rand = createSeededRandom(3082);
    ctx.fillStyle = '#f4f4f4';
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(0, y, w, 1);
    }
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }

    // Subtle reinforced hoist stitching along flagpole edge
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    ctx.fillRect(0, 0, 18, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const FLAG_TRANSITION_DURATION = 2.1; // exact 2.1 s smooth red -> gold transformation
const FLAG_MSG_FADE_IN_MS = 550; // matches CSS opacity transition
const FLAG_MSG_HOLD_MS = 3400; // exact 3.4 s timer starts ONLY AFTER fade-in completes
const FLAG_MSG_FADE_OUT_MS = 550;

/** Short, gentle, non-looping Web Audio API chime played subtly on flag click. */
function playGentleFlagBeep(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(659.25, now); // soft E5
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.14); // gentle lift to A5

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.055, now + 0.025); // subtle volume
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
    osc.onended = () => {
      ctx.close().catch(() => {});
    };
  } catch {
    // Gracefully ignore if browser audio is unavailable/restricted
  }
}

type FlagMsgPhase = 'hidden' | 'appearing' | 'visible' | 'hiding';

const RED_COLOR = new THREE.Color('#e4242a');
const GOLD_COLOR = new THREE.Color('#fad66b');
const BLACK_EMISSIVE = new THREE.Color('#000000');
const GOLD_EMISSIVE = new THREE.Color('#ffbe3b');
const FLASH_EMISSIVE = new THREE.Color('#fff2b0');

interface HiddenGiftFlagProps {
  inCloseUp: boolean;
}

/**
 * Physically mounted triangular fabric flag atop the existing Brooklyn Tower flagpole:
 * - Normal state everywhere: bright, clean, unlit slightly glossy RED (no glow, no gold, no light).
 * - Entering Installation Close-Up: exact 2.1 s smooth transition to warm luminous GOLD.
 * - Clicking/tapping the flag (ONLY inside Installation Close-Up): smoothly fades in the borderless
 *   floating text `this is a gift for u 💖` slightly ABOVE the flag, holds for EXACTLY 3.4 s AFTER
 *   fade-in finishes, then smoothly fades out. Repeatable with zero duplicate timers or overlaps.
 * - Leaving Installation Close-Up: immediately hides the message and restores plain bright red.
 */
export function HiddenGiftFlag({ inCloseUp }: HiddenGiftFlagProps) {
  const [hovered, setHovered] = useState(false);
  const [msgPhase, setMsgPhase] = useState<FlagMsgPhase>('hidden');

  const flagRef = useRef<THREE.Mesh | null>(null);
  const matRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const lightRef = useRef<THREE.PointLight | null>(null);
  const basePosRef = useRef<Float32Array | null>(null);
  const downPosRef = useRef<{ x: number; y: number } | null>(null);
  const phaseTimerRef = useRef<number | null>(null);

  // Progress 0 = plain bright red, 1 = full luminous warm gold
  const progressRef = useRef(0);
  const pulseRef = useRef(0);

  const clearMsgTimer = () => {
    if (phaseTimerRef.current !== null) {
      window.clearTimeout(phaseTimerRef.current);
      phaseTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!inCloseUp) {
      clearMsgTimer();
      pulseRef.current = 0;
      setMsgPhase('hidden');
    }
    return clearMsgTimer;
  }, [inCloseUp]);

  const { flagGeo, tex } = useMemo(() => {
    const length = 13.6;
    const hoist = 7.2;
    const cols = 14;
    const rows = 6;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      const x = -u * length; // extends cleanly toward I LOVE YOU span
      const halfH = (1 - u) * (hoist * 0.5);
      for (let j = 0; j <= rows; j++) {
        const v = j / rows;
        const y = (v - 0.5) * 2 * halfH;
        const z = Math.sin(u * 5.2) * 0.28 * u;
        positions.push(x, y, z);
        uvs.push(u, v);
      }
    }

    const stride = rows + 1;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const a = i * stride + j;
        const b = (i + 1) * stride + j;
        const c = (i + 1) * stride + (j + 1);
        const d = i * stride + (j + 1);
        indices.push(a, c, b, a, d, c);
      }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return { flagGeo: g, tex: createFlagWeaveTexture() };
  }, []);

  useEffect(() => {
    basePosRef.current = new Float32Array(flagGeo.attributes.position.array);
    return () => {
      flagGeo.dispose();
      tex.dispose();
    };
  }, [flagGeo, tex]);

  useEffect(() => {
    if (hovered) document.body.style.cursor = 'pointer';
    return () => {
      if (hovered) document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  const scratchColor = useMemo(() => new THREE.Color(), []);
  const scratchEmissive = useMemo(() => new THREE.Color(), []);
  const flagWorldPos = useMemo(() => new THREE.Vector3(...TOWER_FLAG_POLE_WORLD), []);

  useFrame(({ camera, clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = clock.getElapsedTime();

    // Only deform & upload flag vertex buffer when close enough for the wave to be perceptible
    const distSq = camera.position.distanceToSquared(flagWorldPos);
    if (flagRef.current && basePosRef.current && (inCloseUp || distSq < 460 * 460)) {
      const pos = flagRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const base = basePosRef.current;
      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const u = Math.abs(bx) / 13.6;
        const wave =
          Math.sin(t * 2.1 - u * 4.6) * 0.48 * u +
          Math.cos(t * 1.45 + by * 0.36 - u * 2.5) * 0.12 * u;
        pos.setZ(i, wave);
      }
      pos.needsUpdate = true;
      flagRef.current.geometry.computeVertexNormals();
    }

    // Exact 2.1 s smooth red -> luminous gold progression on entering Installation Close-Up
    const rate = 1 / FLAG_TRANSITION_DURATION;
    if (inCloseUp) {
      progressRef.current = Math.min(1, progressRef.current + dt * rate);
    } else {
      // Smooth quick return to plain unlit bright red outside close-up
      progressRef.current = Math.max(0, progressRef.current - dt * 1.4);
    }
    pulseRef.current = Math.max(0, pulseRef.current - dt * 1.35);

    // Smoothstep ease so golden shine blossoms gracefully as visitor approaches
    const p = progressRef.current;
    const eased = p * p * (3 - 2 * p);
    const pulse = pulseRef.current;

    if (matRef.current) {
      scratchColor.lerpColors(RED_COLOR, GOLD_COLOR, eased);
      scratchEmissive.lerpColors(BLACK_EMISSIVE, GOLD_EMISSIVE, eased);
      if (pulse > 0.001) {
        scratchEmissive.lerp(FLASH_EMISSIVE, pulse * 0.65);
      }
      matRef.current.color.copy(scratchColor);
      matRef.current.emissive.copy(scratchEmissive);
      // Strictly ZERO glow in normal state (eased === 0), luminous gold at close-up
      matRef.current.emissiveIntensity = eased * (hovered ? 1.15 : 0.92) + pulse * 1.1;
      matRef.current.roughness = THREE.MathUtils.lerp(0.34, 0.22, eased);
      matRef.current.metalness = THREE.MathUtils.lerp(0.12, 0.54, eased);
    }

    if (lightRef.current) {
      const shimmer = Math.sin(t * 2.0) * 3.0;
      lightRef.current.intensity = eased > 0.01 ? eased * (30 + shimmer) + pulse * 36 : 0;
    }
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    downPosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (downPosRef.current) {
      const moved = Math.hypot(
        e.clientX - downPosRef.current.x,
        e.clientY - downPosRef.current.y
      );
      if (moved > 8) return;
    }
    if (!inCloseUp) return;

    // Cancel any existing sequence so repeated clicks never overlap or spawn duplicate timers
    clearMsgTimer();
    pulseRef.current = 1.0;
    playGentleFlagBeep();

    if (msgPhase === 'visible') {
      // Already fully appeared: restart the exact 3.4 s visible timer cleanly
      phaseTimerRef.current = window.setTimeout(() => {
        setMsgPhase('hiding');
        phaseTimerRef.current = window.setTimeout(() => {
          phaseTimerRef.current = null;
          setMsgPhase('hidden');
        }, FLAG_MSG_FADE_OUT_MS);
      }, FLAG_MSG_HOLD_MS);
      return;
    }

    // Smooth fade-in -> start 3.4 s timer ONLY AFTER fade-in completes -> smooth fade-out
    setMsgPhase('appearing');
    phaseTimerRef.current = window.setTimeout(() => {
      setMsgPhase('visible');
      phaseTimerRef.current = window.setTimeout(() => {
        setMsgPhase('hiding');
        phaseTimerRef.current = window.setTimeout(() => {
          phaseTimerRef.current = null;
          setMsgPhase('hidden');
        }, FLAG_MSG_FADE_OUT_MS);
      }, FLAG_MSG_HOLD_MS);
    }, FLAG_MSG_FADE_IN_MS);
  };

  return (
    <group name="hidden-gift-flag" position={TOWER_FLAG_POLE_WORLD}>
      {/* Brass mounting rings visibly attaching flag hoist to existing Brooklyn Tower flagpole */}
      {[3.1, 1.05, -1.05, -3.1].map((ry, i) => (
        <mesh key={`ring-${i}`} position={[0, ry, 0]}>
          <torusGeometry args={[0.25, 0.055, 8, 16]} />
          <meshStandardMaterial color="#d8c092" metalness={0.78} roughness={0.32} />
        </mesh>
      ))}

      {/* Warm luminous golden glow during close-up & transformation flash */}
      <pointLight
        ref={lightRef}
        position={[-4.5, 0.2, 2.6]}
        color="#ffd468"
        intensity={0}
        distance={46}
        decay={1.6}
      />

      {/* Slightly glossy vivid red -> luminous golden triangular fabric flag */}
      <mesh
        ref={flagRef}
        position={[-0.22, 0, 0]}
        geometry={flagGeo}
        onPointerDown={handlePointerDown}
        onClick={handleClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      >
        <meshStandardMaterial
          ref={matRef}
          map={tex}
          color="#e4242a"
          emissive="#000000"
          emissiveIntensity={0}
          roughness={0.34}
          metalness={0.12}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Forgiving invisible tap area for easy repeated clicks */}
      <mesh
        position={[-6.4, 0, 0]}
        onPointerDown={handlePointerDown}
        onClick={handleClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
      >
        <boxGeometry args={[14.8, 8.2, 3.2]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Borderless floating cinematic text directly BELOW the flag near the pole (click/tap only) */}
      <Html
        position={[-2.4, -4.6, 0.2]}
        center
        zIndexRange={[20, 10]}
        style={{ pointerEvents: 'none' }}
      >
        <div
          className={`flag-floating-note ${
            msgPhase === 'appearing' || msgPhase === 'visible' ? 'is-visible' : ''
          }`}
          aria-live="polite"
        >
          {FLAG_GIFT_MESSAGE}
        </div>
      </Html>
    </group>
  );
}
