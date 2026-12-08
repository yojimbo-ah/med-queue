import { Router } from "express";
import { notImplemented } from "../controllers/auth/auth.controller";
import { loginValidation, registerValidation } from "../validators/user-validator";

const router = Router();

router.post("/register", registerValidation, notImplemented);
router.post("/login", loginValidation, notImplemented);
router.post("/refresh", notImplemented);
router.post("/logout", notImplemented);

export { router as authRouter };
