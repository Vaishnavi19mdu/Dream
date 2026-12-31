import { MutableRefObject, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import * as THREE from 'three';
import {
  GWENS_PLATFORM_ID,
  GWENS_PLATFORM_POV as POV,
  GWENS_ROADWAY_BOUNDS as B,
} from './gwensPlatformConfig';

export interface GwenMoveInput {
  forward: number; // +1 forward, -1 backward
  right: number;   // +1 right, -1 left
}

interface GwensPlatformCameraProps {
  isMobile?: boolean;
  transitionSignal: number;
  resetSignal: number;
  instantOnMount?: boolean;
  moveInputRef?: MutableRefObject<GwenMoveInput>;
  onUserInteract?: () => void;
  onManualInterrupt?: () => void;
  onTransitionComplete?: (viewpointId: string | null) => void;
}

const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _startPos = new THREE.Vector3();
const _endPos = new THREE.Vector3();
const _midPos = new THREE.Vector3();
const _bezierA = new THREE.Vector3();
const _bezierB = new THREE.Vector3();
const _startQuat = new THREE.Quaternion();
const _endQuat = new THREE.Quaternion();
const _lookMat = new THREE.Matrix4();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();

/** Normalizes wheel delta across mice, trackpads & browsers for predictable optical zoom. */
function normalizeWheelDelta(e: WheelEvent): number {
  let dy = e.deltaY;
  if (e.deltaMode === 1) dy *= 18;
  else if (e.deltaMode === 2) dy *= 360;
  return THREE.MathUtils.clamp(dy, -120, 120);
}

/**
 * Independent first-person promenade walking controller exclusively for Gwen's Roadway:
 * - Instant landing when opened as the default initial experience (`instantOnMount`).
 * - Full 360° mouse/touch look-around with strict click-vs-drag guard (> 4 px) so plain
 *   clicks never interrupt or jump the camera.
 * - Full-length walking along the open river-facing promenade (`[minLongitudinalX, maxLongitudinalX]`)
 *   with strict ±5.1 ft (±1.554 m) lateral Z clamp keeping visitor off railings and vehicle lanes.
 * - Human-like walking animation: subtle vertical bob + gentle alternating lateral stride sway
 *   only while actively moving (strictly zero bob when stationary or merely looking around).
 * - Two walking speeds without UI clutter:
 *     - Relaxed stroll (default): 1.85 m/s
 *     - Normal brisk walk (hold Shift, or press F to toggle): 4.4 m/s
 * - Tightened, silky optical FOV zoom completely decoupled from walking controls.
 */
export function GwensPlatformCamera({
  isMobile = false,
  transitionSignal,
  resetSignal,
  instantOnMount = false,
  moveInputRef,
  onUserInteract,
  onManualInterrupt,
  onTransitionComplete,
}: GwensPlatformCameraProps) {
  const { camera, gl } = useThree();
  const tweenRef = useRef<gsap.core.Tween | null>(null);
  const isTransitioningRef = useRef(!instantOnMount);
  // Frame-locked R3F arrival flight used exclusively on mobile (zero dual-rAF stutter)
  const mobFlightRef = useRef<{
    active: boolean;
    elapsed: number;
    duration: number;
    startFov: number;
  }>({ active: false, elapsed: 0, duration: 2.2, startFov: POV.fov });
  const mountedRef = useRef(false);
  const lastTransitionRef = useRef<number>(instantOnMount ? transitionSignal : -1);
  const lastResetRef = useRef(resetSignal);

  const baseAngles = useRef<{ yaw: number; pitch: number } | null>(null);
  if (!baseAngles.current) {
    const dir = new THREE.Vector3(...POV.target).sub(new THREE.Vector3(...POV.position)).normalize();
    baseAngles.current = {
      yaw: Math.atan2(-dir.x, -dir.z),
      pitch: Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)),
    };
  }

  const desiredYawRef = useRef(baseAngles.current.yaw);
  const desiredPitchRef = useRef(baseAngles.current.pitch);
  const currentYawRef = useRef(baseAngles.current.yaw);
  const currentPitchRef = useRef(baseAngles.current.pitch);

  const desiredOffXRef = useRef(0);
  const desiredOffZRef = useRef(0);
  const currentOffXRef = useRef(0);
  const currentOffZRef = useRef(0);
  const velXRef = useRef(0);
  const velZRef = useRef(0);
  const desiredFovRef = useRef<number>(POV.fov);

  // Subtle human walking stride animation state (strictly zero when stationary)
  const walkPhaseRef = useRef(0);
  const bobBlendRef = useRef(0);
  const speedToggleFastRef = useRef(false);

  // Strict pointer tracking with click-vs-drag deadzone (> 4 px)
  const activePtrIdRef = useRef<number | null>(null);
  const ptrDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const lastPtrRef = useRef<{ x: number; y: number } | null>(null);
  const isDraggingRef = useRef(false);
  const pinchDistRef = useRef<number | null>(null);
  const keysRef = useRef({ up: false, down: false, left: false, right: false, shift: false });

  const cancelTween = () => {
    if (tweenRef.current) {
      tweenRef.current.kill();
      tweenRef.current = null;
    }
    mobFlightRef.current.active = false;
    isTransitioningRef.current = false;
  };

  const snapToInitialPov = () => {
    const cam = camera as THREE.PerspectiveCamera;
    cancelTween();
    desiredYawRef.current = baseAngles.current!.yaw;
    desiredPitchRef.current = baseAngles.current!.pitch;
    currentYawRef.current = baseAngles.current!.yaw;
    currentPitchRef.current = baseAngles.current!.pitch;
    desiredOffXRef.current = 0;
    desiredOffZRef.current = 0;
    currentOffXRef.current = 0;
    currentOffZRef.current = 0;
    velXRef.current = 0;
    velZRef.current = 0;
    desiredFovRef.current = POV.fov;
    walkPhaseRef.current = 0;
    bobBlendRef.current = 0;

    cam.position.set(...POV.position);
    _euler.set(currentPitchRef.current, currentYawRef.current, 0, 'YXZ');
    cam.quaternion.setFromEuler(_euler);
    cam.fov = POV.fov;
    cam.updateProjectionMatrix();
  };

  const flyToInitialPov = (duration: number, arcHeight: number) => {
    const cam = camera as THREE.PerspectiveCamera;
    cancelTween();
    isTransitioningRef.current = true;

    _startPos.copy(cam.position);
    _endPos.set(...POV.position);
    _midPos.lerpVectors(_startPos, _endPos, 0.5);
    const dist = _startPos.distanceTo(_endPos);
    _midPos.y = Math.max(_startPos.y, _endPos.y) + Math.min(arcHeight, dist * 0.16);

    _startQuat.copy(cam.quaternion);
    _lookMat.lookAt(_endPos, new THREE.Vector3(...POV.target), new THREE.Vector3(0, 1, 0));
    _endQuat.setFromRotationMatrix(_lookMat);

    const startFov = cam.fov;
    desiredYawRef.current = baseAngles.current!.yaw;
    desiredPitchRef.current = baseAngles.current!.pitch;
    currentYawRef.current = baseAngles.current!.yaw;
    currentPitchRef.current = baseAngles.current!.pitch;
    desiredOffXRef.current = 0;
    desiredOffZRef.current = 0;
    currentOffXRef.current = 0;
    currentOffZRef.current = 0;
    velXRef.current = 0;
    velZRef.current = 0;
    desiredFovRef.current = POV.fov;
    walkPhaseRef.current = 0;
    bobBlendRef.current = 0;

    if (isMobile) {
      mobFlightRef.current = {
        active: true,
        elapsed: 0,
        duration,
        startFov,
      };
      return;
    }

    const state = { t: 0 };
    tweenRef.current = gsap.to(state, {
      t: 1,
      duration,
      ease: 'power3.inOut',
      onUpdate: () => {
        const t = state.t;
        _bezierA.lerpVectors(_startPos, _midPos, t);
        _bezierB.lerpVectors(_midPos, _endPos, t);
        cam.position.lerpVectors(_bezierA, _bezierB, t);
        cam.quaternion.slerpQuaternions(_startQuat, _endQuat, t);
        cam.fov = THREE.MathUtils.lerp(startFov, POV.fov, t);
        cam.updateProjectionMatrix();
      },
      onComplete: () => {
        tweenRef.current = null;
        isTransitioningRef.current = false;
        onTransitionComplete?.(GWENS_PLATFORM_ID);
      },
    });
  };

  // Snap immediately on fresh application launch (zero fly-in from Discover)
  useEffect(() => {
    if (mountedRef.current) return;
    mountedRef.current = true;
    if (instantOnMount) {
      snapToInitialPov();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (lastTransitionRef.current === transitionSignal) return;
    lastTransitionRef.current = transitionSignal;
    flyToInitialPov(isMobile ? 2.0 : 2.2, POV.transitionArcHeight);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transitionSignal]);

  useEffect(() => {
    if (resetSignal === lastResetRef.current) return;
    lastResetRef.current = resetSignal;
    flyToInitialPov(isMobile ? 0.95 : 1.15, 0.35);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetSignal]);

  useEffect(() => {
    const dom = gl.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (e.target !== dom) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      // Ignore extra fingers so a stray touch never hijacks an active camera-look drag
      if (activePtrIdRef.current !== null) return;
      activePtrIdRef.current = e.pointerId;
      ptrDownPosRef.current = { x: e.clientX, y: e.clientY };
      lastPtrRef.current = { x: e.clientX, y: e.clientY };
      isDraggingRef.current = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePtrIdRef.current !== e.pointerId || !lastPtrRef.current || !ptrDownPosRef.current) return;

      if (!isDraggingRef.current) {
        const totalMoved = Math.hypot(
          e.clientX - ptrDownPosRef.current.x,
          e.clientY - ptrDownPosRef.current.y
        );
        // Tighter touch threshold with clean anchor reset prevents initial snap jumps on phones
        const dragThreshold = e.pointerType === 'touch' ? 2 : 4;
        if (totalMoved < dragThreshold) return;
        isDraggingRef.current = true;
        if (e.pointerType === 'touch') {
          lastPtrRef.current = { x: e.clientX, y: e.clientY };
        }
        cancelTween();
        onManualInterrupt?.();
        onUserInteract?.();
        if (e.pointerType === 'touch') return;
      }

      const dx = e.clientX - lastPtrRef.current.x;
      const dy = e.clientY - lastPtrRef.current.y;
      lastPtrRef.current = { x: e.clientX, y: e.clientY };

      // Preserve exact desktop mouse sensitivity (0.0026); crisp responsive 1-thumb sweep on mobile touch
      const sensitivity = e.pointerType === 'touch' ? 0.0054 : 0.0026;
      desiredYawRef.current -= dx * sensitivity;
      desiredPitchRef.current = THREE.MathUtils.clamp(
        desiredPitchRef.current - dy * sensitivity,
        POV.minPitch,
        POV.maxPitch
      );
    };

    const onPointerUp = (e: PointerEvent) => {
      if (activePtrIdRef.current !== e.pointerId) return;
      activePtrIdRef.current = null;
      ptrDownPosRef.current = null;
      lastPtrRef.current = null;
      isDraggingRef.current = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cancelTween();
      onManualInterrupt?.();
      onUserInteract?.();
      const norm = normalizeWheelDelta(e) / 120;
      desiredFovRef.current = THREE.MathUtils.clamp(
        desiredFovRef.current + norm * 1.05,
        POV.minFov,
        POV.maxFov
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        keysRef.current.shift = true;
        return;
      }
      if ((e.key === 'f' || e.key === 'F') && !e.repeat) {
        speedToggleFastRef.current = !speedToggleFastRef.current;
        return;
      }
      let handled = true;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keysRef.current.up = true;
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keysRef.current.down = true;
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = true;
      else handled = false;

      if (handled) {
        if (e.key.startsWith('Arrow')) e.preventDefault();
        cancelTween();
        onManualInterrupt?.();
        onUserInteract?.();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') keysRef.current.shift = false;
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keysRef.current.up = false;
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keysRef.current.down = false;
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
    };

    const onBlur = () => {
      keysRef.current = { up: false, down: false, left: false, right: false, shift: false };
      activePtrIdRef.current = null;
      isDraggingRef.current = false;
    };

    const getTouchDistance = (touches: TouchList) =>
      Math.hypot(
        touches[0].clientX - touches[1].clientX,
        touches[0].clientY - touches[1].clientY
      );

    const onTouchStart = (e: TouchEvent) => {
      // Use targetTouches so a thumb holding the mobile joystick never conflicts with canvas look/pinch
      if (e.targetTouches.length === 2) {
        activePtrIdRef.current = null;
        isDraggingRef.current = false;
        pinchDistRef.current = getTouchDistance(e.targetTouches);
        cancelTween();
        onManualInterrupt?.();
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.targetTouches.length === 2 && pinchDistRef.current !== null) {
        const nextDist = getTouchDistance(e.targetTouches);
        const diff = pinchDistRef.current - nextDist;
        pinchDistRef.current = nextDist;
        desiredFovRef.current = THREE.MathUtils.clamp(
          desiredFovRef.current + THREE.MathUtils.clamp(diff / 18, -2.5, 2.5),
          POV.minFov,
          POV.maxFov
        );
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.targetTouches.length < 2) pinchDistRef.current = null;
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('blur', onBlur);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('touchstart', onTouchStart, { passive: true });
    dom.addEventListener('touchmove', onTouchMove, { passive: true });
    dom.addEventListener('touchend', onTouchEnd, { passive: true });
    dom.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      cancelTween();
      if (moveInputRef) {
        moveInputRef.current.forward = 0;
        moveInputRef.current.right = 0;
      }
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('blur', onBlur);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('touchstart', onTouchStart);
      dom.removeEventListener('touchmove', onTouchMove);
      dom.removeEventListener('touchend', onTouchEnd);
      dom.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [gl, moveInputRef, onUserInteract, onManualInterrupt]);

  useFrame((_, rawDelta) => {
    const cam = camera as THREE.PerspectiveCamera;
    const dt = Math.min(rawDelta, isMobile ? 0.066 : 0.05);

    // Frame-locked mobile arrival transition (smootherstep arc + slerp rotation)
    if (mobFlightRef.current.active) {
      const f = mobFlightRef.current;
      f.elapsed += dt;
      const u = Math.min(1, f.elapsed / f.duration);
      const eased = u * u * u * (u * (u * 6 - 15) + 10);

      _bezierA.lerpVectors(_startPos, _midPos, eased);
      _bezierB.lerpVectors(_midPos, _endPos, eased);
      cam.position.lerpVectors(_bezierA, _bezierB, eased);
      cam.quaternion.slerpQuaternions(_startQuat, _endQuat, eased);

      const nextFov = THREE.MathUtils.lerp(f.startFov, POV.fov, eased);
      if (Math.abs(cam.fov - nextFov) > 0.005) {
        cam.fov = nextFov;
        cam.updateProjectionMatrix();
      }

      if (u >= 1) {
        f.active = false;
        isTransitioningRef.current = false;
        cam.position.copy(_endPos);
        cam.quaternion.copy(_endQuat);
        onTransitionComplete?.(GWENS_PLATFORM_ID);
      }
      return;
    }

    if (isTransitioningRef.current) return;

    const kFwd = (keysRef.current.up ? 1 : 0) - (keysRef.current.down ? 1 : 0);
    const kRight = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
    const mFwd = moveInputRef?.current.forward ?? 0;
    const mRight = moveInputRef?.current.right ?? 0;

    const inputFwd = THREE.MathUtils.clamp(kFwd + mFwd, -1, 1);
    const inputRight = THREE.MathUtils.clamp(kRight + mRight, -1, 1);
    const rawMag = Math.hypot(inputFwd, inputRight);
    const inputMag = Math.min(1, rawMag);

    const isFastWalk = keysRef.current.shift || speedToggleFastRef.current;
    // Preserve exact established walking speeds (+30% then +13.5%): stroll (2.7297 m/s), brisk (6.4922 m/s)
    const walkSpeed = isFastWalk ? 5.72 * 1.135 : 2.405 * 1.135;

    // Camera-relative unit target velocity (fixes diagonal skew & slow cross-river walking!)
    let targetVelX = 0;
    let targetVelZ = 0;
    if (inputMag > 0.01) {
      const inv = 1 / rawMag;
      const nFwd = inputFwd * inv * inputMag;
      const nRight = inputRight * inv * inputMag;
      _fwd.set(-Math.sin(currentYawRef.current), 0, -Math.cos(currentYawRef.current));
      _right.set(Math.cos(currentYawRef.current), 0, -Math.sin(currentYawRef.current));
      targetVelX = (_fwd.x * nFwd + _right.x * nRight) * walkSpeed;
      targetVelZ = (_fwd.z * nFwd + _right.z * nRight) * walkSpeed;
    }

    // Crisp velocity acceleration & deceleration — immediate mobile response with zero mushy lag
    const velLambda = isMobile
      ? inputMag > 0.01
        ? 28.0
        : 18.0
      : inputMag > 0.01
        ? 16.0
        : 11.5;
    velXRef.current = THREE.MathUtils.damp(velXRef.current, targetVelX, velLambda, dt);
    velZRef.current = THREE.MathUtils.damp(velZRef.current, targetVelZ, velLambda, dt);
    if (Math.abs(velXRef.current) < 0.002 && inputMag < 0.01) velXRef.current = 0;
    if (Math.abs(velZRef.current) < 0.002 && inputMag < 0.01) velZRef.current = 0;

    const prevOffX = currentOffXRef.current;
    const prevOffZ = currentOffZRef.current;

    // Mobile enjoys the full shore-to-shore open promenade; desktop keeps exact original bounds
    const minXBound = isMobile ? B.xWest + 24 : POV.minLongitudinalX;
    const maxXBound = isMobile ? B.xEast - 24 : POV.maxLongitudinalX;
    const nextWorldX = POV.position[0] + currentOffXRef.current + velXRef.current * dt;
    const clampedWorldX = THREE.MathUtils.clamp(nextWorldX, minXBound, maxXBound);
    if (clampedWorldX !== nextWorldX) velXRef.current = 0;

    const nextOffZ = currentOffZRef.current + velZRef.current * dt;
    // Mobile enjoys the full open safe promenade width synced to GWENS_ROADWAY_BOUNDS; desktop keeps exact ±5.1 ft untouched
    const minZBound = isMobile ? B.zPromenadeRiver + 1.0 : POV.minSafeZ;
    const maxZBound = isMobile ? B.zRoadRiver - 0.9 : POV.maxSafeZ;
    const clampedWorldZ = isMobile
      ? THREE.MathUtils.clamp(POV.position[2] + nextOffZ, minZBound, maxZBound)
      : THREE.MathUtils.clamp(
          POV.position[2] +
            THREE.MathUtils.clamp(
              nextOffZ,
              -POV.maxLateralOffsetMeters,
              POV.maxLateralOffsetMeters
            ),
          minZBound,
          maxZBound
        );
    if (Math.abs(clampedWorldZ - (POV.position[2] + nextOffZ)) > 1e-4) {
      velZRef.current = 0;
    }

    currentOffXRef.current = clampedWorldX - POV.position[0];
    currentOffZRef.current = clampedWorldZ - POV.position[2];
    desiredOffXRef.current = currentOffXRef.current;
    desiredOffZRef.current = currentOffZRef.current;

    // Mobile uses high-responsiveness look follow (34) so camera tracks thumb 1:1 without rubber-band lag;
    // desktop preserves exact original cinema damp (12.0).
    const lookLambda = isMobile ? 34.0 : 12.0;
    currentYawRef.current = THREE.MathUtils.damp(currentYawRef.current, desiredYawRef.current, lookLambda, dt);
    currentPitchRef.current = THREE.MathUtils.damp(currentPitchRef.current, desiredPitchRef.current, lookLambda, dt);

    // Subtle human-like walking bob ONLY while actually moving across the promenade
    // (reduced amplitude on mobile prevents perceived micro-shake on handheld screens)
    const actualStepSpeed =
      dt > 1e-4 ? Math.hypot(currentOffXRef.current - prevOffX, currentOffZRef.current - prevOffZ) / dt : 0;
    const isActuallyMoving = actualStepSpeed > 0.08;
    const targetBlend = isActuallyMoving ? THREE.MathUtils.clamp(actualStepSpeed / 1.8, 0.25, 1.0) : 0.0;
    bobBlendRef.current = THREE.MathUtils.damp(bobBlendRef.current, targetBlend, 6.2, dt);

    if (isActuallyMoving) {
      const strideFreq = isFastWalk ? 10.4 : 7.6;
      walkPhaseRef.current += dt * strideFreq;
    }

    const mobBobScale = isMobile ? 0.45 : 1.0;
    const bobAmpY = (isFastWalk ? 0.05 : 0.034) * bobBlendRef.current * mobBobScale;
    const bobAmpSway = (isFastWalk ? 0.018 : 0.012) * bobBlendRef.current * mobBobScale;
    const bobY = Math.sin(walkPhaseRef.current) * bobAmpY;
    const sway = Math.cos(walkPhaseRef.current * 0.5) * bobAmpSway;

    _right.set(Math.cos(currentYawRef.current), 0, -Math.sin(currentYawRef.current));

    cam.position.set(
      POV.position[0] + currentOffXRef.current + _right.x * sway,
      POV.position[1] + bobY,
      POV.position[2] + currentOffZRef.current + _right.z * sway
    );

    _euler.set(currentPitchRef.current, currentYawRef.current, 0, 'YXZ');
    cam.quaternion.setFromEuler(_euler);

    if (Math.abs(cam.fov - desiredFovRef.current) > 0.01) {
      cam.fov = THREE.MathUtils.damp(cam.fov, desiredFovRef.current, isMobile ? 12.0 : 5.4, dt);
      cam.updateProjectionMatrix();
    }
  });

  return null;
}
