const STATUS_STYLES = {
  monitoring: "bg-emerald-400 shadow-[0_0_10px_2px_rgba(52,211,153,0.7)]",
  warning: "bg-amber-400 shadow-[0_0_10px_2px_rgba(251,191,36,0.7)]",
  error: "bg-rose-500 shadow-[0_0_10px_2px_rgba(244,63,94,0.7)]",
  idle: "bg-slate-200 shadow-[0_0_6px_1px_rgba(226,232,240,0.5)]",
};

/** Small always-visible dot showing overall widget state. */
export default function StatusDot({ status = "idle" }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.idle;
  const shouldPulse = status === "monitoring";
  return <span className={`inline-block h-2.5 w-2.5 rounded-full ${style} ${shouldPulse ? "animate-pulse-soft" : ""}`} />;
}
