interface ResetViewProps {
  onReset: () => void;
}

export function ResetView({ onReset }: ResetViewProps) {
  return (
    <button
      type="button"
      className="reset-view-btn"
      onClick={onReset}
      aria-label="Reset camera to default viewpoint"
      title="Reset view (R)"
    >
      <svg
        className="reset-view-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
        <path d="M3 3v5h5" />
      </svg>
      <span>Reset View</span>
    </button>
  );
}
