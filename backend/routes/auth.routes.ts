import express from "express";
import auth from "../middleware/auth.ts";
import * as authController from "../controllers/authController.ts";

const router = express.Router();

router.post("/register", authController.register);
router.post("/login", authController.login);
router.get("/me", auth, authController.getMe);
router.put("/me", auth, authController.updateMe);

export default router;
