import { Router } from "express";
import * as controller from "../controllers/game.controller";
import { verifyToken } from "../middleware/verifyToken";

const router = Router();

// Wajib login (pengunjung dari mobile).
router.use(verifyToken);

router.post("/progress", controller.saveProgress);

export default router;