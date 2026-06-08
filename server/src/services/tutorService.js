import { openRouterChatCompletion } from "../utils/openrouter.js";
import { prepareJsonForParse, safeParseJson } from "../utils/safeJson.js";

const SUPPORTED_LANGUAGES = ["English", "Hindi", "French", "Spanish", "German"];

const JSON_SCHEMA = `{
  "corrected": "grammatically corrected user sentence in detected language",
  "translation": "accurate translation into target language ONLY",
  "pronunciation": "phonetic guide for correct pronunciation of the translation or corrected phrase",
  "tips": "1-2 short fluency or confidence tips",
  "detectedLanguage": "language name detected from user input",
  "teacherReply": "natural conversational reply as a supportive human language teacher (2-4 sentences, include a follow-up question)",
  "pronunciationScore": "integer 0-100 as string"
}`;

const TRANSLATION_EXAMPLES = `
TRANSLATION (MANDATORY — never echo the source when languages differ):
- English "hello" → French target: "bonjour" (NOT "hello")
- English "how are you" → French: "comment ça va"
- Hindi "kya haal hai" → English: "how are you"
- English "thank you" → Spanish: "gracias"
- If source and target language are the same, translation may match the corrected phrase only when meaning is identical.
`;

export function buildTutorFallback(userContent, targetLanguage) {
  return {
    corrected: userContent,
    translation: userContent,
    pronunciation: "Repeat slowly, stressing each syllable.",
    tips: "Please try again.",
    detectedLanguage: "Unknown",
    teacherReply: "AI is temporarily unavailable.",
    pronunciationScore: "0",
    targetLanguage,
  };
}

export function buildTutorSystemPrompt({ targetLanguage, speakingMode, chat }) {
  const lang = SUPPORTED_LANGUAGES.includes(targetLanguage) ? targetLanguage : "English";
  let modeNote = "Help the user practice through natural text chat.";
  if (speakingMode) {
    modeNote = `LIVE TEACHER CONVERSATION MODE:
1. Listen to what the student said (their repeat attempt).
2. Evaluate pronunciation honestly (pronunciationScore 0-100).
3. Give corrected form and translation in ${lang}.
4. In teacherReply: speak as a real tutor — praise effort, give one correction if needed, ask a natural follow-up question to continue the dialogue.
5. In tips: short fluency or confidence feedback (e.g. "Speak a bit slower" or "Great confidence!").`;
  }
  if (chat?.mode === "scenario" && chat.scenario === "interview") {
    modeNote += " Scenario: job interview — stay in character as interviewer while teaching.";
  } else if (chat?.mode === "scenario" && chat.scenario === "travel") {
    modeNote += " Scenario: travel — practical dialogue (hotel, directions, airport).";
  } else if (chat?.mode === "scenario") {
    modeNote += " Scenario: daily life small talk.";
  }

  return `You are Talk2Bot, an expert multilingual language tutor (English, Hindi, French, Spanish, German).

${modeNote}

Target language for translation and primary teaching: ${lang}.
${TRANSLATION_EXAMPLES}

PRONUNCIATION RULES:
- Compare what the user likely meant vs how they wrote/spoke (romanized or misspelled speech).
- Poor romanization (e.g. "Haa ar yoo" for "How are you") → pronunciationScore below 70; pronunciation field shows syllable breakdown.
- Good attempt → pronunciationScore 85+; tips should encourage ("Great pronunciation! Keep going.").
- teacherReply: warm, conversational, in ${lang} when practicing that language.

OUTPUT FORMAT (CRITICAL):
- Return ONLY valid JSON.
- No markdown. No explanation. No code block. No backticks.
- Start with { and end with }.
- Every key in the schema must be present.
- pronunciationScore must be a string containing digits only (e.g. "72").

Schema:
${JSON_SCHEMA}`;
}

export function buildTutorMessages({
  userMessage,
  targetLanguage,
  speakingMode,
  chat,
  history = [],
}) {
  const system = buildTutorSystemPrompt({ targetLanguage, speakingMode, chat });
  const messages = [{ role: "system", content: system }];

  const recent = history
    .filter((m) => m.role === "user" || m.role === "assistant")
    .slice(-12);

  for (const m of recent) {
    const content =
      m.role === "assistant" && m.aiFeedback?.teacherReply
        ? m.aiFeedback.teacherReply
        : m.content;
    if (content?.trim()) {
      messages.push({ role: m.role, content: content.trim() });
    }
  }

  const alreadyHasUser = recent.some(
    (m) => m.role === "user" && m.content?.trim() === userMessage.trim()
  );
  if (!alreadyHasUser) {
    messages.push({
      role: "user",
      content: [
        `Student said: "${userMessage}"`,
        `Target language: ${targetLanguage}`,
        speakingMode ? "Mode: live speaking practice" : "Mode: standard chat",
        "Return ONLY valid JSON. No markdown. No explanation. No code block.",
      ].join("\n"),
    });
  }

  return messages;
}

function normalizeText(s) {
  return String(s ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function languagesDiffer(detected, target) {
  const d = normalizeText(detected);
  const t = normalizeText(target);
  if (!d || d === "unknown") return true;
  return d !== t;
}

function translationLooksWrong(translation, userContent, corrected, detectedLanguage, targetLanguage) {
  const tr = normalizeText(translation);
  if (!tr) return true;
  const sameAsUser = tr === normalizeText(userContent);
  const sameAsCorrected = tr === normalizeText(corrected);
  const sameAsOriginal = tr === normalizeText(userContent);
  if (!languagesDiffer(detectedLanguage, targetLanguage)) {
    return false;
  }
  return sameAsUser || sameAsCorrected;
}

function sanitizeTips(tips, fallbackTips) {
  const t = String(tips ?? "").trim();
  if (!t || /trouble formatting|formatting the response/i.test(t)) {
    return fallbackTips;
  }
  return t;
}

function normalizeFeedback(parsed, userContent, targetLanguage) {
  const fallback = buildTutorFallback(userContent, targetLanguage);

  return {
    corrected: String(parsed.corrected ?? userContent).trim() || userContent,
    translation: String(parsed.translation ?? "").trim() || userContent,
    pronunciation: String(parsed.pronunciation ?? fallback.pronunciation).trim(),
    tips: sanitizeTips(parsed.tips, fallback.tips),
    detectedLanguage: String(parsed.detectedLanguage ?? "Unknown").trim(),
    teacherReply: String(
      parsed.teacherReply ??
        parsed.translation ??
        "Let's keep practicing — try saying that once more."
    ).trim(),
    pronunciationScore: String(parsed.pronunciationScore ?? "70").replace(/[^\d]/g, "") || "70",
    targetLanguage,
  };
}

export function parseTutorJson(raw, userContent, targetLanguage) {
  const fallback = buildTutorFallback(userContent, targetLanguage);

  if (!raw || typeof raw !== "string") {
    return { ...fallback, parseFailed: true };
  }

  const prepared = prepareJsonForParse(raw);
  let parsed = null;

  try {
    const direct = JSON.parse(prepared);
    if (direct && typeof direct === "object" && !Array.isArray(direct)) {
      parsed = direct;
    }
  } catch (err) {
    console.warn("parseTutorJson direct parse failed:", err.message);
  }

  if (!parsed) {
    parsed = safeParseJson(raw);
  }

  if (!parsed) {
    console.error("parseTutorJson: could not extract JSON", prepared.slice(0, 400));
    return { ...fallback, parseFailed: true };
  }

  return normalizeFeedback(parsed, userContent, targetLanguage);
}

async function repairTranslation({ userMessage, targetLanguage, apiKey }) {
  try {
    const raw = await openRouterChatCompletion({
      apiKey,
      messages: [
        {
          role: "system",
          content: `You translate text into ${targetLanguage}. Reply with ONLY the translated phrase — no quotes, no JSON, no explanation.`,
        },
        {
          role: "user",
          content: `Translate this into ${targetLanguage}: "${userMessage}"`,
        },
      ],
    });
    const cleaned = String(raw || "")
      .trim()
      .replace(/^["']|["']$/g, "");
    return cleaned || null;
  } catch (err) {
    console.error("repairTranslation failed:", err.message);
    return null;
  }
}

export async function finalizeTutorFeedback(feedback, userMessage, apiKey) {
  if (
    translationLooksWrong(
      feedback.translation,
      userMessage,
      feedback.corrected,
      feedback.detectedLanguage,
      feedback.targetLanguage
    )
  ) {
    const repaired = await repairTranslation({
      userMessage: feedback.corrected || userMessage,
      targetLanguage: feedback.targetLanguage,
      apiKey,
    });
    if (repaired && normalizeText(repaired) !== normalizeText(userMessage)) {
      feedback.translation = repaired;
    }
  }
  return feedback;
}

export function feedbackToDisplayText(feedback, speakingMode) {
  if (speakingMode && feedback.teacherReply) {
    return feedback.teacherReply;
  }
  const score = feedback.pronunciationScore
    ? `\nPronunciation score: ${feedback.pronunciationScore}/100`
    : "";
  return [
    feedback.teacherReply || feedback.translation,
    "",
    `Corrected: ${feedback.corrected}`,
    `Translation (${feedback.targetLanguage}): ${feedback.translation}`,
    `Pronunciation: ${feedback.pronunciation}`,
    `Tips: ${feedback.tips}${score}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function allModelsFailedFeedback(userContent, targetLanguage) {
  return {
    ...buildTutorFallback(userContent, targetLanguage),
    aiUnavailable: true,
  };
}

export async function getTutorFeedback({
  userMessage,
  targetLanguage,
  speakingMode,
  chat,
  history,
}) {
  const API_KEY = process.env.OPENAI_API_KEY;
  const messages = buildTutorMessages({
    userMessage,
    targetLanguage,
    speakingMode,
    chat,
    history,
  });

  const raw = await openRouterChatCompletion({ apiKey: API_KEY, messages });
  let feedback = parseTutorJson(raw, userMessage, targetLanguage);

  if (feedback.parseFailed) {
    console.error("getTutorFeedback: using fallback after parse failure");
    delete feedback.parseFailed;
  }

  feedback = await finalizeTutorFeedback(feedback, userMessage, API_KEY);
  return feedback;
}
