export default function AiAvatar({ speaking, size = "md" }) {
  const dim = size === "lg" ? "h-16 w-16" : "h-12 w-12";
  const ring = size === "lg" ? "h-24 w-24" : "h-20 w-20";

  return (
    <div className={`relative flex flex-shrink-0 items-center justify-center ${dim}`}>
      {speaking && (
        <>
          <span className={`ai-ring-pulse absolute ${ring} rounded-full border border-cyan-400/40`} />
          <span
            className={`ai-ring-pulse absolute ${ring} rounded-full border border-violet-400/30`}
            style={{ animationDelay: "0.4s" }}
          />
        </>
      )}
      <div
        className={`relative z-10 ${dim} rounded-full bg-gradient-to-br from-cyan-400 via-blue-500 to-violet-600 shadow-lg shadow-cyan-500/40 ${
          speaking ? "ai-orb-speak" : "ai-orb-idle"
        }`}
      >
        <div className="absolute inset-[18%] rounded-full bg-white/25 blur-sm" />
        <div className="absolute inset-0 flex items-center justify-center text-lg font-bold text-white/90">
          AI
        </div>
      </div>
      {speaking && (
        <div className="absolute -right-1 -top-1 flex gap-0.5">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="h-1.5 w-1.5 rounded-full bg-cyan-300"
              style={{ animation: `soundRipple 1s ease-in-out ${i * 0.15}s infinite` }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
