function NoFaceIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0">
      <circle cx="10" cy="8" r="4.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4 16.5c1.2-2.6 3.4-4 6-4s4.8 1.4 6 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M3 3l14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function MultipleFacesIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0">
      <circle cx="7" cy="7.5" r="3.4" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="13.2" cy="8.2" r="2.8" stroke="currentColor" strokeWidth="1.4" opacity="0.85" />
      <path d="M2.4 16c0.9-2.1 2.6-3.3 4.6-3.3s3.7 1.2 4.6 3.3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function MismatchIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0">
      <path
        d="M10 2.2 18 16H2L10 2.2Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M10 8v3.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="10" cy="13.4" r="0.9" fill="currentColor" />
    </svg>
  );
}

// Dark translucent pill (like a macOS notification banner) with a colored
// icon + subtle colored glow ring per severity, rather than a solid block
// of color - keeps things legible and calm against the dark card.
const ALERT_META = {
  no_face: {
    icon: NoFaceIcon,
    iconColor: "text-amber-400",
    ring: "ring-amber-400/25",
    defaultText: "No face detected",
  },
  multiple_faces: {
    icon: MultipleFacesIcon,
    iconColor: "text-amber-400",
    ring: "ring-amber-400/25",
    defaultText: "Multiple faces detected",
  },
  mismatch: {
    icon: MismatchIcon,
    iconColor: "text-rose-500",
    ring: "ring-rose-500/30",
    defaultText: "Identity mismatch",
  },
};

/**
 * Small non-blocking corner toast. Renders nothing when `alert` is null.
 * The three alert types are visually distinct (icon + accent color), and
 * this never covers the camera feed - it floats in the top-right corner of
 * the camera area only.
 */
export default function AlertToast({ alert }) {
  if (!alert) return null;
  const meta = ALERT_META[alert.type];
  if (!meta) return null;
  const Icon = meta.icon;

  return (
    <div className="absolute top-3 right-3 z-30 animate-toast-in pointer-events-none">
      <div
        className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-white/90 bg-black/70 backdrop-blur-md shadow-lg ring-1 ${meta.ring}`}
      >
        <span className={meta.iconColor}>
          <Icon />
        </span>
        <span>{alert.message || meta.defaultText}</span>
      </div>
    </div>
  );
}
