import { useMemo } from "react";
import AiAvatar from "./AiAvatar.jsx";
import TypewriterText from "./TypewriterText.jsx";

function parseScore(score) {
  const n = parseInt(score, 10);
  return Number.isNaN(n) ? 0 : n;
}

function FeedbackSection({ icon, label, children, accent }) {
  return (
    <div className={`rounded-xl border p-3 ${accent}`}>
      <div className="mb-1.5 flex items-center gap-2">
        <span className="text-base" aria-hidden>
          {icon}
        </span>
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</span>
      </div>
      <div className="text-sm leading-relaxed text-slate-100">{children}</div>
    </div>
  );
}

export default function AssistantMessage({
  message,
  targetLanguage,
  isSpeaking,
  typewriterActive,
  onListen,
  formatTime,
}) {
  const fb = message.aiFeedback;
  const teacherText = fb?.teacherReply || message.content;
  const score = parseScore(fb?.pronunciationScore);
  const isExcellent = score >= 85;
  const needsWork = score > 0 && score < 70;

  const confidenceLabel = useMemo(() => {
    if (score >= 85) return { text: "High confidence — great flow!", className: "text-emerald-300" };
    if (score >= 70) return { text: "Good confidence — keep practicing!", className: "text-amber-300" };
    if (score > 0) return { text: "Building confidence — take your time.", className: "text-orange-300" };
    return null;
  }, [score]);

  const encouragement = useMemo(() => {
    if (!fb) return null;
    if (isExcellent) return "Excellent pronunciation! Keep up the great work.";
    if (needsWork && fb.pronunciation) {
      return (
        <div className="rounded-xl border border-amber-500/30 bg-amber-950/30 p-3 text-sm text-amber-100">
          <p className="font-semibold text-amber-200">Try saying:</p>
          <p className="mt-1 whitespace-pre-wrap font-mono text-cyan-100">{fb.pronunciation}</p>
          <p className="mt-2 text-xs text-amber-200/80">{fb.tips}</p>
        </div>
      );
    }
    return fb.tips ? (
      <p className="rounded-lg bg-emerald-950/30 px-3 py-2 text-sm text-emerald-200">{fb.tips}</p>
    ) : null;
  }, [fb, isExcellent, needsWork]);

  return (
    <div className="chat-bubble-in flex justify-start gap-2 sm:gap-3">
      <AiAvatar speaking={isSpeaking} size="md" />
      <div className="min-w-0 max-w-[min(100%,28rem)] flex-1">
        <div
          className={`neon-card relative overflow-hidden rounded-2xl rounded-bl-md px-4 py-3 ${
            isSpeaking ? "ai-bubble-speak" : ""
          }`}
        >
          {isSpeaking && <div className="sound-wave-bg pointer-events-none absolute inset-0 opacity-40" />}
          <div className="relative">
            {isSpeaking && (
              <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-semibold text-violet-200">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-400" />
                AI Speaking…
              </span>
            )}
            <TypewriterText
              text={teacherText}
              active={typewriterActive && isSpeaking}
              className="text-[15px] text-white"
            />
          </div>
        </div>

        {fb && !fb.aiUnavailable && (
          <div className="mt-3 space-y-2">
            {confidenceLabel && score > 0 && (
              <p className={`text-xs font-medium ${confidenceLabel.className}`}>
                {confidenceLabel.text}
              </p>
            )}
            {encouragement}
            <div className="grid gap-2 sm:grid-cols-1">
              <FeedbackSection
                icon="✓"
                label="Corrected"
                accent="border-emerald-500/25 bg-emerald-950/20"
              >
                {fb.corrected}
              </FeedbackSection>
              <FeedbackSection
                icon="🌐"
                label={`Translation · ${fb.targetLanguage || targetLanguage}`}
                accent="border-blue-500/25 bg-blue-950/20"
              >
                {fb.translation}
              </FeedbackSection>
              <FeedbackSection
                icon="🔊"
                label="Pronunciation"
                accent="border-violet-500/25 bg-violet-950/20"
              >
                <span className="whitespace-pre-wrap font-mono text-cyan-200">{fb.pronunciation}</span>
              </FeedbackSection>
              {fb.tips && !needsWork && (
                <FeedbackSection
                  icon="💡"
                  label="Tips"
                  accent="border-cyan-500/25 bg-cyan-950/20"
                >
                  {fb.tips}
                </FeedbackSection>
              )}
              {score > 0 && (
                <FeedbackSection
                  icon="⭐"
                  label="Pronunciation score"
                  accent={
                    isExcellent
                      ? "border-emerald-400/40 bg-emerald-950/30"
                      : needsWork
                        ? "border-orange-400/40 bg-orange-950/30"
                        : "border-amber-400/40 bg-amber-950/30"
                  }
                >
                  <div className="flex items-center gap-3">
                    <div className="score-ring relative h-12 w-12 flex-shrink-0">
                      <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
                        <circle
                          cx="18"
                          cy="18"
                          r="15"
                          fill="none"
                          stroke="rgba(255,255,255,0.1)"
                          strokeWidth="3"
                        />
                        <circle
                          cx="18"
                          cy="18"
                          r="15"
                          fill="none"
                          stroke={isExcellent ? "#34d399" : needsWork ? "#fb923c" : "#fbbf24"}
                          strokeWidth="3"
                          strokeDasharray={`${score} 100`}
                          strokeLinecap="round"
                        />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-white">
                        {score}
                      </span>
                    </div>
                    <span className={isExcellent ? "text-emerald-300" : needsWork ? "text-orange-300" : "text-amber-300"}>
                      {isExcellent ? "Excellent pronunciation!" : needsWork ? "Keep practicing — you're improving!" : "Good effort!"}
                    </span>
                  </div>
                </FeedbackSection>
              )}
            </div>
          </div>
        )}

        {fb?.aiUnavailable && (
          <div className="mt-2 rounded-xl border border-rose-500/20 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
            Tutor is temporarily offline. Tap retry on the notification below.
          </div>
        )}

        <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
          <span>{formatTime(message.createdAt)}</span>
          {fb && (
            <button
              type="button"
              onClick={onListen}
              className="listen-btn-glow rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-cyan-300 transition hover:bg-cyan-500/25"
            >
              <span className="speaker-pulse mr-1" aria-hidden>
                🔊
              </span>
              Replay voice
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
