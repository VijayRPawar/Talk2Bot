import { DailyWord } from "../models/DailyWord.js";
import { User } from "../models/User.js";
import { FALLBACK_WORDS } from "../data/fallbackWords.js";

function todayKeyUtc() {
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export async function getTodayWord(req, res) {
  try {
    const key = todayKeyUtc();
    let doc = await DailyWord.findOne({ date: key }).lean();

    if (!doc) {
      const sample = await DailyWord.aggregate([{ $sample: { size: 1 } }]);
      if (sample.length > 0) {
        doc = sample[0];
      }
    }

    if (!doc) {
      const fb = pickRandom(FALLBACK_WORDS);
      return res.json({
        word: fb.word,
        meaning: fb.meaning,
        example: fb.example,
        date: key,
        isFallback: true,
      });
    }

    return res.json({
      word: doc.word,
      meaning: doc.meaning,
      example: doc.example,
      date: doc.date,
      isFallback: false,
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ message: "Failed to load word of the day" });
  }
}

export async function learnWord(req, res) {
  try {
    const { word } = req.body;
    if (!word || typeof word !== "string" || !word.trim()) {
      return res.status(400).json({ message: "Word required" });
    }
    const normalized = word.trim().toLowerCase();
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    if (!user.learnedWords.includes(normalized)) {
      user.learnedWords.push(normalized);
      await user.save();
    }
    return res.json({ learnedWords: user.learnedWords, count: user.learnedWords.length });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ message: "Failed to save word" });
  }
}
