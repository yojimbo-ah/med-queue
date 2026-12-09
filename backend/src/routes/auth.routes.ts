import { Router } from "express";
import { login } from "../controllers/auth/login.controller";
import { logout } from "../controllers/auth/logout.controller";
import { refresh } from "../controllers/auth/refresh.controller";
import { register } from "../controllers/auth/register.controller";
import { currentUser } from "../controllers/auth/current-user.controller";
import { authenticate } from "../middlewares/authenticate";
import { loginValidation, registerValidation } from "../validators/user-validator";

const router = Router();

router.post("/register", registerValidation, register);
router.post("/login", loginValidation, login);
router.post("/refresh", refresh);
router.post("/logout", logout);
router.get("/current-user", authenticate, currentUser);

export { router as authRouter };
