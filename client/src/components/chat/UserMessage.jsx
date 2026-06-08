export default function UserMessage({ message, formatTime }) {
  return (
    <div className="chat-bubble-in flex justify-end">
      <div className="max-w-[min(100%,22rem)] rounded-2xl rounded-br-md bg-gradient-to-br from-blue-600 via-blue-500 to-violet-600 px-4 py-2.5 text-sm text-white shadow-lg shadow-blue-900/30">
        <p className="whitespace-pre-wrap leading-relaxed">{message.content}</p>
        <span className="mt-1 block text-right text-[10px] text-cyan-100/70">
          {formatTime(message.createdAt)}
        </span>
      </div>
    </div>
  );
}
