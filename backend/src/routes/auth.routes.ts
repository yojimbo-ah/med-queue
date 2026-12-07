import { Router } from "express";
import { notImplemented } from "../controllers/auth/auth.controller";

const router = Router();

router.post("/register", notImplemented);
router.post("/login", notImplemented);
router.post("/refresh", notImplemented);
router.post("/logout", notImplemented);

export { router as authRouter };
