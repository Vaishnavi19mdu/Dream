import { Component, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Experience } from './components/experience/Experience';
import { ExperienceUI } from './components/interface/ExperienceUI';
import { LoadingScreen } from './components/interface/LoadingScreen';
import { RotateDeviceOverlay } from './components/interface/RotateDeviceOverlay';
import { CameraMode } from './components/camera/cameraConfig';
import { getViewpointById, VIEWPOINTS } from './components/camera/ViewpointConfig';
import { GWENS_PLATFORM_ID, GWENS_PLATFORM_META } from './components/camera/gwensPlatformConfig';
import { GwenMoveInput } from './components/camera/GwensPlatformCamera';
import { useDeviceInfo } from './hooks/useIsMobile';

export type AutoTourState = 'idle' | 'playing' | 'paused' | 'completed';
export type WanderPhase = 'hidden' | 'waiting' | 'appearing' | 'visible' | 'hiding';

/** Exact presentation dwell time at each viewpoint once the camera arrives (ms). */
const AUTO_TOUR_DWELL_MS = 4300;
const WANDER_SETTLE_MS = 850;
const WANDER_FADE_IN_MS = 750;
const WANDER_HOLD_MS = 4000; // exact 4.0 s timer starts ONLY AFTER WANDER!!! fully appears
const WANDER_FADE_OUT_MS = 850;

/** Complete ordered Auto Tour covering every existing curated destination (zero hidden eggs). */
const AUTO_TOUR_DESTINATIONS: readonly string[] = [
  ...VIEWPOINTS.map((vp) => vp.id),
  GWENS_PLATFORM_ID,
];

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class SceneErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="scene-error">
          <h2>Unable to Load Environment</h2>
          <p>
            {this.state.message ||
              'A rendering error occurred while initializing the 3D scene.'}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const { isMobile, isTouch, isPortrait, isHandheld } = useDeviceInfo();
  const showRotatePrompt = isHandheld && isPortrait;
  const [cameraMode] = useState<CameraMode>('discover');
  const [resetSignal] = useState(0);
  const [gwenResetSignal, setGwenResetSignal] = useState(0);
  const gwenMoveInputRef = useRef<GwenMoveInput>({ forward: 0, right: 0 });
  const [transitionSignal, setTransitionSignal] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);

  // Default opening experience starts directly at Gwen's Roadway promenade
  const [activeViewpointId, setActiveViewpointId] = useState<string | null>(GWENS_PLATFORM_ID);
  const [history, setHistory] = useState<(string | null)[]>([]);
  const [selectedViewpointId, setSelectedViewpointId] = useState<string | null>(null);
  const [hoveredViewpointId, setHoveredViewpointId] = useState<string | null>(null);
  const [arrivalLabel, setArrivalLabel] = useState<string | null>(null);
  const arrivalTimerRef = useRef<number | null>(null);

  // Repeatable Easter-egg message now renders directly below the 3D flag in HiddenGift.tsx

  // One-time guided cinematic Auto Tour state (preserves exact remaining dwell on pause)
  const [autoTourState, setAutoTourState] = useState<AutoTourState>('idle');
  const [tourIndex, setTourIndex] = useState(0);
  const autoTourStateRef = useRef<AutoTourState>('idle');
  const activeViewpointRef = useRef<string | null>(GWENS_PLATFORM_ID);
  const tourIndexRef = useRef(0);
  const tourTimerRef = useRef<number | null>(null);
  const isDwellingRef = useRef(false);
  const dwellStartAtRef = useRef(0);
  const remainingDwellMsRef = useRef(AUTO_TOUR_DWELL_MS);
  const [wanderPhase, setWanderPhase] = useState<WanderPhase>('hidden');
  const wanderTimerRef = useRef<number | null>(null);

  const clearWanderTimer = useCallback(() => {
    if (wanderTimerRef.current !== null) {
      window.clearTimeout(wanderTimerRef.current);
      wanderTimerRef.current = null;
    }
  }, []);

  const startWanderEndingSequence = useCallback(() => {
    clearWanderTimer();
    setWanderPhase('waiting');
    // 1. Settle camera at Gwen's Roadway -> 2. Smooth fade-in -> 3. Exact 4.0 s hold -> 4. Smooth fade-out
    wanderTimerRef.current = window.setTimeout(() => {
      setWanderPhase('appearing');
      wanderTimerRef.current = window.setTimeout(() => {
        setWanderPhase('visible');
        wanderTimerRef.current = window.setTimeout(() => {
          setWanderPhase('hiding');
          wanderTimerRef.current = window.setTimeout(() => {
            wanderTimerRef.current = null;
            setWanderPhase('hidden');
          }, WANDER_FADE_OUT_MS);
        }, WANDER_HOLD_MS);
      }, WANDER_FADE_IN_MS);
    }, WANDER_SETTLE_MS);
  }, [clearWanderTimer]);

  useEffect(() => {
    autoTourStateRef.current = autoTourState;
  }, [autoTourState]);

  useEffect(() => {
    activeViewpointRef.current = activeViewpointId;
  }, [activeViewpointId]);

  useEffect(() => {
    tourIndexRef.current = tourIndex;
  }, [tourIndex]);

  const clearTourTimer = useCallback(() => {
    if (tourTimerRef.current !== null) {
      window.clearTimeout(tourTimerRef.current);
      tourTimerRef.current = null;
    }
  }, []);

  const handleReady = useCallback(() => {
    setIsReady(true);
  }, []);

  const handleUserInteract = useCallback(() => {
    setHasInteracted(true);
  }, []);

  const triggerArrivalBanner = useCallback((vpId: string | null) => {
    if (arrivalTimerRef.current) {
      window.clearTimeout(arrivalTimerRef.current);
      arrivalTimerRef.current = null;
    }
    const vp =
      vpId === GWENS_PLATFORM_ID ? GWENS_PLATFORM_META : getViewpointById(vpId);
    if (!vp) {
      setArrivalLabel(null);
      return;
    }
    setArrivalLabel(vp.name);
    arrivalTimerRef.current = window.setTimeout(() => {
      setArrivalLabel(null);
      arrivalTimerRef.current = null;
    }, 3200);
  }, []);

  const advanceToTourIndex = useCallback(
    (idx: number) => {
      clearTourTimer();
      isDwellingRef.current = false;
      remainingDwellMsRef.current = AUTO_TOUR_DWELL_MS;
      const destId = AUTO_TOUR_DESTINATIONS[idx];
      if (!destId) return;
      tourIndexRef.current = idx;
      setTourIndex(idx);
      setActiveViewpointId(destId);
      setSelectedViewpointId(null);
      setHoveredViewpointId(null);
      setTransitionSignal((prev) => prev + 1);
    },
    [clearTourTimer]
  );

  const scheduleTourDwell = useCallback(
    (delayMs: number) => {
      clearTourTimer();
      isDwellingRef.current = true;
      dwellStartAtRef.current = Date.now();
      remainingDwellMsRef.current = delayMs;

      tourTimerRef.current = window.setTimeout(() => {
        tourTimerRef.current = null;
        isDwellingRef.current = false;
        if (autoTourStateRef.current !== 'playing') return;

        const nextIdx = tourIndexRef.current + 1;
        if (nextIdx >= AUTO_TOUR_DESTINATIONS.length) {
          // Final destination settled -> return to Gwen's Roadway start & trigger timed WANDER!!! sequence
          setAutoTourState('completed');
          autoTourStateRef.current = 'completed';
          setHistory([]);
          setSelectedViewpointId(null);
          setHoveredViewpointId(null);
          if (activeViewpointRef.current === GWENS_PLATFORM_ID) {
            setGwenResetSignal((prev) => prev + 1);
          } else {
            setActiveViewpointId(GWENS_PLATFORM_ID);
            setTransitionSignal((prev) => prev + 1);
          }
          startWanderEndingSequence();
          return;
        }
        advanceToTourIndex(nextIdx);
      }, delayMs);
    },
    [clearTourTimer, advanceToTourIndex, startWanderEndingSequence]
  );

  const pauseTourAndCaptureRemaining = useCallback(() => {
    if (isDwellingRef.current && tourTimerRef.current !== null) {
      const elapsed = Date.now() - dwellStartAtRef.current;
      remainingDwellMsRef.current = Math.max(0, remainingDwellMsRef.current - elapsed);
    }
    clearTourTimer();
    setAutoTourState('paused');
    autoTourStateRef.current = 'paused';
  }, [clearTourTimer]);

  // Gracefully pause Auto Tour if the visitor manually drags, zooms, or pinches
  const handleManualInterrupt = useCallback(() => {
    if (autoTourStateRef.current === 'playing') {
      pauseTourAndCaptureRemaining();
    }
  }, [pauseTourAndCaptureRemaining]);

  const handleStartAutoTour = useCallback(() => {
    clearTourTimer();
    clearWanderTimer();
    setWanderPhase('hidden');
    setHasInteracted(true);
    setHistory([]);
    setAutoTourState('playing');
    autoTourStateRef.current = 'playing';
    advanceToTourIndex(0);
  }, [clearTourTimer, clearWanderTimer, advanceToTourIndex]);

  const handlePauseAutoTour = useCallback(() => {
    if (autoTourStateRef.current !== 'playing') return;
    pauseTourAndCaptureRemaining();
  }, [pauseTourAndCaptureRemaining]);

  const handleResumeAutoTour = useCallback(() => {
    clearTourTimer();
    setAutoTourState('playing');
    autoTourStateRef.current = 'playing';

    if (isDwellingRef.current) {
      // Preserve exact current viewpoint and remaining dwell time
      scheduleTourDwell(Math.max(120, remainingDwellMsRef.current));
    } else {
      // Interrupted mid-flight: smoothly finish transition to current target viewpoint
      advanceToTourIndex(tourIndexRef.current);
    }
  }, [clearTourTimer, scheduleTourDwell, advanceToTourIndex]);

  const handleExitAutoTour = useCallback(() => {
    clearTourTimer();
    clearWanderTimer();
    setWanderPhase('hidden');
    isDwellingRef.current = false;
    remainingDwellMsRef.current = AUTO_TOUR_DWELL_MS;
    setAutoTourState('idle');
    autoTourStateRef.current = 'idle';
  }, [clearTourTimer, clearWanderTimer]);

  const handleEnterViewpoint = useCallback(
    (id: string) => {
      clearTourTimer();
      isDwellingRef.current = false;
      remainingDwellMsRef.current = AUTO_TOUR_DWELL_MS;
      if (autoTourStateRef.current === 'playing' || autoTourStateRef.current === 'completed') {
        setAutoTourState('idle');
        autoTourStateRef.current = 'idle';
      }
      if (id === activeViewpointId) {
        setSelectedViewpointId(null);
        setTransitionSignal((prev) => prev + 1);
        return;
      }
      setHistory((prev) => [...prev.slice(-8), activeViewpointId]);
      setActiveViewpointId(id);
      setSelectedViewpointId(null);
      setHoveredViewpointId(null);
      setHasInteracted(true);
      setTransitionSignal((prev) => prev + 1);
    },
    [activeViewpointId, clearTourTimer]
  );

  const handleReturnPrevious = useCallback(() => {
    if (history.length === 0) return;
    clearTourTimer();
    isDwellingRef.current = false;
    if (autoTourStateRef.current === 'playing') {
      pauseTourAndCaptureRemaining();
    }
    const prevId = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setActiveViewpointId(prevId);
    setSelectedViewpointId(null);
    setHoveredViewpointId(null);
    setTransitionSignal((prev) => prev + 1);
  }, [history, clearTourTimer, pauseTourAndCaptureRemaining]);

  const handleResetView = useCallback(() => {
    clearTourTimer();
    clearWanderTimer();
    setWanderPhase('hidden');
    isDwellingRef.current = false;
    remainingDwellMsRef.current = AUTO_TOUR_DWELL_MS;
    setAutoTourState('idle');
    autoTourStateRef.current = 'idle';
    setHistory([]);
    setSelectedViewpointId(null);
    setHoveredViewpointId(null);
    setArrivalLabel(null);

    // Reset View ALWAYS smoothly returns the visitor to Gwen's Roadway starting position
    if (activeViewpointId === GWENS_PLATFORM_ID) {
      setGwenResetSignal((prev) => prev + 1);
    } else {
      setActiveViewpointId(GWENS_PLATFORM_ID);
      setTransitionSignal((prev) => prev + 1);
    }
  }, [activeViewpointId, clearTourTimer, clearWanderTimer]);

  const handleTransitionComplete = useCallback(
    (vpId: string | null) => {
      triggerArrivalBanner(vpId);

      // Start the exact 4.3 s presentation dwell ONLY after arrival at the viewpoint
      if (autoTourStateRef.current === 'playing' && vpId !== null) {
        scheduleTourDwell(AUTO_TOUR_DWELL_MS);
      }
    },
    [triggerArrivalBanner, scheduleTourDwell]
  );

  useEffect(() => {
    return () => {
      clearTourTimer();
      clearWanderTimer();
      if (arrivalTimerRef.current) {
        window.clearTimeout(arrivalTimerRef.current);
      }
    };
  }, [clearTourTimer, clearWanderTimer]);

  // Keyboard shortcut: press R to return to the initial panoramic composition
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') {
        handleResetView();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleResetView]);

  const previousViewpointId =
    history.length > 0 ? history[history.length - 1] : null;

  return (
    <main className="experience-root">
      <SceneErrorBoundary>
        <Experience
          cameraMode={cameraMode}
          isMobile={isMobile}
          isPortrait={isPortrait}
          activeViewpointId={activeViewpointId}
          selectedViewpointId={selectedViewpointId}
          hoveredViewpointId={hoveredViewpointId}
          transitionSignal={transitionSignal}
          resetSignal={resetSignal}
          gwenResetSignal={gwenResetSignal}
          gwenMoveInputRef={gwenMoveInputRef}
          onReady={handleReady}
          onUserInteract={handleUserInteract}
          onManualInterrupt={handleManualInterrupt}
          onSelectViewpoint={setSelectedViewpointId}
          onHoverViewpoint={setHoveredViewpointId}
          onTransitionComplete={handleTransitionComplete}
        />
      </SceneErrorBoundary>

      <div className="viewport-vignette" aria-hidden="true" />

      <ExperienceUI
        visible={isReady && !showRotatePrompt}
        cameraMode={cameraMode}
        isTouch={isTouch}
        isMobile={isMobile}
        hasInteracted={hasInteracted}
        gwenMoveInputRef={gwenMoveInputRef}
        onGwenMoveInteract={handleUserInteract}
        activeViewpointId={activeViewpointId}
        previousViewpointId={previousViewpointId}
        hasPreviousViewpoint={history.length > 0}
        selectedViewpointId={selectedViewpointId}
        hoveredViewpointId={hoveredViewpointId}
        arrivalLabel={arrivalLabel}
        autoTourState={autoTourState}
        wanderPhase={wanderPhase}
        tourIndex={tourIndex}
        tourTotal={AUTO_TOUR_DESTINATIONS.length}
        onStartAutoTour={handleStartAutoTour}
        onPauseAutoTour={handlePauseAutoTour}
        onResumeAutoTour={handleResumeAutoTour}
        onExitAutoTour={handleExitAutoTour}
        onSelectViewpoint={setSelectedViewpointId}
        onEnterViewpoint={handleEnterViewpoint}
        onReturnPrevious={handleReturnPrevious}
        onResetView={handleResetView}
      />

      <RotateDeviceOverlay active={showRotatePrompt} isHandheld={isHandheld} />

      <LoadingScreen isReady={isReady} />
    </main>
  );
}

export default App;
