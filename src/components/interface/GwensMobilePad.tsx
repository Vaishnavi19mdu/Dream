import { MutableRefObject, useCallback, useEffect, useRef } from 'react';
import { GwenMoveInput } from '../camera/GwensPlatformCamera';

interface GwensMobilePadProps {
  moveInputRef: MutableRefObject<GwenMoveInput>;
  onInteract: () => void;
}

const DEADZONE = 0.025;

/**
 * Game-style floating circular analog virtual joystick displayed exclusively on mobile/touch
 * devices while inside Gwen's Roadway.
 * - Direct DOM-ref transform updates eliminate React re-renders during 60–120 Hz thumb drags.
 * - Full 360° continuous directional input including smooth diagonals.
 * - Strict pointerId capture so simultaneous camera-look touches never fight the joystick.
 * - Automatically springs back to neutral on release, cancel, blur, or unmount.
 * - Exposes NO movement-limit text, radius graphics, or debug boundaries.
 */
export function GwensMobilePad({ moveInputRef, onInteract }: GwensMobilePadProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const baseRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const interactedRef = useRef(false);
  const cachedRectRef = useRef<{ cx: number; cy: number; maxRadius: number } | null>(null);

  const setActiveVisual = useCallback((active: boolean) => {
    rootRef.current?.classList.toggle('is-active', active);
  }, []);

  const setThumbTransform = useCallback((x: number, y: number) => {
    if (thumbRef.current) {
      thumbRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  }, []);

  const resetStick = useCallback(() => {
    pointerIdRef.current = null;
    interactedRef.current = false;
    cachedRectRef.current = null;
    moveInputRef.current.forward = 0;
    moveInputRef.current.right = 0;
    setThumbTransform(0, 0);
    setActiveVisual(false);
  }, [moveInputRef, setThumbTransform, setActiveVisual]);

  const updateFromClientPos = useCallback(
    (clientX: number, clientY: number) => {
      let metrics = cachedRectRef.current;
      if (!metrics) {
        const el = baseRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        metrics = {
          cx: rect.left + rect.width * 0.5,
          cy: rect.top + rect.height * 0.5,
          maxRadius: rect.width * 0.36,
        };
        cachedRectRef.current = metrics;
      }
      const { cx: centerX, cy: centerY, maxRadius } = metrics;

      let dx = clientX - centerX;
      let dy = clientY - centerY;
      const dist = Math.hypot(dx, dy);

      if (dist > maxRadius && dist > 0) {
        const s = maxRadius / dist;
        dx *= s;
        dy *= s;
      }

      setThumbTransform(dx, dy);

      const nx = maxRadius > 0 ? dx / maxRadius : 0;
      const ny = maxRadius > 0 ? dy / maxRadius : 0;
      const mag = Math.hypot(nx, ny);

      if (mag < DEADZONE) {
        moveInputRef.current.forward = 0;
        moveInputRef.current.right = 0;
        return;
      }

      // Rescale smoothly outside deadzone so slow creep & full stride both feel responsive
      const scaledMag = Math.min(1, (mag - DEADZONE) / (1 - DEADZONE));
      const scale = scaledMag / mag;
      moveInputRef.current.right = nx * scale;
      moveInputRef.current.forward = -ny * scale;

      if (!interactedRef.current) {
        interactedRef.current = true;
        onInteract();
      }
    },
    [moveInputRef, onInteract, setThumbTransform]
  );

  useEffect(() => {
    const handleBlur = () => resetStick();
    const handleVisibility = () => {
      if (document.hidden) resetStick();
    };
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibility);
      resetStick();
    };
  }, [resetStick]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null) return;
    e.stopPropagation();
    pointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic events without an active pointer may skip capture safely
    }
    const rect = e.currentTarget.getBoundingClientRect();
    cachedRectRef.current = {
      cx: rect.left + rect.width * 0.5,
      cy: rect.top + rect.height * 0.5,
      maxRadius: rect.width * 0.36,
    };
    setActiveVisual(true);
    updateFromClientPos(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClientPos(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release failures on cancelled pointers
    }
    resetStick();
  };

  return (
    <div
      ref={rootRef}
      className="gwen-joystick"
      role="group"
      aria-label="Movement joystick"
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
    >
      <div
        ref={baseRef}
        className="gwen-joystick-base"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onLostPointerCapture={handlePointerEnd}
      >
        <span className="gwen-joystick-tick gwen-joystick-tick--n" aria-hidden="true" />
        <span className="gwen-joystick-tick gwen-joystick-tick--s" aria-hidden="true" />
        <span className="gwen-joystick-tick gwen-joystick-tick--w" aria-hidden="true" />
        <span className="gwen-joystick-tick gwen-joystick-tick--e" aria-hidden="true" />
        <span className="gwen-joystick-inner-ring" aria-hidden="true" />
        <div
          ref={thumbRef}
          className="gwen-joystick-thumb"
          style={{ transform: 'translate3d(0px, 0px, 0)' }}
        >
          <span className="gwen-joystick-thumb-core" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
