import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    chatId: { type: mongoose.Schema.Types.ObjectId, ref: "Chat", required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
    aiFeedback: {
      corrected: { type: String },
      translation: { type: String },
      pronunciation: { type: String },
      tips: { type: String },
      detectedLanguage: { type: String },
      targetLanguage: { type: String },
      teacherReply: { type: String },
      pronunciationScore: { type: String },
      aiUnavailable: { type: Boolean },
    },
  },
  { timestamps: true }
);

export const Message = mongoose.model("Message", messageSchema);
