import mongoose from "mongoose";

const dailyWordSchema = new mongoose.Schema(
  {
    word: { type: String, required: true },
    meaning: { type: String, required: true },
    example: { type: String, required: true },
    date: { type: String, required: true },
  },
  { timestamps: true, collection: "daily_words" }
);

dailyWordSchema.index({ date: 1 }, { unique: true });

export const DailyWord = mongoose.model("DailyWord", dailyWordSchema);
