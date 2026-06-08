import AiAvatar from "./AiAvatar.jsx";

export default function ThinkingIndicator() {
  return (
    <div className="chat-bubble-in flex justify-start gap-3">
      <AiAvatar speaking={false} />
      <div className="neon-card max-w-[85%] rounded-2xl rounded-bl-md px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="typing-dots">
            <span />
            <span />
            <span />
          </div>
          <span className="text-sm text-slate-300">Your tutor is analyzing pronunciation…</span>
        </div>
      </div>
    </div>
  );
}
