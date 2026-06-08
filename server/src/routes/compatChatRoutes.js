import { Router } from "express";
import { authRequired } from "../middleware/auth.js";
import { allModelsFailedFeedback, getTutorFeedback } from "../services/tutorService.js";

const router = Router();

async function handleCompatChat(req, res) {
  try {
    const candidates = [req.body?.message, req.body?.content, req.body?.userMessage];
    const userMessage =
      candidates.find((v) => typeof v === "string" && v.trim().length > 0)?.trim() || "";
    const targetLanguage = String(req.body?.targetLanguage || "English").trim() || "English";
    const speakingMode = Boolean(req.body?.speakingMode);

    if (!userMessage) {
      return res.status(400).json({ message: "Message content required" });
    }

    let feedback;
    try {
      feedback = await getTutorFeedback({
        userMessage,
        targetLanguage,
        speakingMode,
        history: [],
      });
    } catch (err) {
      console.error("compat chat AI failure:", err);
      feedback = allModelsFailedFeedback(userMessage, targetLanguage);
    }

    return res.json({
      reply: feedback.teacherReply,
      feedback,
      ...feedback,
    });
  } catch (err) {
    console.error("handleCompatChat:", err);
    const fb = allModelsFailedFeedback("", "English");
    return res.status(502).json({
      reply: fb.teacherReply,
      message: fb.teacherReply,
      feedback: fb,
    });
  }
}

router.post("/chat", authRequired, handleCompatChat);
router.post("/message", authRequired, handleCompatChat);

export default router;
