import { useEffect, useRef } from 'react';

interface RotateDeviceOverlayProps {
  /** True when a phone or tablet is currently held in portrait orientation. */
  active: boolean;
  /** True on phones and tablets in any orientation; requests landscape lock once where supported. */
  isHandheld: boolean;
}

type LockableScreenOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'landscape-primary' | 'landscape-secondary') => Promise<void>;
};

/**
 * Attempts a single graceful landscape orientation lock on supported phones/tablets
 * and presents a minimal cinematic rotate-device fallback screen whenever a handheld
 * device remains in portrait. Desktops are never affected.
 */
export function RotateDeviceOverlay({ active, isHandheld }: RotateDeviceOverlayProps) {
  const triedLockRef = useRef(false);

  useEffect(() => {
    if (!isHandheld || triedLockRef.current) return;
    triedLockRef.current = true;

    const tryLock = () => {
      try {
        const orientation = window.screen?.orientation as LockableScreenOrientation | undefined;
        if (orientation && typeof orientation.lock === 'function') {
          orientation.lock('landscape').catch(() => {
            // Browser/OS blocks lock outside fullscreen or on iOS Safari — fallback overlay handles UX cleanly
          });
        }
      } catch {
        // Ignore unsupported orientation lock APIs silently
      }
    };

    tryLock();
  }, [isHandheld]);

  // Never mount on desktop viewports
  if (!isHandheld) return null;

  return (
    <div
      className={`rotate-device-overlay ${active ? 'is-active' : ''}`}
      role="dialog"
      aria-modal={active}
      aria-hidden={!active}
      aria-label="Rotate your device to landscape"
    >
      <div className="rotate-device-frame">
        <span className="rotate-device-brand">DREAM</span>

        <div className="rotate-device-icon-wrap" aria-hidden="true">
          <svg
            className="rotate-device-svg"
            viewBox="0 0 88 88"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Subtle circular horizon guide */}
            <circle
              cx="44"
              cy="44"
              r="34"
              stroke="rgba(212, 174, 114, 0.24)"
              strokeWidth="1"
              strokeDasharray="3 4"
            />
            {/* Rotation arrow arc */}
            <path
              d="M66 30 A26 26 0 0 1 68 54"
              stroke="#d4ae72"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M64 52 L68.5 55.5 L71 50"
              stroke="#d4ae72"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Minimal animated phone outline */}
            <g className="rotate-device-phone">
              <rect
                x="30"
                y="20"
                width="28"
                height="48"
                rx="4.5"
                stroke="#f4ecdc"
                strokeWidth="1.6"
                fill="rgba(244, 236, 220, 0.05)"
              />
              <line
                x1="40"
                y1="61"
                x2="48"
                y2="61"
                stroke="#d4ae72"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </g>
          </svg>
        </div>

        <h2 className="rotate-device-title">Rotate Your Device</h2>
        <p className="rotate-device-subtitle">
          DREAM is best experienced in landscape.
        </p>
      </div>
    </div>
  );
}

