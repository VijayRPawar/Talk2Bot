import { useEffect, useState } from "react";
import { fetchTodayWord, learnWord } from "../services/api.js";
import { speakText } from "../utils/speech.js";
import { getLocalWordOfDay } from "../utils/wordOfDay.js";
import { useAuth } from "../context/useAuth.jsx";

export default function WordOfDayPage() {
  const { refreshUser } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const local = getLocalWordOfDay();
      try {
        const apiWord = await fetchTodayWord();
        if (cancelled) return;
        setData({
          word: apiWord.word,
          meaning: apiWord.meaning,
          example: apiWord.example,
          pronunciation: apiWord.pronunciation || local.pronunciation,
          date: apiWord.date || local.date,
          isFallback: apiWord.isFallback,
        });
      } catch (err) {
        console.error("fetchTodayWord:", err);
        if (!cancelled) setData({ ...local, isFallback: true });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleLearn() {
    if (!data?.word) return;
    setSaving(true);
    setSavedMsg("");
    try {
      await learnWord(data.word);
      await refreshUser();
      setSavedMsg("Added to your learned words.");
    } catch (err) {
      console.error("learnWord:", err);
      setSavedMsg("Could not save — try again.");
    } finally {
      setSaving(false);
    }
  }

  function pronounce() {
    if (!data?.word) return;
    setSpeaking(true);
    const line = `${data.word}. ${data.pronunciation || ""}. ${data.meaning}. For example: ${data.example}`;
    speakText(line, "English", {
      onEnd: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
  }

  if (loading) {
    return (
      <div className="flex min-h-[360px] flex-col items-center justify-center gap-4">
        <div className="relative">
          <div className="h-14 w-14 animate-spin rounded-full border-2 border-cyan-400 border-t-transparent" />
          <div className="absolute inset-0 rounded-full bg-cyan-400/20 blur-xl" />
        </div>
        <p className="text-sm text-slate-400">Preparing today&apos;s word…</p>
      </div>
    );
  }

  if (!data) {
    return <p className="text-center text-slate-400">No word available</p>;
  }

  return (
    <div className="mx-auto max-w-2xl fade-up px-2">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-400">Daily vocabulary</p>
      <h1 className="mt-2 text-3xl font-extrabold text-white sm:text-4xl">Word of the day</h1>
      <p className="mt-1 text-sm text-slate-400">{data.date} · refreshes at midnight UTC</p>

      <article className="word-card-glow neon-card relative mt-8 overflow-hidden rounded-3xl p-8 sm:p-10">
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-12 -left-12 h-40 w-40 rounded-full bg-cyan-500/15 blur-3xl" />

        <div className="relative">
          <span className="inline-flex rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
            Today
          </span>
          <h2 className="mt-4 bg-gradient-to-r from-white via-cyan-100 to-violet-200 bg-clip-text text-5xl font-black text-transparent sm:text-6xl">
            {data.word}
          </h2>
          {data.pronunciation && (
            <p className="mt-3 font-mono text-lg tracking-wide text-violet-300">{data.pronunciation}</p>
          )}
          <p className="mt-5 text-lg leading-relaxed text-slate-200">{data.meaning}</p>
          <blockquote className="mt-8 rounded-2xl border border-violet-500/20 bg-violet-950/25 px-5 py-4">
            <p className="text-xs font-semibold uppercase text-violet-300/80">Example</p>
            <p className="mt-2 text-base italic leading-relaxed text-slate-300">&ldquo;{data.example}&rdquo;</p>
          </blockquote>

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={pronounce}
              disabled={speaking}
              className={`flex items-center gap-2 rounded-2xl border px-5 py-2.5 text-sm font-semibold transition ${
                speaking
                  ? "mic-glow-active border-cyan-400 bg-cyan-500/20 text-cyan-100"
                  : "border-cyan-500/30 bg-cyan-500/10 text-white hover:bg-cyan-500/20"
              }`}
            >
              <span aria-hidden>{speaking ? "🔊" : "🎧"}</span>
              {speaking ? "Speaking…" : "Hear pronunciation"}
            </button>
            <button
              type="button"
              onClick={handleLearn}
              disabled={saving}
              className="gradient-btn rounded-2xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? "Saving…" : "Mark as learned"}
            </button>
          </div>
          {savedMsg && (
            <p className="toast-enter mt-4 text-sm text-emerald-300">{savedMsg}</p>
          )}
        </div>
      </article>
    </div>
  );
}
