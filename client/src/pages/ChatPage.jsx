import { useCallback, useEffect, useRef, useState } from "react";
import {
  clearAllChats,
  createChat,
  deleteChat,
  fetchChats,
  fetchMessages,
  sendChatMessage,
} from "../services/api.js";
import AssistantMessage from "../components/chat/AssistantMessage.jsx";
import ThinkingIndicator from "../components/chat/ThinkingIndicator.jsx";
import TutorStatusBar from "../components/chat/TutorStatusBar.jsx";
import UserMessage from "../components/chat/UserMessage.jsx";
import Modal from "../components/ui/Modal.jsx";
import Toast from "../components/ui/Toast.jsx";
import { useVoiceInput } from "../hooks/useVoiceInput.js";
import {
  getAiSpeechSegments,
  initSpeechSynthesis,
  loadReadAloudPreference,
  localeForLanguage,
  saveReadAloudPreference,
  speakSequence,
  stopSpeaking,
  UNSUPPORTED_SPEECH_MESSAGE,
} from "../utils/speech.js";
import VoiceWaveform from "../components/chat/VoiceWaveform.jsx";

const ACTIVE_CHAT_KEY = "talk2bot_active_chat_id";

const LANGUAGE_OPTIONS = [
  { label: "English", value: "English" },
  { label: "Hindi", value: "Hindi" },
  { label: "French", value: "French" },
  { label: "Spanish", value: "Spanish" },
  { label: "German", value: "German" },
];

function formatTime(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function chatLabel(chat) {
  if (chat.title) return chat.title;
  if (chat.mode === "scenario" && chat.scenario) {
    return `${chat.scenario.charAt(0).toUpperCase()}${chat.scenario.slice(1)}`;
  }
  return "Casual";
}

export default function ChatPage() {
  const [chats, setChats] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState("");
  const [retryAction, setRetryAction] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [newMode, setNewMode] = useState("casual");
  const [scenario, setScenario] = useState("daily");
  const [targetLanguage, setTargetLanguage] = useState("English");
  const [speakingMode, setSpeakingMode] = useState(false);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [readAloud, setReadAloud] = useState(() => loadReadAloudPreference());
  const [aiWaveLevel, setAiWaveLevel] = useState(0.5);
  const [showClearAll, setShowClearAll] = useState(false);
  const [removingIds, setRemovingIds] = useState(() => new Set());

  const bottomRef = useRef(null);
  const speakingModeRef = useRef(false);
  const sendingRef = useRef(false);
  const activeIdRef = useRef(null);
  const readAloudRef = useRef(readAloud);
  const targetLanguageRef = useRef(targetLanguage);
  const lastSendRef = useRef(null);

  speakingModeRef.current = speakingMode;
  sendingRef.current = sending;
  activeIdRef.current = activeId;
  readAloudRef.current = readAloud;
  targetLanguageRef.current = targetLanguage;

  useEffect(() => {
    initSpeechSynthesis();
  }, []);

  useEffect(() => {
    if (!aiSpeaking) {
      setAiWaveLevel(0);
      return undefined;
    }
    const id = setInterval(() => setAiWaveLevel(0.35 + Math.random() * 0.65), 140);
    return () => clearInterval(id);
  }, [aiSpeaking]);

  const activeLocale = localeForLanguage(targetLanguage);

  const voice = useVoiceInput({
    lang: activeLocale,
    onFinalTranscript: (text) => {
      try {
        const trimmed = text?.trim();
        if (!trimmed) return;
        setInput(trimmed);
        if (speakingModeRef.current) {
          lastSendRef.current?.(trimmed);
        }
      } catch (err) {
        console.error("handleVoiceFinal:", err);
      }
    },
    onError: (msg) => setToast(msg),
    enabled: Boolean(activeId),
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await fetchChats();
        if (cancelled) return;
        setChats(list);
        const saved = localStorage.getItem(ACTIVE_CHAT_KEY);
        const savedValid = saved && list.some((c) => c._id === saved);
        setActiveId((c) => c || (savedValid ? saved : null) || list[0]?._id || null);
      } catch (err) {
        console.error("fetchChats:", err);
        if (!cancelled) setToast("Could not load conversations");
      } finally {
        if (!cancelled) setLoadingList(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoadingMessages(true);
      try {
        const msgs = await fetchMessages(activeId);
        if (!cancelled) setMessages(msgs);
      } catch (err) {
        console.error("fetchMessages:", err);
        if (!cancelled) setToast("Could not load messages");
      } finally {
        if (!cancelled) setLoadingMessages(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeId]);

  useEffect(() => {
    try {
      if (activeId) localStorage.setItem(ACTIVE_CHAT_KEY, activeId);
      else localStorage.removeItem(ACTIVE_CHAT_KEY);
    } catch {
      /* ignore */
    }
  }, [activeId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending, aiSpeaking, voice.transcript]);

  useEffect(
    () => () => {
      voice.stop();
      stopSpeaking();
    },
    [voice]
  );

  const sessionPhase = (() => {
    if (sending) return "thinking";
    if (aiSpeaking) return "speaking";
    if (voice.isProcessing) return "processing";
    if (voice.isListening) return "listening";
    return "idle";
  })();

  const speakTeacherReply = useCallback((feedback, msgId, onDone) => {
    try {
      if (!readAloudRef.current) {
        onDone?.();
        return;
      }

      const segments = getAiSpeechSegments(feedback);
      if (!segments.length) {
        onDone?.();
        return;
      }

      setSpeakingMsgId(msgId);
      setAiSpeaking(true);

      speakSequence(segments, targetLanguageRef.current, {
        onStart: () => {
          setAiSpeaking(true);
          setSpeakingMsgId(msgId);
        },
        onEnd: () => {
          setAiSpeaking(false);
          setSpeakingMsgId(null);
          onDone?.();
        },
        onError: (err) => {
          console.error("speakTeacherReply:", err?.error || err);
          setAiSpeaking(false);
          setSpeakingMsgId(null);
          setToast("Voice playback unavailable.");
          onDone?.();
        },
      }).catch((err) => {
        console.error("speakTeacherReply promise:", err);
        setAiSpeaking(false);
        setSpeakingMsgId(null);
        onDone?.();
      });
    } catch (err) {
      console.error("speakTeacherReply:", err);
      setAiSpeaking(false);
      setSpeakingMsgId(null);
      onDone?.();
    }
  }, []);

  const maybeRestartMic = useCallback(() => {
    try {
      if (speakingModeRef.current && activeIdRef.current && !sendingRef.current) {
        setTimeout(() => voice.start(), 800);
      }
    } catch (err) {
      console.error("maybeRestartMic:", err);
    }
  }, [voice]);

  const handleSend = useCallback(
    async (textOverride, e) => {
      e?.preventDefault();
      initSpeechSynthesis();
      const text = (textOverride ?? input ?? voice.transcript).trim();
      if (!activeId || !text || sending) return;

      setInput("");
      voice.setProcessing(true);
      voice.stop();
      setSending(true);
      setToast("");
      stopSpeaking(); // stop any in-progress tutor speech when user sends

      const tmpId = `tmp-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        { _id: tmpId, role: "user", content: text, createdAt: new Date().toISOString() },
      ]);

      try {
        const { userMessage, assistantMessage, aiUnavailable } = await sendChatMessage(
          activeId,
          text,
          targetLanguage,
          speakingModeRef.current
        );
        setMessages((prev) => {
          const rest = prev.filter((m) => m._id !== tmpId);
          return [...rest, userMessage, assistantMessage];
        });

        if (aiUnavailable) {
          setToast("AI is temporarily unavailable. Please try again.");
          setRetryAction(() => () => handleSend(text));
        }

        const fb = assistantMessage.aiFeedback;
        if (readAloudRef.current && fb && !aiUnavailable) {
          setTimeout(() => {
            try {
              speakTeacherReply(fb, assistantMessage._id, maybeRestartMic);
            } catch (err) {
              console.error("speak after send:", err);
              maybeRestartMic();
            }
          }, 80);
        } else {
          maybeRestartMic();
        }

        try {
          setChats(await fetchChats());
        } catch (err) {
          console.error("fetchChats after send:", err);
        }
      } catch (err) {
        console.error("sendChatMessage:", err);
        setMessages((prev) => prev.filter((m) => m._id !== tmpId));
        setInput(text);
        setToast(err.response?.data?.message || "Could not reach your tutor. Please try again.");
        setRetryAction(() => () => handleSend(text));
      } finally {
        setSending(false);
        voice.setProcessing(false);
      }
    },
    [activeId, input, sending, targetLanguage, voice, speakTeacherReply, maybeRestartMic]
  );

  lastSendRef.current = handleSend;

  useEffect(() => {
    try {
      if (voice.transcript) {
        setInput(voice.transcript);
      }
    } catch (err) {
      console.error("transcript sync:", err);
    }
  }, [voice.transcript]);

  async function handleNewChat() {
    try {
      const body = newMode === "scenario" ? { mode: "scenario", scenario } : { mode: "casual" };
      const chat = await createChat(body);
      setChats((prev) => [chat, ...prev]);
      setActiveId(chat._id);
      setMessages([]);
      setShowNew(false);
    } catch (err) {
      console.error("createChat:", err);
      setToast("Could not create a new chat");
    }
  }

  function toggleMic() {
    try {
      initSpeechSynthesis();
      if (voice.unsupported) {
        voice.setUnsupported(true);
        return;
      }
      if (voice.isListening) {
        voice.stop();
      } else {
        const r = voice.start();
        if (r?.error === "unsupported") voice.setUnsupported(true);
      }
    } catch (err) {
      console.error("toggleMic:", err);
      setToast("Microphone error. Please try again.");
    }
  }

  function handleReadAloudChange(enabled) {
    setReadAloud(enabled);
    saveReadAloudPreference(enabled);
    if (!enabled) stopSpeaking();
  }

  async function handleDeleteChat(id, e) {
    e?.stopPropagation();
    if (!window.confirm("Delete this conversation?")) return;
    setRemovingIds((prev) => new Set(prev).add(id));
    const wasActive = activeId === id;
    setChats((prev) => {
      const next = prev.filter((c) => c._id !== id);
      if (wasActive) {
        setActiveId(next[0]?._id || null);
        setMessages([]);
      }
      return next;
    });
    try {
      await deleteChat(id);
    } catch (err) {
      console.error("deleteChat:", err);
      setToast("Could not delete chat");
      try {
        const list = await fetchChats();
        setChats(list);
      } catch {
        /* ignore */
      }
    } finally {
      setRemovingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  async function handleClearAllChats() {
    setShowClearAll(false);
    const prev = chats;
    setChats([]);
    setActiveId(null);
    setMessages([]);
    localStorage.removeItem(ACTIVE_CHAT_KEY);
    try {
      await clearAllChats();
      setToast("");
    } catch (err) {
      console.error("clearAllChats:", err);
      setChats(prev);
      setToast("Could not clear conversations");
    }
  }

  function toggleSpeakingMode() {
    try {
      const next = !speakingMode;
      setSpeakingMode(next);
      if (next) {
        handleReadAloudChange(true);
        if (activeId && !sending && !aiSpeaking) {
          setTimeout(() => voice.start(), 400);
        }
      } else {
        voice.stop();
      }
    } catch (err) {
      console.error("toggleSpeakingMode:", err);
    }
  }

  const activeChat = chats.find((c) => c._id === activeId);

  return (
    <>
      <Toast
        message={toast}
        onDismiss={() => {
          setToast("");
          setRetryAction(null);
        }}
        onRetry={retryAction}
      />

      <Modal
        open={showClearAll}
        title="Clear all chats?"
        onClose={() => setShowClearAll(false)}
        actions={
          <>
            <button
              type="button"
              onClick={() => setShowClearAll(false)}
              className="rounded-xl px-4 py-2 text-sm text-slate-300 hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleClearAllChats}
              className="rounded-xl bg-rose-600/90 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500"
            >
              Delete all
            </button>
          </>
        }
      >
        <p>Are you sure you want to delete all chats?</p>
        <p className="mt-2 text-sm text-slate-400">This cannot be undone.</p>
      </Modal>

      <Modal
        open={voice.unsupported}
        title="Voice not supported"
        onClose={() => voice.setUnsupported(false)}
        actions={
          <button
            type="button"
            onClick={() => voice.setUnsupported(false)}
            className="gradient-btn rounded-xl px-4 py-2 text-sm text-white"
          >
            Got it
          </button>
        }
      >
        <p>{UNSUPPORTED_SPEECH_MESSAGE}</p>
        <p className="mt-2 text-sm text-slate-400">
          Open this app in Google Chrome on localhost or HTTPS, then allow microphone access.
        </p>
      </Modal>

      <div className="chat-shell glass-card fade-up flex h-[calc(100vh-8rem)] min-h-[540px] flex-col overflow-hidden rounded-3xl border-cyan-500/10 lg:flex-row">
        <aside className="flex w-full flex-shrink-0 flex-col border-b border-cyan-500/10 lg:w-72 lg:border-b-0 lg:border-r xl:w-80">
          <div className="border-b border-cyan-500/10 bg-gradient-to-r from-cyan-950/30 to-violet-950/20 p-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="bg-gradient-to-r from-cyan-300 to-violet-300 bg-clip-text text-sm font-bold text-transparent">
                  Talk2Bot
                </h2>
                <p className="text-[10px] text-slate-400">Premium AI Speaking Tutor</p>
              </div>
              <button
                type="button"
                onClick={() => setShowNew(true)}
                className="gradient-btn rounded-xl px-3 py-1.5 text-xs font-semibold text-white"
              >
                + New
              </button>
            </div>
          </div>
          {chats.length > 0 && (
            <div className="border-b border-cyan-500/10 px-3 py-2">
              <button
                type="button"
                onClick={() => setShowClearAll(true)}
                className="w-full rounded-lg border border-rose-500/25 bg-rose-950/20 px-3 py-1.5 text-[11px] font-medium text-rose-300 transition hover:bg-rose-950/40"
              >
                Clear All Chats
              </button>
            </div>
          )}
          <div className="flex-1 overflow-y-auto p-2">
            {loadingList ? (
              <div className="flex justify-center p-6">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
              </div>
            ) : chats.length === 0 ? (
              <div className="chat-empty-state flex flex-col items-center justify-center px-4 py-10 text-center">
                <div className="mb-3 h-12 w-12 rounded-full bg-gradient-to-br from-cyan-500/20 to-violet-500/20" />
                <p className="text-sm font-medium text-slate-300">Start a new conversation</p>
                <p className="mt-1 text-[11px] text-slate-500">Tap + New to begin practicing</p>
              </div>
            ) : (
              <ul className="space-y-1">
                {chats.map((c) => (
                  <li
                    key={c._id}
                    className={`chat-list-item ${removingIds.has(c._id) ? "chat-list-item-exit" : "chat-list-item-enter"}`}
                  >
                    <div
                      className={`group flex w-full items-center gap-1 rounded-xl transition-all duration-200 ${
                        activeId === c._id
                          ? "sidebar-chat-active bg-cyan-500/15 ring-1 ring-cyan-400/40"
                          : "hover:bg-white/5"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveId(c._id)}
                        className="min-w-0 flex-1 px-3 py-2.5 text-left"
                      >
                        <span className="block truncate text-sm font-medium text-slate-100">
                          {chatLabel(c)}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {c.mode === "scenario" ? "Scenario" : "Practice"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteChat(c._id, e)}
                        className="mr-2 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-slate-500 opacity-0 transition hover:bg-rose-500/20 hover:text-rose-300 group-hover:opacity-100"
                        aria-label={`Delete ${chatLabel(c)}`}
                      >
                        🗑
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        <section className="relative flex min-w-0 flex-1 flex-col">
          <div className="border-b border-cyan-500/10 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  {activeChat ? chatLabel(activeChat) : "Your tutor awaits"}
                </h2>
                <p className="text-xs text-slate-400">Live pronunciation • natural conversation</p>
              </div>
              <button
                type="button"
                onClick={toggleSpeakingMode}
                className={`rounded-full border px-4 py-1.5 text-xs font-bold transition ${
                  speakingMode ? "mode-pill-active text-cyan-100" : "border-white/15 text-slate-400 hover:border-cyan-500/30"
                }`}
              >
                {speakingMode ? "● Live Speaking" : "Enable Live Speaking"}
              </button>
            </div>
          </div>

          <TutorStatusBar
            phase={sessionPhase}
            waveLevel={aiSpeaking ? aiWaveLevel : voice.waveLevel}
          />

          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 space-y-4 overflow-y-auto px-3 py-4 sm:px-5">
              {!activeId && (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="mb-4 h-20 w-20 rounded-full bg-gradient-to-br from-cyan-500/30 to-violet-600/30 blur-xl" />
                  <p className="text-sm font-medium text-slate-300">Start a new conversation</p>
                  <p className="mt-1 text-xs text-slate-500">Create a chat from the sidebar to begin</p>
                </div>
              )}
              {activeId && loadingMessages && (
                <div className="flex justify-center py-12">
                  <div className="h-10 w-10 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
                </div>
              )}
              {activeId &&
                !loadingMessages &&
                messages.map((m) =>
                  m.role === "user" ? (
                    <UserMessage key={m._id} message={m} formatTime={formatTime} />
                  ) : (
                    <AssistantMessage
                      key={m._id}
                      message={m}
                      targetLanguage={targetLanguage}
                      isSpeaking={aiSpeaking && speakingMsgId === m._id}
                      typewriterActive={aiSpeaking && speakingMsgId === m._id}
                      onListen={() => {
                        try {
                          speakTeacherReply(m.aiFeedback, m._id);
                        } catch (err) {
                          console.error("replay voice:", err);
                          setToast("Could not play voice.");
                        }
                      }}
                      formatTime={formatTime}
                    />
                  )
                )}
              {sending && <ThinkingIndicator />}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={(e) => handleSend(undefined, e)}
              className="border-t border-cyan-500/10 bg-slate-950/60 p-3 backdrop-blur-xl sm:p-4"
            >
              {(voice.isListening || voice.isProcessing) && (
                <div className="mb-3 flex flex-col items-center gap-1">
                  <VoiceWaveform level={voice.waveLevel} active={voice.isListening} />
                  {voice.isListening && (
                    <span className="text-[10px] font-medium text-cyan-300/90">Listening…</span>
                  )}
                </div>
              )}
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <select
                  value={targetLanguage}
                  onChange={(e) => setTargetLanguage(e.target.value)}
                  className="rounded-lg border border-cyan-500/20 bg-slate-900/80 px-2 py-1 text-white"
                >
                  {LANGUAGE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-cyan-500/20 bg-cyan-500/5 px-2.5 py-1 transition hover:bg-cyan-500/15">
                <input
                  type="checkbox"
                  checked={readAloud}
                  onChange={(e) => handleReadAloudChange(e.target.checked)}
                  className="accent-cyan-400"
                />
                <span className={`flex items-center gap-1 ${readAloud ? "text-cyan-300" : "text-slate-500"}`}>
                  <span className={readAloud ? "speaker-pulse text-sm" : "text-sm"} aria-hidden>
                    🔊
                  </span>
                  Read replies aloud
                </span>
              </label>
              </div>
              <div className="flex gap-2">
                <div className="relative flex-shrink-0">
                  {voice.isListening && (
                    <span
                      className="ai-ring-pulse pointer-events-none absolute inset-0 rounded-2xl border-2 border-cyan-400/60"
                      aria-hidden
                    />
                  )}
                  <button
                    type="button"
                    onClick={toggleMic}
                    disabled={!activeId || sending || aiSpeaking}
                    className={`relative flex h-14 w-14 items-center justify-center rounded-2xl border-2 text-xl transition ${
                      voice.isListening
                        ? "mic-glow-active border-cyan-400 bg-cyan-500/20"
                        : "border-cyan-500/25 bg-gradient-to-br from-slate-800 to-slate-900 hover:border-cyan-400/50"
                    } disabled:opacity-40`}
                    aria-label={voice.isListening ? "Stop listening" : "Start microphone"}
                  >
                    {voice.isListening ? (
                      <span className="h-4 w-4 animate-pulse rounded bg-rose-400" />
                    ) : (
                      <span className={speakingMode ? "speaker-pulse" : ""}>🎤</span>
                    )}
                  </button>
                </div>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => {
                    setInput(e.target.value);
                    voice.setTranscriptExternal(e.target.value);
                  }}
                  placeholder={
                    speakingMode
                      ? "Speak naturally — live mode auto-sends when you pause"
                      : "Type or tap mic…"
                  }
                  disabled={!activeId || sending}
                  className="soft-input min-w-0 flex-1 rounded-2xl px-4 py-3 text-sm text-white"
                />
                <button
                  type="submit"
                  disabled={!activeId || sending || !input.trim()}
                  className="gradient-btn rounded-2xl px-5 py-3 text-sm font-bold text-white disabled:opacity-40"
                >
                  Send
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
          <div className="neon-card w-full max-w-md rounded-3xl p-6 modal-enter">
            <h3 className="text-xl font-bold text-white">New lesson</h3>
            <div className="mt-4 flex gap-2">
              {["casual", "scenario"].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setNewMode(m)}
                  className={`flex-1 rounded-xl border py-2.5 text-sm capitalize ${
                    newMode === m ? "mode-pill-active" : "border-white/15"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            {newMode === "scenario" && (
              <select
                value={scenario}
                onChange={(e) => setScenario(e.target.value)}
                className="soft-input mt-4 w-full rounded-xl px-3 py-2 text-white"
              >
                <option value="interview">Interview</option>
                <option value="travel">Travel</option>
                <option value="daily">Daily conversation</option>
              </select>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 text-slate-300">
                Cancel
              </button>
              <button type="button" onClick={handleNewChat} className="gradient-btn rounded-xl px-5 py-2 text-white">
                Start
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
