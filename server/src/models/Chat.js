import mongoose from "mongoose";

const chatSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, default: "New chat" },
    mode: {
      type: String,
      enum: ["casual", "scenario"],
      default: "casual",
    },
    scenario: {
      type: String,
      enum: ["interview", "travel", "daily"],
      default: undefined,
    },
  },
  { timestamps: true }
);

export const Chat = mongoose.model("Chat", chatSchema);
