import StatusDot from "./StatusDot";

/**
 * The floating card shell: dark frosted-glass surface, a macOS-style red
 * "traffic light" close button top-left, a centered title, and a status dot
 * top-right. This is what actually renders inside Electron's transparent,
 * frameless BrowserWindow (see electron/main.js).
 */
export default function WidgetCard({ title = "Identity Check", status = "idle", children }) {
  return (
    <div className="w-screen h-screen p-3 flex">
      <div className="relative flex flex-col w-full h-full rounded-card bg-gradient-to-b from-widget-bg2 to-widget-bg1 shadow-floating border border-white/10 overflow-hidden">
        {/* subtle top sheen, like a glass panel catching light */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-white/[0.06] to-transparent" />

        <div
          className="relative flex items-center px-4 py-3 shrink-0"
          style={{ WebkitAppRegion: "drag" }}
        >
          <button
            onClick={() => window.widgetAPI?.closeWindow()}
            style={{ WebkitAppRegion: "no-drag" }}
            className="group h-3.5 w-3.5 flex items-center justify-center rounded-full bg-[#ff5f57] hover:bg-[#ff4136] transition-colors shrink-0"
            aria-label="Close widget"
          >
            <svg
              viewBox="0 0 8 8"
              className="h-2 w-2 opacity-0 group-hover:opacity-100 transition-opacity"
              fill="none"
            >
              <path d="M1 1l6 6M7 1L1 7" stroke="#4d0000" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
          </button>

          <span className="flex-1 text-center text-[12.5px] font-medium tracking-wide text-white/70">
            {title}
          </span>

          <StatusDot status={status} />
        </div>

        <div className="relative flex-1 px-3 pb-3 min-h-0">{children}</div>
      </div>
    </div>
  );
}
