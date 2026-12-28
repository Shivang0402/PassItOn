import express from "express";
import auth, { cookie } from "../middleware/auth.ts";
import * as account from "../controllers/authController.ts";

const router = express.Router();
router.post("/code", account.requestCode);
router.post("/verify", account.verify);
router.get("/colleges", account.colleges);
router.post("/profile", account.enroll);
router.post("/logout", (req, res) => res.clearCookie("passiton", cookie).json({ ok: true }));
router.get("/me", auth, account.profile);
router.put("/me", auth, account.profile);
export default router;
