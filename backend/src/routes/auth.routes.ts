import express from "express";
import * as account from "../controllers/accountController.ts";
import { requestCode, verify, logout } from "../controllers/authController.ts";
import auth from "../middleware/auth.ts";

const router = express.Router();
router.post("/code", requestCode);
router.post("/verify", verify);
router.post("/profile", account.enroll);
router.post("/logout", logout);
router.get("/me", auth, account.profile);
router.put("/me", auth, account.profile);
export default router;
