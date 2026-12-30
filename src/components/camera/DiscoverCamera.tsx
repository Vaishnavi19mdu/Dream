import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import gsap from 'gsap';
import * as THREE from 'three';
import { BRIDGE_EXCLUSION_BOXES } from '../../utils/sceneConstants';
import { getDiscoverPreset } from './cameraConfig';
import { getViewpointById } from './ViewpointConfig';

interface DiscoverCameraProps {
  isPortrait: boolean;
  activeViewpointId: string | null;
  transitionSignal: number;
  resetSignal: number;
  paused?: boolean;
  onUserInteract?: () => void;
  onManualInterrupt?: () => void;
  onTransitionComplete?: (viewpointId: string | null) => void;
}

const _delta = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _startPos = new THREE.Vector3();
const _endPos = new THREE.Vector3();
const _midPos = new THREE.Vector3();
const _startTarget = new THREE.Vector3();
const _endTarget = new THREE.Vector3();
const _bezierA = new THREE.Vector3();
const _bezierB = new THREE.Vector3();

/**
 * Pushes a camera position softly outside an axis-aligned exclusion box
 * along the shortest escape face so orbit never clips into towers or deck.
 */
function resolveBridgeCollision(pos: THREE.Vector3): void {
  if (pos.y < 8) {
    pos.y = 8;
  }

  for (let i = 0; i < BRIDGE_EXCLUSION_BOXES.length; i++) {
    const b = BRIDGE_EXCLUSION_BOXES[i];
    if (
      pos.x > b.minX &&
      pos.x < b.maxX &&
      pos.y > b.minY &&
      pos.y < b.maxY &&
      pos.z > b.minZ &&
      pos.z < b.maxZ
    ) {
      const distMinZ = pos.z - b.minZ;
      const distMaxZ = b.maxZ - pos.z;
      const distMaxY = b.maxY - pos.y;
      const distMinX = pos.x - b.minX;
      const distMaxX = b.maxX - pos.x;

      const smallest = Math.min(distMinZ, distMaxZ, distMaxY, distMinX, distMaxX);
      if (smallest === distMinZ) pos.z = b.minZ;
      else if (smallest === distMaxZ) pos.z = b.maxZ;
      else if (smallest === distMaxY) pos.y = b.maxY;
      else if (smallest === distMinX) pos.x = b.minX;
      else pos.x = b.maxX;
    }
  }
}

/**
 * Normalizes wheel delta across mice, trackpads, and browsers so zoom steps
 * feel consistently gentle and cinematic.
 */
function normalizeWheelDelta(e: WheelEvent): number {
  let dy = e.deltaY;
  if (e.deltaMode === 1) dy *= 18; // DOM_DELTA_LINE
  else if (e.deltaMode === 2) dy *= 360; // DOM_DELTA_PAGE
  return THREE.MathUtils.clamp(dy, -120, 120);
}

export function DiscoverCamera({
  isPortrait,
  activeViewpointId,
  transitionSignal,
  resetSignal,
  paused = false,
  onUserInteract,
  onManualInterrupt,
  onTransitionComplete,
}: DiscoverCameraProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);
  const isTransitioningRef = useRef(false);
  const initializedRef = useRef(false);
  const lastResetRef = useRef(resetSignal);
  const lastTransitionRef = useRef(transitionSignal);
  const wasPausedRef = useRef(paused);

  // Smooth zoom targets — decoupled from OrbitControls so acceleration & deceleration feel like a cinema lens
  const desiredDistanceRef = useRef(0);
  const desiredFovRef = useRef(42);
  const pinchDistRef = useRef<number | null>(null);

  const { camera, gl } = useThree();
  const discoverPreset = getDiscoverPreset(isPortrait);
  const activeViewpoint = getViewpointById(activeViewpointId);

  const controlStyle = activeViewpoint?.controlStyle ?? 'orbit';
  const minDistance = activeViewpoint?.minDistance ?? discoverPreset.minDistance;
  const maxDistance = activeViewpoint?.maxDistance ?? discoverPreset.maxDistance;
  const minPolarAngle = activeViewpoint?.minPolarAngle ?? discoverPreset.minPolarAngle;
  const maxPolarAngle = activeViewpoint?.maxPolarAngle ?? discoverPreset.maxPolarAngle;
  const minFov = activeViewpoint?.minFov ?? 34;
  const maxFov = activeViewpoint?.maxFov ?? 54;

  const cancelTween = () => {
    if (tweenRef.current) {
      tweenRef.current.kill();
      tweenRef.current = null;
    }
    isTransitioningRef.current = false;
  };

  const syncZoomTargetsToCurrent = () => {
    const cam = camera as THREE.PerspectiveCamera;
    const controls = controlsRef.current;
    if (controls) {
      desiredDistanceRef.current = cam.position.distanceTo(controls.target);
    }
    desiredFovRef.current = cam.fov;
  };

  // Set initial panoramic composition once (if starting paused inside Gwen's Roadway,
  // initialize target/distance silently without overwriting Gwen's opening camera pose)
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (!initializedRef.current) {
      if (!paused) {
        cam.position.set(...discoverPreset.position);
        cam.fov = discoverPreset.fov;
        cam.updateProjectionMatrix();
      }
      if (controlsRef.current) {
        controlsRef.current.target.set(...discoverPreset.target);
        if (!paused) controlsRef.current.update();
      }
      desiredDistanceRef.current = new THREE.Vector3(...discoverPreset.position).distanceTo(
        new THREE.Vector3(...discoverPreset.target)
      );
      desiredFovRef.current = discoverPreset.fov;
      initializedRef.current = true;
    } else if (!paused && !activeViewpoint && Math.abs(desiredFovRef.current - discoverPreset.fov) > 0.5) {
      desiredFovRef.current = discoverPreset.fov;
    }
  }, [camera, discoverPreset, activeViewpoint, paused]);

  // Smooth arced GSAP camera flight helper
  const flyTo = (
    destPos: [number, number, number],
    destTarget: [number, number, number],
    destFov: number,
    arcHeight: number,
    duration: number,
    arrivedId: string | null
  ) => {
    const controls = controlsRef.current;
    const cam = camera as THREE.PerspectiveCamera;
    if (!controls) return;

    cancelTween();
    isTransitioningRef.current = true;

    _startPos.copy(cam.position);
    _endPos.set(...destPos);
    _startTarget.copy(controls.target);
    _endTarget.set(...destTarget);
    const startFov = cam.fov;

    // Gentle quadratic arc lifts camera above roofs/towers during long flights
    _midPos.lerpVectors(_startPos, _endPos, 0.5);
    const flightDist = _startPos.distanceTo(_endPos);
    _midPos.y = Math.max(_startPos.y, _endPos.y) + Math.min(arcHeight, flightDist * 0.16);

    const state = { t: 0 };
    tweenRef.current = gsap.to(state, {
      t: 1,
      duration,
      ease: 'power3.inOut',
      onUpdate: () => {
        const t = state.t;
        // Quadratic Bezier interpolation for smooth cinematic swoop
        _bezierA.lerpVectors(_startPos, _midPos, t);
        _bezierB.lerpVectors(_midPos, _endPos, t);
        cam.position.lerpVectors(_bezierA, _bezierB, t);

        controls.target.lerpVectors(_startTarget, _endTarget, t);
        cam.fov = THREE.MathUtils.lerp(startFov, destFov, t);
        cam.updateProjectionMatrix();
        controls.update();
      },
      onComplete: () => {
        isTransitioningRef.current = false;
        tweenRef.current = null;
        desiredDistanceRef.current = cam.position.distanceTo(controls.target);
        desiredFovRef.current = destFov;
        onTransitionComplete?.(arrivedId);
      },
    });
  };

  // Transition when active viewpoint changes via VIEW FROM HERE, Viewpoints menu, or Return
  useEffect(() => {
    if (paused) {
      cancelTween();
      wasPausedRef.current = true;
      return;
    }
    const resumedFromPause = wasPausedRef.current;
    wasPausedRef.current = false;
    if (!resumedFromPause && transitionSignal === lastTransitionRef.current) return;
    lastTransitionRef.current = transitionSignal;

    if (activeViewpoint) {
      flyTo(
        activeViewpoint.position,
        activeViewpoint.target,
        activeViewpoint.fov,
        activeViewpoint.transitionArcHeight ?? 48,
        2.25,
        activeViewpoint.id
      );
    } else {
      flyTo(
        discoverPreset.position,
        discoverPreset.target,
        discoverPreset.fov,
        42,
        1.95,
        null
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transitionSignal, paused]);

  // Smooth reset back to default panoramic Discover viewpoint
  useEffect(() => {
    if (resetSignal === lastResetRef.current) return;
    lastResetRef.current = resetSignal;
    if (paused) return;

    flyTo(
      discoverPreset.position,
      discoverPreset.target,
      discoverPreset.fov,
      36,
      1.65,
      null
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetSignal]);

  // Controlled cinematic wheel & mobile pinch zoom listener (avoids OrbitControls abrupt dolly jumps)
  useEffect(() => {
    if (paused) return;
    const dom = gl.domElement;

    const applyZoomStep = (normalizedDelta: number) => {
      cancelTween();
      onManualInterrupt?.();
      onUserInteract?.();

      if (controlStyle === 'perch') {
        // Cinema telephoto lens zoom: tighter, smoother FOV step keeps visitor safely perched
        const nextFov = desiredFovRef.current + normalizedDelta * 1.15;
        desiredFovRef.current = THREE.MathUtils.clamp(nextFov, minFov, maxFov);
      } else {
        // Tighter, controlled logarithmic distance zoom (prevents trackpad bursts jumping across scene)
        const base =
          desiredDistanceRef.current > 0
            ? desiredDistanceRef.current
            : controlsRef.current
              ? camera.position.distanceTo(controlsRef.current.target)
              : 600;
        const factor = Math.exp(normalizedDelta * 0.052);
        desiredDistanceRef.current = THREE.MathUtils.clamp(
          base * factor,
          minDistance,
          maxDistance
        );
      }
    };

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const clamped = normalizeWheelDelta(e);
      applyZoomStep(clamped / 120);
    };

    const getTouchDistance = (touches: TouchList) => {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.hypot(dx, dy);
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.targetTouches.length === 2) {
        pinchDistRef.current = getTouchDistance(e.targetTouches);
        cancelTween();
        onManualInterrupt?.();
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.targetTouches.length === 2 && pinchDistRef.current !== null) {
        const nextDist = getTouchDistance(e.targetTouches);
        const diff = pinchDistRef.current - nextDist;
        pinchDistRef.current = nextDist;
        // Scale touch delta gently for smooth responsive pinch zoom
        applyZoomStep(THREE.MathUtils.clamp(diff / 55, -1.6, 1.6));
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.targetTouches.length < 2) {
        pinchDistRef.current = null;
      }
    };

    dom.addEventListener('wheel', handleWheel, { passive: false });
    dom.addEventListener('touchstart', handleTouchStart, { passive: true });
    dom.addEventListener('touchmove', handleTouchMove, { passive: true });
    dom.addEventListener('touchend', handleTouchEnd, { passive: true });
    dom.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    return () => {
      dom.removeEventListener('wheel', handleWheel);
      dom.removeEventListener('touchstart', handleTouchStart);
      dom.removeEventListener('touchmove', handleTouchMove);
      dom.removeEventListener('touchend', handleTouchEnd);
      dom.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [gl, camera, paused, controlStyle, minDistance, maxDistance, minFov, maxFov, onUserInteract, onManualInterrupt]);

  useEffect(() => {
    return () => cancelTween();
  }, []);

  // Per-frame silky exponential zoom damping + runtime collision safety
  useFrame((_, rawDelta) => {
    const controls = controlsRef.current;
    const cam = camera as THREE.PerspectiveCamera;
    if (!controls || isTransitioningRef.current || paused) return;

    const dt = Math.min(rawDelta, 0.05);

    if (controlStyle === 'perch') {
      // Smooth cinema-lens FOV zoom while pivoting above rooftop/tower
      if (Math.abs(cam.fov - desiredFovRef.current) > 0.01) {
        cam.fov = THREE.MathUtils.damp(cam.fov, desiredFovRef.current, 4.85, dt);
        cam.updateProjectionMatrix();
      }
    } else {
      // Smooth orbit dolly distance interpolation (~13% smoother acceleration & settle)
      const currentDist = cam.position.distanceTo(controls.target);
      if (desiredDistanceRef.current <= 0) {
        desiredDistanceRef.current = currentDist;
      }
      const clampedTarget = THREE.MathUtils.clamp(
        desiredDistanceRef.current,
        minDistance,
        maxDistance
      );
      if (Math.abs(currentDist - clampedTarget) > 0.08) {
        const nextDist = THREE.MathUtils.damp(currentDist, clampedTarget, 4.7, dt);
        _dir.subVectors(cam.position, controls.target);
        if (_dir.lengthSq() > 1e-6) {
          _dir.normalize().multiplyScalar(nextDist);
          cam.position.copy(controls.target).add(_dir);
        }
      }

      // Controlled (~9% tighter) target boundary keeps exploration crisp around the river & city
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -473, 473);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, 11, 120);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -310, 310);

      // Protect against clipping through bridge towers, anchorages, roadway deck, or water
      _delta.copy(cam.position);
      resolveBridgeCollision(cam.position);
      if (_delta.distanceToSquared(cam.position) > 1e-6) {
        controls.update();
        desiredDistanceRef.current = cam.position.distanceTo(controls.target);
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!paused}
      enableDamping
      dampingFactor={0.045}
      rotateSpeed={controlStyle === 'perch' ? -0.35 : 0.49}
      enableZoom={false}
      enablePan={false}
      minDistance={minDistance}
      maxDistance={maxDistance}
      minPolarAngle={minPolarAngle}
      maxPolarAngle={maxPolarAngle}
      touches={{
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.PAN,
      }}
      onStart={() => {
        cancelTween();
        syncZoomTargetsToCurrent();
        onManualInterrupt?.();
        onUserInteract?.();
      }}
    />
  );
}
