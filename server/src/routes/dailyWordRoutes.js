import { Router } from "express";
import { getTodayWord, learnWord } from "../controllers/dailyWordController.js";
import { authRequired } from "../middleware/auth.js";

const router = Router();

router.get("/today", authRequired, getTodayWord);
router.post("/learn", authRequired, learnWord);

export default router;
