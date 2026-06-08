import { useEffect } from "react";

export default function Toast({ message, type = "error", onDismiss, onRetry, autoHideMs = 8000 }) {
  useEffect(() => {
    if (!message || !autoHideMs) return undefined;
    const t = setTimeout(() => onDismiss?.(), autoHideMs);
    return () => clearTimeout(t);
  }, [message, autoHideMs, onDismiss]);

  if (!message) return null;

  const styles =
    type === "error"
      ? "border-rose-400/30 bg-gradient-to-r from-rose-950/90 to-slate-900/90 shadow-rose-500/20"
      : "border-cyan-400/30 bg-gradient-to-r from-cyan-950/90 to-slate-900/90";

  return (
    <div
      role="alert"
      className={`toast-enter pointer-events-auto fixed bottom-24 left-1/2 z-[100] flex w-[min(92vw,420px)] -translate-x-1/2 items-start gap-3 rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-xl ${styles}`}
    >
      <span className="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-white/10 text-lg">
        {type === "error" ? "⚠" : "✓"}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-white">
          {type === "error" ? "Something went wrong" : "Notice"}
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-300">{message}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 rounded-lg bg-cyan-500/20 px-3 py-1 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/35"
          >
            Try again
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="flex-shrink-0 rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
        aria-label="Dismiss"
      >
        ×
      </button>
    </div>
  );
}
