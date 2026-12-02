import { Router } from "express";
import * as controller from "../controllers/game.controller";
import { verifyToken } from "../middleware/verifyToken";

const router = Router();

router.use(verifyToken);

router.get("/", controller.leaderboard);

export default router;