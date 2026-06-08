import { Router } from "express";
import {
  createChat,
  deleteAllChats,
  deleteChat,
  getMessages,
  listChats,
  sendMessage,
} from "../controllers/chatController.js";
import { authRequired } from "../middleware/auth.js";

const router = Router();

router.use(authRequired);

router.get("/", listChats);
router.post("/", createChat);
router.delete("/", deleteAllChats);
router.get("/:chatId/messages", getMessages);
router.post("/:chatId/messages", sendMessage);
router.delete("/:chatId", deleteChat);

export default router;
