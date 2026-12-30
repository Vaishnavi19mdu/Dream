import { useEffect, useState } from 'react';
import { useProgress } from '@react-three/drei';

interface LoadingScreenProps {
  isReady: boolean;
}

export function LoadingScreen({ isReady }: LoadingScreenProps) {
  const { progress, active } = useProgress();
  const [hidden, setHidden] = useState(false);

  // Smoothly clamp progress upward so the indicator never stalls visually
  const displayProgress = isReady ? 100 : Math.min(96, Math.max(8, Math.round(progress)));

  useEffect(() => {
    if (isReady && !active) {
      const timer = window.setTimeout(() => setHidden(true), 420);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [isReady, active]);

  return (
    <div
      className={`loading-screen ${hidden ? 'is-hidden' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="Loading 3D environment"
    >
      <div className="loading-title">DREAM</div>
      <div className="loading-bar-track">
        <div
          className="loading-bar-fill"
          style={{ width: `${displayProgress}%` }}
        />
      </div>
      <div className="loading-meta">
        {displayProgress < 100 ? `Preparing World · ${displayProgress}%` : 'Entering East River'}
      </div>
    </div>
  );
}
