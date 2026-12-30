import { useEffect, useState } from 'react';
import { getViewpointById, VIEWPOINTS } from '../camera/ViewpointConfig';
import { GWENS_PLATFORM_ID, GWENS_PLATFORM_META } from '../camera/gwensPlatformConfig';

interface ViewpointSelectorProps {
  isMobile?: boolean;
  activeViewpointId: string | null;
  previousViewpointId: string | null;
  hasPreviousViewpoint: boolean;
  selectedViewpointId: string | null;
  hoveredViewpointId: string | null;
  arrivalLabel: string | null;
  onSelect: (id: string | null) => void;
  onEnterViewpoint: (id: string) => void;
  onReturnPrevious: () => void;
}

export function ViewpointSelector({
  isMobile = false,
  activeViewpointId,
  previousViewpointId,
  hasPreviousViewpoint,
  selectedViewpointId,
  hoveredViewpointId,
  arrivalLabel,
  onSelect,
  onEnterViewpoint,
  onReturnPrevious,
}: ViewpointSelectorProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  // Close dropdown smoothly when Escape is pressed
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        onSelect(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onSelect]);

  // Show contextual preview card for the explicitly selected marker first, otherwise hovered marker
  const focusId = selectedViewpointId ?? (hoveredViewpointId !== activeViewpointId ? hoveredViewpointId : null);
  const focusViewpoint =
    focusId === GWENS_PLATFORM_ID ? GWENS_PLATFORM_META : getViewpointById(focusId);
  const previousViewpoint =
    previousViewpointId === GWENS_PLATFORM_ID
      ? GWENS_PLATFORM_META
      : getViewpointById(previousViewpointId);

  return (
    <>
      {/* Subtle transient arrival label after camera swoops onto a rooftop/viewpoint */}
      <div
        className={`arrival-indicator ${arrivalLabel ? 'is-visible' : ''}`}
        aria-live="polite"
      >
        <span className="arrival-eyebrow">Arrived</span>
        <span className="arrival-name">{arrivalLabel ?? ''}</span>
      </div>

      {/* Minimal contextual VIEW FROM HERE ↗ action when hovering or selecting a rooftop marker */}
      {focusViewpoint && !menuOpen && (
        <aside
          className={`viewpoint-prompt ${selectedViewpointId ? 'is-selected' : 'is-hovered'}`}
          aria-live="polite"
        >
          <span className="viewpoint-prompt-category">
            {focusViewpoint.categoryLabel}
          </span>
          <span className="viewpoint-prompt-name">{focusViewpoint.name}</span>
          {selectedViewpointId && focusViewpoint.id !== activeViewpointId && (
            <button
              type="button"
              className="view-from-here-btn"
              onClick={() => onEnterViewpoint(focusViewpoint.id)}
            >
              <span>View from here</span>
              <span aria-hidden="true">↗</span>
            </button>
          )}
          {selectedViewpointId && (
            <button
              type="button"
              className="viewpoint-dismiss-btn"
              onClick={() => onSelect(null)}
              aria-label="Close viewpoint prompt"
            >
              Dismiss
            </button>
          )}
        </aside>
      )}

      {/* Restrained bottom-right/top-right viewpoint toggle & list */}
      <div className="viewpoint-control-cluster">
        {hasPreviousViewpoint && (
          <button
            type="button"
            className="return-view-btn"
            onClick={onReturnPrevious}
            title={
              previousViewpoint
                ? `Return to ${previousViewpoint.name}`
                : 'Return to previous viewpoint'
            }
          >
            <span aria-hidden="true">←</span>
            <span>Return</span>
          </button>
        )}

        <div className="viewpoint-menu-wrap">
          {menuOpen && isMobile && (
            <button
              type="button"
              className="viewpoint-sheet-backdrop"
              aria-label="Close viewpoints menu"
              onClick={() => setMenuOpen(false)}
            />
          )}
          {menuOpen && (
            <nav
              className={`viewpoint-list ${isMobile ? 'is-mobile-sheet' : ''}`}
              aria-label="Selectable viewpoints"
            >
              {isMobile && (
                <div className="viewpoint-sheet-header">
                  <span className="viewpoint-sheet-handle" aria-hidden="true" />
                  <div className="viewpoint-sheet-title-row">
                    <span className="viewpoint-sheet-title">Viewpoints</span>
                    <button
                      type="button"
                      className="viewpoint-sheet-close"
                      aria-label="Close viewpoints"
                      onClick={() => setMenuOpen(false)}
                    >
                      ×
                    </button>
                  </div>
                </div>
              )}
              <div className={isMobile ? 'viewpoint-sheet-grid' : 'viewpoint-list-items'}>
                {VIEWPOINTS.map((vp) => {
                  const isActive = vp.id === activeViewpointId;
                  const isSelected = vp.id === selectedViewpointId;
                  return (
                    <button
                      key={vp.id}
                      type="button"
                      className={`viewpoint-list-item ${isActive ? 'is-active' : ''} ${
                        isSelected ? 'is-selected' : ''
                      }`}
                      onClick={() => {
                        onEnterViewpoint(vp.id);
                        setMenuOpen(false);
                      }}
                    >
                      <span className="viewpoint-item-meta">
                        <span className="viewpoint-item-name">{vp.name}</span>
                        <span className="viewpoint-item-cat">{vp.categoryLabel}</span>
                      </span>
                      <span className="viewpoint-item-arrow" aria-hidden="true">
                        {isActive ? '•' : '↗'}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className={`viewpoint-list-item ${
                    activeViewpointId === GWENS_PLATFORM_ID ? 'is-active' : ''
                  } ${selectedViewpointId === GWENS_PLATFORM_ID ? 'is-selected' : ''}`}
                  onClick={() => {
                    onEnterViewpoint(GWENS_PLATFORM_ID);
                    setMenuOpen(false);
                  }}
                >
                  <span className="viewpoint-item-meta">
                    <span className="viewpoint-item-name">{GWENS_PLATFORM_META.name}</span>
                    <span className="viewpoint-item-cat">{GWENS_PLATFORM_META.categoryLabel}</span>
                  </span>
                  <span className="viewpoint-item-arrow" aria-hidden="true">
                    {activeViewpointId === GWENS_PLATFORM_ID ? '•' : '↗'}
                  </span>
                </button>
              </div>
            </nav>
          )}

          <button
            type="button"
            className={`viewpoints-toggle-btn ${menuOpen ? 'is-open' : ''}`}
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
          >
            <span className="viewpoints-toggle-dot" aria-hidden="true" />
            <span>Viewpoints</span>
          </button>
        </div>
      </div>
    </>
  );
}
