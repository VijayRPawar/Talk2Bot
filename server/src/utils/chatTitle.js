const DEFAULT_TITLES = new Set([
  "New chat",
  "Casual chat",
  "Scenario: interview",
  "Scenario: travel",
  "Scenario: daily",
]);

export function isDefaultChatTitle(title) {
  if (!title || typeof title !== "string") return true;
  const t = title.trim();
  return DEFAULT_TITLES.has(t) || t.startsWith("Scenario:");
}

/**
 * Auto-generate a short chat title from the first user message.
 */
export function generateChatTitle(userMessage, targetLanguage = "English") {
  const msg = String(userMessage || "").trim();
  const lang = String(targetLanguage || "English").trim();
  if (!msg) return `${lang} Practice`;

  const lower = msg.toLowerCase();

  if (/\b(hello|hi|hey|bonjour|hola|namaste)\b/.test(lower)) {
    return `${lang} Greetings`;
  }
  if (/\b(how are you|comment ça va|kya haal|wie geht)\b/.test(lower)) {
    return "Daily Conversation";
  }
  if (/\b(thank|merci|gracias|danke|dhanyavad)\b/.test(lower)) {
    return `${lang} Politeness`;
  }
  if (/\b(interview|job|resume|career)\b/.test(lower)) {
    return "Interview Practice";
  }
  if (/\b(travel|airport|hotel|flight|direction)\b/.test(lower)) {
    return "Travel Dialogue";
  }
  if (/\b(food|restaurant|order|menu)\b/.test(lower)) {
    return "Restaurant Practice";
  }

  const cleaned = msg.replace(/[^\p{L}\p{N}\s'-]/gu, "").trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length <= 4) {
    const title = words.join(" ");
    return title.length > 36 ? `${title.slice(0, 33)}…` : title;
  }
  return `${words.slice(0, 3).join(" ")}…`;
}
