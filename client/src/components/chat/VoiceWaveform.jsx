const BARS = 12;

export default function VoiceWaveform({ level = 0, active }) {
  return (
    <div className="flex h-8 items-end justify-center gap-[3px]" aria-hidden>
      {Array.from({ length: BARS }, (_, i) => {
        const phase = (i / BARS) * Math.PI;
        const h = active
          ? 20 + Math.sin(phase + level * 10) * 14 + level * 22
          : 6;
        return (
          <span
            key={i}
            className={`w-[3px] rounded-full transition-all duration-150 ${
              active ? "bg-gradient-to-t from-cyan-500 to-violet-400" : "bg-slate-600"
            }`}
            style={{
              height: `${Math.min(32, Math.max(4, h))}px`,
              animationDelay: active ? `${i * 0.05}s` : "0s",
            }}
          />
        );
      })}
    </div>
  );
}
