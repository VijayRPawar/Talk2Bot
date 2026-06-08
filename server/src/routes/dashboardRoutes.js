import { Router } from "express";
import { getDashboard } from "../controllers/dashboardController.js";
import { authRequired } from "../middleware/auth.js";

const router = Router();

router.get("/stats", authRequired, getDashboard);

export default router;
