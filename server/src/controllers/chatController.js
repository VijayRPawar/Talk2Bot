import { Chat } from "../models/Chat.js";

import { Message } from "../models/Message.js";

import { User } from "../models/User.js";

import {

  allModelsFailedFeedback,

  feedbackToDisplayText,

  getTutorFeedback,

} from "../services/tutorService.js";

import { updateUserStreak } from "../utils/streak.js";
import { generateChatTitle, isDefaultChatTitle } from "../utils/chatTitle.js";



export async function listChats(req, res) {

  try {

    const chats = await Chat.find({ userId: req.userId }).sort({ updatedAt: -1 }).lean();

    return res.json(chats);

  } catch (e) {

    console.error("listChats:", e);

    return res.status(500).json({ message: "Failed to load chats" });

  }

}



export async function createChat(req, res) {

  try {

    const { title, mode, scenario } = req.body;

    const m = mode === "scenario" ? "scenario" : "casual";

    let scen = null;

    if (m === "scenario") {

      const allowed = ["interview", "travel", "daily"];

      scen = allowed.includes(scenario) ? scenario : "daily";

    }

    const chat = await Chat.create({

      userId: req.userId,

      title: title?.trim() || (m === "scenario" ? `Scenario: ${scen}` : "Casual chat"),

      mode: m,

      ...(m === "scenario" ? { scenario: scen } : {}),

    });

    return res.status(201).json(chat);

  } catch (e) {

    console.error("createChat:", e);

    return res.status(500).json({ message: "Failed to create chat" });

  }

}



export async function getMessages(req, res) {

  try {

    const { chatId } = req.params;

    const chat = await Chat.findOne({ _id: chatId, userId: req.userId });

    if (!chat) {

      return res.status(404).json({ message: "Chat not found" });

    }

    const messages = await Message.find({ chatId }).sort({ createdAt: 1 }).lean();

    return res.json(messages);

  } catch (e) {

    console.error("getMessages:", e);

    return res.status(500).json({ message: "Failed to load messages" });

  }

}



export async function sendMessage(req, res) {

  try {

    const { chatId } = req.params;

    const candidates = [req.body?.content, req.body?.message, req.body?.userMessage];

    const targetLanguage = String(req.body?.targetLanguage || "English").trim() || "English";

    const speakingMode = Boolean(req.body?.speakingMode);

    const userContent =

      candidates.find((v) => typeof v === "string" && v.trim().length > 0)?.trim() || "";

    if (!userContent) {

      return res.status(400).json({ message: "Message content required" });

    }



    const chat = await Chat.findOne({ _id: chatId, userId: req.userId });

    if (!chat) {

      return res.status(404).json({ message: "Chat not found" });

    }



    const user = await User.findById(req.userId);

    if (user) {

      await updateUserStreak(user);

    }



    const history = await Message.find({ chatId: chat._id })

      .sort({ createdAt: -1 })

      .limit(14)

      .lean();

    history.reverse();



    const userMessage = await Message.create({

      chatId: chat._id,

      userId: req.userId,

      role: "user",

      content: userContent,

    });

    const messageCount = await Message.countDocuments({ chatId: chat._id });
    if (messageCount === 1 && isDefaultChatTitle(chat.title)) {
      chat.title = generateChatTitle(userContent, targetLanguage);
    }



    let aiFeedback;

    try {

      aiFeedback = await getTutorFeedback({

        userMessage: userContent,

        targetLanguage,

        speakingMode,

        chat,

        history,

      });

    } catch (err) {

      console.error("sendMessage AI failure:", err);

      aiFeedback = allModelsFailedFeedback(userContent, targetLanguage);

    }



    const assistantText = feedbackToDisplayText(aiFeedback, speakingMode);



    const assistantMessage = await Message.create({

      chatId: chat._id,

      userId: req.userId,

      role: "assistant",

      content: assistantText,

      aiFeedback,

    });



    chat.updatedAt = new Date();

    await chat.save();



    return res.status(201).json({

      reply: assistantText,

      feedback: aiFeedback,

      userMessage,

      assistantMessage,

      aiUnavailable: Boolean(aiFeedback.aiUnavailable),

    });

  } catch (e) {

    console.error("sendMessage:", e);

    return res.status(500).json({ message: "Failed to send message" });

  }

}



export async function deleteAllChats(req, res) {
  try {
    const chats = await Chat.find({ userId: req.userId }).select("_id").lean();
    const ids = chats.map((c) => c._id);
    if (ids.length) {
      await Message.deleteMany({ chatId: { $in: ids } });
      await Chat.deleteMany({ userId: req.userId });
    }
    return res.json({ ok: true, deleted: ids.length });
  } catch (e) {
    console.error("deleteAllChats:", e);
    return res.status(500).json({ message: "Failed to clear chats" });
  }
}

export async function deleteChat(req, res) {

  try {

    const { chatId } = req.params;

    const chat = await Chat.findOneAndDelete({ _id: chatId, userId: req.userId });

    if (!chat) {

      return res.status(404).json({ message: "Chat not found" });

    }

    await Message.deleteMany({ chatId: chat._id });

    return res.json({ ok: true });

  } catch (e) {

    console.error("deleteChat:", e);

    return res.status(500).json({ message: "Failed to delete chat" });

  }

}


