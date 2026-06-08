const STORAGE_KEY = "talk2bot_word_of_day_v2";

export const WORD_BANK = [
  {
    word: "eloquent",
    meaning: "Fluent and persuasive in speaking or writing.",
    pronunciation: "EL-uh-kwent",
    example: "She gave an eloquent speech about climate action.",
  },
  {
    word: "resilient",
    meaning: "Able to recover quickly from difficulties.",
    pronunciation: "ri-ZIL-yent",
    example: "Children are often more resilient than adults expect.",
  },
  {
    word: "serendipity",
    meaning: "Finding something good without looking for it.",
    pronunciation: "ser-en-DIP-i-tee",
    example: "Meeting my mentor at the café was pure serendipity.",
  },
  {
    word: "pragmatic",
    meaning: "Dealing with things sensibly and realistically.",
    pronunciation: "prag-MAT-ik",
    example: "We need a pragmatic plan we can ship this month.",
  },
  {
    word: "ubiquitous",
    meaning: "Present everywhere at the same time.",
    pronunciation: "yoo-BIK-wi-tus",
    example: "Smartphones are ubiquitous in modern cities.",
  },
  {
    word: "meticulous",
    meaning: "Showing great attention to detail.",
    pronunciation: "me-TIK-yuh-lus",
    example: "He kept meticulous notes during the experiment.",
  },
  {
    word: "candid",
    meaning: "Truthful and straightforward; frank.",
    pronunciation: "KAN-did",
    example: "I appreciate your candid feedback on the draft.",
  },
  {
    word: "benevolent",
    meaning: "Well meaning and kindly.",
    pronunciation: "buh-NEV-uh-lent",
    example: "The benevolent donor funded the library.",
  },
  {
    word: "diligent",
    meaning: "Careful and persistent in work.",
    pronunciation: "DIL-i-jent",
    example: "She is a diligent student of French.",
  },
  {
    word: "ephemeral",
    meaning: "Lasting for a very short time.",
    pronunciation: "ih-FEM-er-ul",
    example: "Cherry blossoms are beautiful but ephemeral.",
  },
  {
    word: "tenacious",
    meaning: "Not giving up easily.",
    pronunciation: "tuh-NAY-shus",
    example: "His tenacious effort improved his pronunciation.",
  },
  {
    word: "amiable",
    meaning: "Friendly and pleasant.",
    pronunciation: "AY-mee-uh-bul",
    example: "Our tutor was amiable and encouraging.",
  },
  {
    word: "concise",
    meaning: "Brief but comprehensive.",
    pronunciation: "kun-SISE",
    example: "Give a concise answer in the interview.",
  },
  {
    word: "lucid",
    meaning: "Clear and easy to understand.",
    pronunciation: "LOO-sid",
    example: "Her explanation was lucid and helpful.",
  },
];

export function todayKeyUtc() {
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function hashDate(dateKey) {
  let h = 0;
  for (let i = 0; i < dateKey.length; i += 1) {
    h = (Math.imul(31, h) + dateKey.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function readStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStore(payload) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (err) {
    console.error("wordOfDay localStorage write failed:", err);
  }
}

/**
 * Deterministic daily word — same UTC day always returns the same entry.
 */
export function getLocalWordOfDay() {
  const date = todayKeyUtc();
  const stored = readStore();
  if (stored?.date === date && stored.word) {
    return { ...stored, source: "localStorage" };
  }

  const index = hashDate(date) % WORD_BANK.length;
  const entry = WORD_BANK[index];
  const payload = {
    date,
    word: entry.word,
    meaning: entry.meaning,
    pronunciation: entry.pronunciation,
    example: entry.example,
    index,
  };
  writeStore(payload);
  return { ...payload, source: "computed" };
}
