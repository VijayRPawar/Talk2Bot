import { useCallback, useEffect, useRef, useState } from "react";
import {
  createRecognizer,
  getSpeechRecognitionCtor,
  isGoogleChrome,
  isSpeechRecognitionSupported,
  speechErrorMessage,
} from "../utils/speech.js";

const NETWORK_RESTART_MS = 1000;

/**
 * Continuous Web Speech input: fresh recognizer per session, network auto-retry.
 */
export function useVoiceInput({ lang, onFinalTranscript, onError: onErrorCb, enabled = true }) {
  const [status, setStatus] = useState("idle");
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [waveLevel, setWaveLevel] = useState(0);
  const [unsupported, setUnsupported] = useState(false);

  const statusRef = useRef("idle");
  const recRef = useRef(null);
  const accumulatedRef = useRef("");
  const interimRef = useRef("");
  const wantListeningRef = useRef(false);
  const networkRestartTimerRef = useRef(null);
  const onFinalRef = useRef(onFinalTranscript);
  const onErrorRef = useRef(onErrorCb);
  const langRef = useRef(lang);

  langRef.current = lang;
  onFinalRef.current = onFinalTranscript;
  onErrorRef.current = onErrorCb;

  useEffect(() => {
    if (!isGoogleChrome() || !isSpeechRecognitionSupported()) {
      setUnsupported(true);
    }
  }, []);

  const clearNetworkTimer = useCallback(() => {
    if (networkRestartTimerRef.current) {
      clearTimeout(networkRestartTimerRef.current);
      networkRestartTimerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    wantListeningRef.current = false;
    clearNetworkTimer();
    try {
      recRef.current?.stop();
    } catch {
      /* ignore */
    }
    recRef.current = null;
    statusRef.current = "idle";
    setStatus("idle");
    setInterim("");
    setWaveLevel(0);
  }, [clearNetworkTimer]);

  const applyTranscript = useCallback((finalPart, interimPart) => {
    if (finalPart) {
      accumulatedRef.current = `${accumulatedRef.current} ${finalPart}`.trim();
      interimRef.current = "";
    }
    if (interimPart) {
      interimRef.current = interimPart;
    }
    const preview = `${accumulatedRef.current} ${interimRef.current}`.trim();
    if (preview) {
      setTranscript(preview);
      setInterim(interimRef.current);
    }
    setWaveLevel(0.4 + Math.random() * 0.5);
  }, []);

  const scheduleNetworkRestart = useCallback(() => {
    clearNetworkTimer();
    const shouldResume = wantListeningRef.current;
    networkRestartTimerRef.current = setTimeout(() => {
      networkRestartTimerRef.current = null;
      if (!shouldResume) return;
      wantListeningRef.current = true;
      try {
        try {
          recRef.current?.stop();
        } catch {
          /* ignore */
        }
        recRef.current = null;
        const rec = createRecognizer({
          lang: langRef.current,
          continuous: true,
          interimResults: true,
          onStart: () => {
            statusRef.current = "listening";
            setStatus("listening");
            setWaveLevel(0.55);
          },
          onResult: ({ final, interim }) => {
            applyTranscript(final, interim);
          },
          onError: handleRecognizerError,
          onEnd: handleRecognizerEnd,
        });
        if (!rec) return;
        recRef.current = rec;
        rec.start();
      } catch (err) {
        console.error("network restart failed:", err);
        wantListeningRef.current = false;
        statusRef.current = "idle";
        setStatus("idle");
        setWaveLevel(0);
      }
    }, NETWORK_RESTART_MS);
  }, [applyTranscript, clearNetworkTimer, stop]);

  const handleRecognizerError = useCallback(
    (code) => {
      if (code === "aborted") return;

      if (code === "network") {
        console.error("Speech recognition error:", code);
        try {
          recRef.current?.stop();
        } catch {
          /* ignore */
        }
        recRef.current = null;
        if (wantListeningRef.current) {
          scheduleNetworkRestart();
        }
        return;
      }

      if (code === "no-speech") return;

      console.error("Speech recognition error:", code);
      wantListeningRef.current = false;
      clearNetworkTimer();
      statusRef.current = "idle";
      setStatus("idle");
      setWaveLevel(0);
      recRef.current = null;
      onErrorRef.current?.(speechErrorMessage(code));
    },
    [clearNetworkTimer, scheduleNetworkRestart]
  );

  const handleRecognizerEnd = useCallback(() => {
    if (networkRestartTimerRef.current) return;

    const text = `${accumulatedRef.current} ${interimRef.current}`.trim();
    accumulatedRef.current = text;
    interimRef.current = "";

    if (wantListeningRef.current) {
      try {
        const rec = createRecognizer({
          lang: langRef.current,
          continuous: true,
          interimResults: true,
          onStart: () => {
            statusRef.current = "listening";
            setStatus("listening");
          },
          onResult: ({ final, interim }) => applyTranscript(final, interim),
          onError: handleRecognizerError,
          onEnd: handleRecognizerEnd,
        });
        if (rec) {
          recRef.current = rec;
          rec.start();
          return;
        }
      } catch {
        /* fall through to idle */
      }
    }

    statusRef.current = "idle";
    setStatus("idle");
    setWaveLevel(0);
    recRef.current = null;

    if (text) {
      setTranscript(text);
      setInterim("");
      try {
        onFinalRef.current?.(text);
      } catch (err) {
        console.error("onFinalTranscript error:", err);
      }
    }
  }, [applyTranscript, handleRecognizerError]);

  const start = useCallback(() => {
    if (!enabled) return { ok: false, error: "disabled" };

    if (!isGoogleChrome() || !getSpeechRecognitionCtor()) {
      setUnsupported(true);
      return { ok: false, error: "unsupported" };
    }

    if (statusRef.current === "listening") {
      stop();
      return { ok: true };
    }

    stop();
    accumulatedRef.current = transcript.trim();
    interimRef.current = "";
    setInterim("");
    wantListeningRef.current = true;

    try {
      const rec = createRecognizer({
        lang: langRef.current,
        continuous: true,
        interimResults: true,
        onStart: () => {
          statusRef.current = "listening";
          setStatus("listening");
          setWaveLevel(0.55);
        },
        onResult: ({ final, interim }) => applyTranscript(final, interim),
        onError: handleRecognizerError,
        onEnd: handleRecognizerEnd,
      });

      if (!rec) {
        setUnsupported(true);
        return { ok: false, error: "unsupported" };
      }

      recRef.current = rec;
      rec.start();
      return { ok: true };
    } catch (err) {
      console.error("voice start:", err);
      wantListeningRef.current = false;
      statusRef.current = "idle";
      setStatus("idle");
      recRef.current = null;
      onErrorRef.current?.("Could not start microphone. Try again.");
      return { ok: false, error: "start-failed" };
    }
  }, [
    enabled,
    transcript,
    stop,
    applyTranscript,
    handleRecognizerError,
    handleRecognizerEnd,
  ]);

  const setProcessing = useCallback((v) => {
    if (v) {
      wantListeningRef.current = false;
      stop();
    }
    statusRef.current = v ? "processing" : "idle";
    setStatus(v ? "processing" : "idle");
    if (!v) {
      accumulatedRef.current = "";
      interimRef.current = "";
      setTranscript("");
      setInterim("");
    }
  }, [stop]);

  const setTranscriptExternal = useCallback((text) => {
    accumulatedRef.current = text;
    setTranscript(text);
    setInterim("");
  }, []);

  useEffect(
    () => () => {
      wantListeningRef.current = false;
      clearNetworkTimer();
      try {
        recRef.current?.stop();
      } catch {
        /* ignore */
      }
    },
    [clearNetworkTimer]
  );

  return {
    status,
    transcript,
    interim,
    waveLevel,
    unsupported,
    setUnsupported,
    start,
    stop,
    setProcessing,
    setTranscriptExternal,
    isListening: status === "listening",
    isProcessing: status === "processing",
  };
}
