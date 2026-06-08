import axios from "axios";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const REQUEST_TIMEOUT_MS = 25_000;
const ATTEMPTS_PER_MODEL = 3; // initial + 2 retries

export const MODEL_PRIORITY = [
  "openrouter/auto",
  "deepseek/deepseek-chat",
  "meta-llama/llama-3.1-8b-instruct",
  "google/gemma-2-9b-it",
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function requestOnce({ apiKey, messages, model, jsonMode = true }) {
  const body = { model, messages, temperature: 0.2 };
  if (jsonMode) {
    body.response_format = { type: "json_object" };
  }

  const resp = await axios.post(OPENROUTER_URL, body, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.CLIENT_ORIGIN || "http://localhost:5173",
      "X-Title": "Talk2Bot",
    },
    timeout: REQUEST_TIMEOUT_MS,
    validateStatus: () => true,
  });

  if (resp.status === 400 && jsonMode) {
    return requestOnce({ apiKey, messages, model, jsonMode: false });
  }

  if (resp.status < 200 || resp.status >= 300) {
    const detail =
      typeof resp.data === "string" ? resp.data : resp.data ? JSON.stringify(resp.data) : "";
    throw new Error(`OpenRouter ${model} HTTP ${resp.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`);
  }

  const reply = resp.data?.choices?.[0]?.message?.content;
  if (typeof reply !== "string" || !reply.trim()) {
    throw new Error(`OpenRouter ${model} returned empty content`);
  }
  return reply.trim();
}

/**
 * Try models in priority order with one retry per model on transient failure.
 */
export async function openRouterChatCompletion({
  apiKey,
  messages,
  userMessage,
  models = MODEL_PRIORITY,
}) {
  const resolvedApiKey = apiKey || process.env.OPENAI_API_KEY;
  if (!resolvedApiKey) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  let resolvedMessages = messages;
  if (!Array.isArray(resolvedMessages) || resolvedMessages.length === 0) {
    const text = typeof userMessage === "string" ? userMessage.trim() : "";
    if (text) resolvedMessages = [{ role: "user", content: text }];
  }
  if (!Array.isArray(resolvedMessages) || resolvedMessages.length === 0) {
    throw new Error("messages are required");
  }

  const chain = Array.isArray(models) && models.length > 0 ? models : MODEL_PRIORITY;
  const errors = [];

  for (const model of chain) {
    for (let attempt = 0; attempt < ATTEMPTS_PER_MODEL; attempt += 1) {
      try {
        return await requestOnce({ apiKey: resolvedApiKey, messages: resolvedMessages, model });
      } catch (err) {
        const msg = err?.message || String(err);
        console.error(`[OpenRouter] ${model} attempt ${attempt + 1} failed:`, msg);
        errors.push({ model, attempt: attempt + 1, error: msg });
        if (attempt < ATTEMPTS_PER_MODEL - 1) await sleep(600);
      }
    }
  }

  const summary = errors.map((e) => `${e.model}: ${e.error}`).join(" | ");
  throw new Error(`All models failed. ${summary}`);
}
