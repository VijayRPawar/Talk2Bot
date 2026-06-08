import VoiceWaveform from "./VoiceWaveform.jsx";

const LABELS = {
  idle: null,
  listening: "Listening…",
  processing: "Processing…",
  speaking: "AI Speaking…",
  thinking: "AI is thinking…",
};

export default function TutorStatusBar({ phase, waveLevel }) {
  const label = LABELS[phase];
  if (!label) return null;

  const isListen = phase === "listening";
  const isSpeak = phase === "speaking";

  return (
    <div
      className={`status-bar-enter mx-4 mb-2 flex items-center gap-3 rounded-2xl border px-4 py-2.5 backdrop-blur-md ai-speak-fade ${
        isSpeak
          ? "border-violet-400/30 bg-violet-950/50 shadow-lg shadow-violet-500/10"
          : "border-cyan-500/20 bg-cyan-950/40"
      }`}
    >
      <VoiceWaveform level={waveLevel} active={isListen || isSpeak} />
      <div className="min-w-0 flex-1">
        <p
          className={`text-xs font-semibold uppercase tracking-wider ${
            isSpeak ? "text-violet-300" : "text-cyan-300"
          }`}
        >
          {label}
        </p>
        {isListen && (
          <p className="text-[10px] text-slate-400">Pause briefly when finished — auto-sends</p>
        )}
        {isSpeak && <p className="text-[10px] text-violet-300/80">Playing tutor voice…</p>}
      </div>
      <span
        className={`h-2 w-2 rounded-full ${
          isSpeak
            ? "bg-violet-400 shadow-[0_0_12px_#a78bfa] animate-pulse"
            : "bg-cyan-400 shadow-[0_0_12px_#22d3ee] animate-pulse"
        }`}
      />
    </div>
  );
}
