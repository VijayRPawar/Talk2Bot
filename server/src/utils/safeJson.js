/**
 * Extract and parse JSON from LLM responses (markdown fences, prose, minor syntax errors).
 */

/** Strip markdown code fences before JSON.parse. */
export function stripMarkdownFences(text) {
  if (!text || typeof text !== "string") return "";
  return text
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
}

export function prepareJsonForParse(raw) {
  return stripMarkdownFences(String(raw ?? "").trim());
}

/** Brace-balanced first object (handles nested braces). */
export function extractFirstJsonObject(text) {
  if (!text || typeof text !== "string") return null;
  let depth = 0;
  let start = -1;
  let inString = false;
  let escape = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === "\\") {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }

    if (ch === "{") {
      if (depth === 0) start = i;
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        return text.slice(start, i + 1);
      }
    }
  }

  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first >= 0 && last > first) {
    return text.slice(first, last + 1);
  }
  return null;
}

export function fixMalformedJson(jsonStr) {
  if (!jsonStr) return jsonStr;
  let s = jsonStr.trim();

  // Trailing commas before } or ]
  s = s.replace(/,\s*([}\]])/g, "$1");

  // Unquoted keys: { key: "val" } -> { "key": "val" }
  s = s.replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":');

  // Single-quoted strings (simple cases)
  s = s.replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, '"$1"');

  // Remove control chars that break JSON.parse
  s = s.replace(/[\u0000-\u001F]+/g, " ");

  return s;
}

export function safeParseJson(raw) {
  if (!raw || typeof raw !== "string") return null;

  const cleaned = prepareJsonForParse(raw);

  try {
    const direct = JSON.parse(cleaned);
    if (direct && typeof direct === "object" && !Array.isArray(direct)) {
      return direct;
    }
  } catch {
    /* fall through to extraction */
  }
  const candidates = [
    cleaned,
    extractFirstJsonObject(cleaned),
    extractFirstJsonObject(raw),
  ].filter(Boolean);

  const unique = [...new Set(candidates)];

  for (const candidate of unique) {
    for (const attempt of [candidate, fixMalformedJson(candidate)]) {
      try {
        const parsed = JSON.parse(attempt);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed;
        }
      } catch {
        /* try next */
      }
    }
  }

  return null;
}
