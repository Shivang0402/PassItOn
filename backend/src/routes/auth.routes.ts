import { requestCode, verify, logout } from "../controllers/authController.ts";
import express from "express";
import auth from "../middleware/auth.ts";
import * as account from "../controllers/accountController.ts";

const router = express.Router();
router.post("/code", requestCode);
router.post("/verify", verify);
router.get("/colleges", account.colleges);
router.post("/profile", account.enroll);
router.post("/logout", logout);
router.get("/me", auth, account.profile);
router.put("/me", auth, account.profile);
export default router;
