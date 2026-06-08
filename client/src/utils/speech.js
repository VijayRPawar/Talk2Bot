export const LANGUAGE_LOCALES = {
  English: "en-US",
  Spanish: "es-ES",
  French: "fr-FR",
  German: "de-DE",
  Hindi: "hi-IN",
};

export const READ_ALOUD_STORAGE_KEY = "talk2bot_read_aloud";
export const SPEAK_CANCEL_DELAY_MS = 200;

const FEMALE_VOICE_HINT =
  /female|woman|zira|samantha|victoria|karen|moira|tessa|fiona|ellen|paulina|heera|lekha|sweta|anna|hortense|marie|google.*english/i;

let voicesCache = [];
let voicesPromise = null;
let resumeIntervalId = null;

export function localeForLanguage(language) {
  return LANGUAGE_LOCALES[language] || "en-US";
}

export function normalizeLocale(languageOrLocale) {
  if (!languageOrLocale) return "en-US";
  if (LANGUAGE_LOCALES[languageOrLocale]) return LANGUAGE_LOCALES[languageOrLocale];
  return languageOrLocale;
}

export function loadReadAloudPreference() {
  try {
    const stored = localStorage.getItem(READ_ALOUD_STORAGE_KEY);
    if (stored === null) return true;
    return stored === "true";
  } catch {
    return true;
  }
}

export function saveReadAloudPreference(enabled) {
  try {
    localStorage.setItem(READ_ALOUD_STORAGE_KEY, String(enabled));
  } catch (err) {
    console.error("saveReadAloudPreference:", err);
  }
}

/** Call early (e.g. app mount) so voices begin loading. */
export function initSpeechSynthesis() {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.getVoices();
  if (!voicesPromise) {
    voicesPromise = waitForVoices(5000);
  }
}

function getSynth() {
  return typeof window !== "undefined" ? window.speechSynthesis : null;
}

function cacheVoices() {
  const synth = getSynth();
  if (!synth) return [];
  const list = synth.getVoices();
  if (list.length) voicesCache = list;
  return voicesCache;
}

/**
 * Wait until the browser exposes speech voices (required on Chrome/Edge).
 */
export function waitForVoices(timeoutMs = 4000) {
  const synth = getSynth();
  if (!synth) return Promise.resolve([]);

  const existing = cacheVoices();
  if (existing.length > 0) return Promise.resolve(existing);

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      synth.removeEventListener("voiceschanged", onChange);
      resolve(cacheVoices());
    };

    const onChange = () => finish();

    synth.addEventListener("voiceschanged", onChange);
    synth.getVoices();

    setTimeout(finish, timeoutMs);
  });
}

function pickBestVoice(locale) {
  const voices = cacheVoices().length ? cacheVoices() : getSynth()?.getVoices() || [];
  if (!voices.length) return null;

  const prefix = (locale || "en").split("-")[0].toLowerCase();
  const inLang = voices.filter((v) => v.lang?.toLowerCase().startsWith(prefix));
  const pool = inLang.length ? inLang : voices.filter((v) => v.lang?.toLowerCase().startsWith("en"));
  const candidates = pool.length ? pool : voices;

  return (
    candidates.find((v) => FEMALE_VOICE_HINT.test(v.name)) ||
    candidates.find((v) => /google/i.test(v.name) && !/male|daniel|david|mark/i.test(v.name)) ||
    candidates.find((v) => v.default) ||
    candidates[0] ||
    voices[0]
  );
}

function clearResumeInterval() {
  if (resumeIntervalId) {
    clearInterval(resumeIntervalId);
    resumeIntervalId = null;
  }
}

/** Chrome can pause the queue mid-utterance; periodic resume keeps audio playing. */
function startChromeResumeHack() {
  clearResumeInterval();
  const synth = getSynth();
  if (!synth) return;

  resumeIntervalId = setInterval(() => {
    if (!synth.speaking) {
      clearResumeInterval();
      return;
    }
    synth.resume();
  }, 120);
}

export function stopSpeaking() {
  clearResumeInterval();
  const synth = getSynth();
  if (synth) synth.cancel();
}

export function isSpeaking() {
  return Boolean(getSynth()?.speaking);
}

export function getAiSpeechText(feedback) {
  const segments = getAiSpeechSegments(feedback);
  return segments.join(" ").trim();
}

/** Ordered phrases for TTS: translation first, then teacher reply. */
export function getAiSpeechSegments(feedback) {
  if (!feedback) return [];
  const segments = [];
  const translation = (feedback.translation || "").trim();
  const teacherReply = (feedback.teacherReply || "").trim();

  if (translation) segments.push(translation);
  if (teacherReply && normalizeSpeechKey(teacherReply) !== normalizeSpeechKey(translation)) {
    segments.push(teacherReply);
  }
  if (!segments.length) {
    const fallback = (feedback.pronunciation || "").trim();
    if (fallback) segments.push(fallback);
  }
  return segments;
}

function normalizeSpeechKey(s) {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Speak multiple segments in order (e.g. translation then teacher reply).
 */
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function speakSequence(segments, language = "English", options = {}) {
  try {
    const list = (Array.isArray(segments) ? segments : [segments])
      .map((s) => (typeof s === "string" ? s.trim() : ""))
      .filter(Boolean);

    if (!list.length) {
      options.onEnd?.();
      return false;
    }

    stopSpeaking();
    await delay(options.delayMs ?? SPEAK_CANCEL_DELAY_MS);

    let ok = false;
    for (let i = 0; i < list.length; i += 1) {
      const isLast = i === list.length - 1;
      // eslint-disable-next-line no-await-in-loop
      ok = await speakText(list[i], language, {
        ...options,
        delayMs: i === 0 ? 0 : SPEAK_CANCEL_DELAY_MS,
        onStart: i === 0 ? options.onStart : undefined,
        onEnd: isLast ? options.onEnd : undefined,
        onError: isLast ? options.onError : undefined,
        retry: options.retry !== false,
      });
      if (!ok) break;
    }
    return ok;
  } catch (err) {
    console.error("speakSequence error:", err);
    options.onError?.(err);
    options.onEnd?.();
    return false;
  }
}

export function isSpeechRecognitionSupported() {
  return Boolean(getSpeechRecognitionCtor());
}

/**
 * Speak text aloud. `language` may be a language name (English) or BCP-47 locale (en-US).
 */
export function speakText(text, language = "English", options = {}) {
  const {
    rate = 0.92,
    pitch = 1,
    onStart,
    onEnd,
    onError,
    retry = true,
    delayMs = SPEAK_CANCEL_DELAY_MS,
  } = options;

  const trimmed = typeof text === "string" ? text.trim() : "";
  if (!trimmed) {
    onEnd?.();
    return Promise.resolve(false);
  }

  const synth = getSynth();
  if (!synth) {
    onError?.(new Error("Speech synthesis not supported"));
    onEnd?.();
    return Promise.resolve(false);
  }

  const locale = normalizeLocale(language);

  const attemptSpeak = (isRetry) =>
    new Promise((resolve) => {
      let finished = false;
      const done = (ok) => {
        if (finished) return;
        finished = true;
        clearResumeInterval();
        resolve(ok);
      };

      const run = () => {
        const utterance = new SpeechSynthesisUtterance(trimmed);
        utterance.lang = locale;
        utterance.rate = rate;
        utterance.pitch = pitch;

        const voice = pickBestVoice(locale);
        if (voice) {
          utterance.voice = voice;
          utterance.lang = voice.lang || locale;
        }

        utterance.onstart = () => {
          startChromeResumeHack();
          onStart?.();
        };

        utterance.onend = () => {
          clearResumeInterval();
          onEnd?.();
          done(true);
        };

        utterance.onerror = (event) => {
          const code = event?.error || "";
          if (code === "interrupted" || code === "canceled") {
            clearResumeInterval();
            onEnd?.();
            done(false);
            return;
          }

          console.error("speechSynthesis error:", code || event);
          clearResumeInterval();

          if (retry && !isRetry) {
            setTimeout(() => {
              speakText(trimmed, locale, { ...options, retry: false })
                .then((ok) => {
                  if (!ok) onError?.(event);
                  done(ok);
                });
            }, 300);
            return;
          }

          onError?.(event);
          onEnd?.();
          done(false);
        };

        try {
          synth.speak(utterance);
          if (synth.paused) synth.resume();
        } catch (err) {
          console.error("speak() threw:", err);
          utterance.onerror?.(err);
        }
      };

      requestAnimationFrame(() => {
        setTimeout(run, 50);
      });
    });

  return waitForVoices()
    .then(() => {
      stopSpeaking();
      return delay(isRetry ? 0 : delayMs);
    })
    .then(() => attemptSpeak(false))
    .catch((err) => {
      console.error("speakText error:", err);
      onError?.(err);
      onEnd?.();
      return false;
    });
}

export function getSpeechRecognitionCtor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function getSpeechRecognition() {
  return getSpeechRecognitionCtor();
}

const SPEECH_ERRORS = {
  "not-allowed": "Microphone permission denied. Allow mic access in browser settings.",
  "service-not-allowed": "Speech recognition blocked. Use HTTPS or localhost.",
  "no-speech": "No speech detected. Try speaking closer to the microphone.",
  "audio-capture": "No microphone found. Connect a mic and try again.",
  network: "Speech recognition network error. Check your connection and try again.",
  aborted: "Listening stopped.",
};

export const UNSUPPORTED_SPEECH_MESSAGE =
  "Speech recognition works best in Google Chrome.";

export function isGoogleChrome() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /Chrome/i.test(ua) && !/Edg|OPR|Brave|SamsungBrowser/i.test(ua);
}

export function speechErrorMessage(error) {
  const code =
    typeof error === "string"
      ? error
      : error?.error || error?.message || String(error ?? "");
  if (!code || code === "[object Object]") return "Microphone error.";
  return SPEECH_ERRORS[code] || `Speech recognition error: ${code}`;
}

export function createRecognizer({
  lang = "en-US",
  continuous = false,
  interimResults = false,
  onResult,
  onError,
  onEnd,
  onStart,
}) {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    onError?.("unsupported");
    return null;
  }

  const rec = new Ctor();
  rec.lang = lang;
  rec.continuous = continuous;
  rec.interimResults = interimResults;
  rec.maxAlternatives = 1;

  rec.onstart = () => onStart?.();
  rec.onresult = (event) => {
    let interim = "";
    let final = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const transcript = event.results[i][0].transcript;
      if (event.results[i].isFinal) final += transcript;
      else interim += transcript;
    }
    const finalText = (final || interim).trim();
    onResult?.({ interim: interim.trim(), final: finalText, isFinal: Boolean(finalText) });
  };
  rec.onerror = (event) => {
    const code = event?.error || "unknown";
    console.error("Speech recognition error:", code);
    onError?.(code);
  };
  rec.onend = () => onEnd?.();

  return rec;
}

if (typeof window !== "undefined") {
  initSpeechSynthesis();
  window.speechSynthesis?.addEventListener("voiceschanged", () => {
    cacheVoices();
  });
}
