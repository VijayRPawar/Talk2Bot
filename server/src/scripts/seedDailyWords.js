import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDb } from "../config/db.js";
import { DailyWord } from "../models/DailyWord.js";
import { FALLBACK_WORDS } from "../data/fallbackWords.js";

dotenv.config();

function addDays(base, n) {
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() + n);
  return d;
}

function key(d) {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

async function run() {
  await connectDb();
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  let added = 0;
  for (let i = 0; i < 14; i++) {
    const d = addDays(start, i - 7);
    const dateStr = key(d);
    const exists = await DailyWord.findOne({ date: dateStr });
    if (exists) continue;
    const src = FALLBACK_WORDS[(i + added) % FALLBACK_WORDS.length];
    await DailyWord.create({
      word: src.word,
      meaning: src.meaning,
      example: src.example,
      date: dateStr,
    });
    added += 1;
  }
  console.log(`Seed complete. Inserted up to ${added} daily words.`);
  await mongoose.disconnect();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
