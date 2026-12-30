import { MutableRefObject } from 'react';
import { AutoTourState, WanderPhase } from '../../App';
import { CameraMode } from '../camera/cameraConfig';
import { getViewpointById } from '../camera/ViewpointConfig';
import { GWENS_PLATFORM_ID, GWENS_PLATFORM_META } from '../camera/gwensPlatformConfig';
import { GwenMoveInput } from '../camera/GwensPlatformCamera';
import { GwensMobilePad } from './GwensMobilePad';
import { ResetView } from './ResetView';
import { ViewpointSelector } from './ViewpointSelector';

interface ExperienceUIProps {
  visible: boolean;
  cameraMode: CameraMode;
  isTouch: boolean;
  isMobile: boolean;
  hasInteracted: boolean;
  gwenMoveInputRef: MutableRefObject<GwenMoveInput>;
  onGwenMoveInteract: () => void;
  activeViewpointId: string | null;
  previousViewpointId: string | null;
  hasPreviousViewpoint: boolean;
  selectedViewpointId: string | null;
  hoveredViewpointId: string | null;
  arrivalLabel: string | null;
  autoTourState: AutoTourState;
  wanderPhase: WanderPhase;
  tourIndex: number;
  tourTotal: number;
  onStartAutoTour: () => void;
  onPauseAutoTour: () => void;
  onResumeAutoTour: () => void;
  onExitAutoTour: () => void;
  onSelectViewpoint: (id: string | null) => void;
  onEnterViewpoint: (id: string) => void;
  onReturnPrevious: () => void;
  onResetView: () => void;
}

export function ExperienceUI({
  visible,
  cameraMode,
  isTouch,
  isMobile,
  hasInteracted,
  gwenMoveInputRef,
  onGwenMoveInteract,
  activeViewpointId,
  previousViewpointId,
  hasPreviousViewpoint,
  selectedViewpointId,
  hoveredViewpointId,
  arrivalLabel,
  autoTourState,
  wanderPhase,
  tourIndex,
  tourTotal,
  onStartAutoTour,
  onPauseAutoTour,
  onResumeAutoTour,
  onExitAutoTour,
  onSelectViewpoint,
  onEnterViewpoint,
  onReturnPrevious,
  onResetView,
}: ExperienceUIProps) {
  const activeViewpoint = getViewpointById(activeViewpointId);
  const isGwen = activeViewpointId === GWENS_PLATFORM_ID;
  const modeLabel = isGwen
    ? GWENS_PLATFORM_META.name
    : activeViewpoint
      ? activeViewpoint.name
      : cameraMode === 'discover'
        ? 'Discover'
        : 'Free Roam';

  return (
    <div className={`experience-ui ${visible ? 'is-visible' : ''}`}>
      <div className="ui-row">
        <header className="ui-title-block">
          <h1 className="ui-title">DREAM</h1>
          <p className="ui-subtitle">Brooklyn Bridge</p>
        </header>

        <div className="ui-mode-indicator" aria-label={`Active viewpoint: ${modeLabel}`}>
          <span className="ui-mode-dot" aria-hidden="true" />
          <span>{modeLabel}</span>
          {autoTourState !== 'idle' && (
            <span className="ui-tour-counter">
              {tourIndex + 1} / {tourTotal}
            </span>
          )}
        </div>
      </div>

      <ViewpointSelector
        isMobile={isMobile}
        activeViewpointId={activeViewpointId}
        previousViewpointId={previousViewpointId}
        hasPreviousViewpoint={hasPreviousViewpoint}
        selectedViewpointId={selectedViewpointId}
        hoveredViewpointId={hoveredViewpointId}
        arrivalLabel={arrivalLabel}
        onSelect={onSelectViewpoint}
        onEnterViewpoint={onEnterViewpoint}
        onReturnPrevious={onReturnPrevious}
      />

      {(wanderPhase === 'appearing' || wanderPhase === 'visible' || wanderPhase === 'hiding') && (
        <div
          className={`tour-wander-ending ${
            wanderPhase === 'appearing' || wanderPhase === 'visible' ? 'is-visible' : ''
          }`}
          role="status"
          aria-live="polite"
        >
          <span className="tour-wander-text">WANDER!!!</span>
        </div>
      )}

      {isGwen && (isTouch || isMobile) && (
        <GwensMobilePad
          moveInputRef={gwenMoveInputRef}
          onInteract={onGwenMoveInteract}
        />
      )}

      <div className="ui-row ui-row--bottom">
        <div
          className={`ui-explore-hint ${hasInteracted ? 'is-interacted' : ''} ${
            isGwen && (isTouch || isMobile) ? 'is-hidden-for-joystick' : ''
          }`}
        >
          <span className="ui-explore-label">
            {autoTourState === 'playing'
              ? 'Auto Tour'
              : autoTourState === 'paused'
                ? 'Tour Paused'
                : autoTourState === 'completed'
                  ? 'Tour Complete'
                  : 'Explore'}
          </span>
          <span className="ui-explore-detail">
            {autoTourState === 'playing'
              ? isTouch
                ? 'Touch to take control'
                : 'Drag or scroll to take control'
              : autoTourState === 'completed'
                ? isTouch
                  ? 'Drag to explore · Tap View Again'
                  : 'Drag to explore · Replay tour anytime'
                : isGwen
                  ? isTouch
                    ? 'Drag to look · Joystick to move'
                    : 'Drag to look · Arrow keys explore roadway'
                  : activeViewpoint?.controlStyle === 'perch'
                  ? isTouch
                    ? 'Drag to look · Pinch to zoom lens'
                    : 'Drag to look · Scroll to zoom lens'
                  : isTouch
                    ? 'Drag to orbit · Pinch to zoom'
                    : 'Drag to orbit · Scroll to zoom'}
          </span>
        </div>

        <div className="ui-bottom-actions">
          {autoTourState === 'idle' ? (
            <button
              type="button"
              className="auto-tour-btn"
              onClick={onStartAutoTour}
              aria-label="Start guided auto tour"
            >
              <span className="auto-tour-play-icon" aria-hidden="true" />
              <span>Auto Tour</span>
            </button>
          ) : autoTourState === 'completed' ? (
            <>
              <button
                type="button"
                className="auto-tour-btn is-active"
                onClick={onStartAutoTour}
                aria-label="Replay guided auto tour from the beginning"
              >
                <span className="auto-tour-play-icon" aria-hidden="true" />
                <span>View Again</span>
              </button>
              <button
                type="button"
                className="auto-tour-exit-btn"
                onClick={onExitAutoTour}
                aria-label="Dismiss tour controls"
              >
                <span>Exit</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`auto-tour-btn ${autoTourState === 'playing' ? 'is-active' : ''}`}
                onClick={
                  autoTourState === 'playing' ? onPauseAutoTour : onResumeAutoTour
                }
                aria-label={autoTourState === 'playing' ? 'Pause auto tour' : 'Resume auto tour'}
              >
                <span>{autoTourState === 'playing' ? 'Pause' : 'Resume'}</span>
              </button>
              <button
                type="button"
                className="auto-tour-exit-btn"
                onClick={onExitAutoTour}
                aria-label="Exit auto tour"
              >
                <span>Exit</span>
              </button>
            </>
          )}
          <ResetView onReset={onResetView} />
        </div>
      </div>
    </div>
  );
}
